import assert from "node:assert/strict";
import test from "node:test";

import { fits, place } from "../../src/data/constellation.ts";
import { cosmosView, respond } from "./constellation.mjs";

const origin = "https://nethangabrielb.dev";
const page = "/notes/example/";
const sitemap = `<loc>${origin}${page}</loc>`;
function setup(personal = false) {
  let record;
  const store = {
    async getWithMetadata() { return structuredClone(record); },
    async setJSON(key, data, options) {
      assert.equal(key, "v1/notes/example");
      if (record ? record.etag !== options.onlyIfMatch : !options.onlyIfNew) return { modified: false };
      record = { data: structuredClone(data), etag: crypto.randomUUID() };
      return { modified: true };
    },
  };
  return async (id, data, path = page, source = origin, personalView = personal) => {
    const request = new Request(origin + "/api/constellation?page=" + encodeURIComponent(path) + (personalView === 3 ? "&v=3" : personalView ? "&v=2" : ""), {
      method: data ? "POST" : "GET", body: JSON.stringify(data),
      headers: { origin: source, "x-reader": id, "content-type": "application/json" },
    });
    const response = await respond(request, store, sitemap);
    return { status: response.status, ...await response.json() };
  };
}

const shape = [{x:20,y:20},{x:80,y:90},{x:110,y:40},{x:180,y:75},{x:220,y:15}];

test("recursive skies account for every completed drawing and follow only the owner", () => {
  const paths = { unfinished: shape.slice(0, 2) };
  for (let count = 1; count <= 10000; count++) {
    paths["private-" + count] = shape;
    if (![1,5,11,12,13,20,100,143,144,145,1000,1728,2000,10000].includes(count)) continue;
    for (const index of [1, Math.ceil(count / 2), count]) {
      const { frames } = cosmosView({paths}, "private-" + index);
      let offset = index - 1;
      let expected = count;
      for (const { nodes, focus } of frames) {
        assert.equal(nodes.reduce((sum, node) => sum + 12 ** node.level, 0),expected);
        offset -= nodes.slice(0,focus).reduce((sum, node) => sum + 12 ** node.level, 0);
        expected = 12 ** nodes[focus].level;
        assert.ok(offset >= 0 && offset < expected);
      }
      assert.equal(expected, 1);
      assert.deepEqual(frames.at(-1).nodes[frames.at(-1).focus].stars,shape);
      assert.equal(JSON.stringify(frames).includes("private-"),false);
    }
    const guest = cosmosView({paths},"unfinished");
    assert.equal(guest.frames.length,1);
    assert.equal(guest.frames[0].focus,-1);
    assert.deepEqual(guest.mine,shape.slice(0,2));
  }
  const levels = cosmosView({paths},"private-1").frames.map(frame => frame.nodes[frame.focus].level);
  assert.deepEqual(levels,[3,2,1,0]);
});

test("a twelfth completion folds a galaxy without changing a returning reader's melody", async () => {
  const send = setup(3);
  const first = crypto.randomUUID();
  const late = crypto.randomUUID();
  await send(late,{start:0,points:shape.slice(0,2)});
  await send(first,{start:0,points:shape.slice().reverse()});
  for (let i = 0; i < 11; i++) await send(crypto.randomUUID(),{start:0,points:shape});
  const result = await send(first);
  assert.deepEqual(result.frames[0],{nodes:[{level:1}],focus:0});
  assert.deepEqual(result.frames[1].nodes[0].stars,shape.slice().reverse());
  const tail = await send(late,{start:2,points:shape.slice(2)});
  assert.equal(tail.frames.length,1);
  assert.equal(tail.frames[0].focus,1);
  assert.deepEqual(tail.mine,shape);
  assert.deepEqual((await send(first)).mine,shape.slice().reverse());
  const oldClient = await send(first,undefined,page,origin,true);
  assert.deepEqual(oldClient.mine,result.mine);
});

test("legacy stars stay visible without taking slots from personal drawings", async () => {
  const send = setup();
  const me = crypto.randomUUID();
  const old = await send(me,{start:0,slots:[1,2,3,4,5]});
  const personal = await send(me, {start:0,points:shape}, page, origin, true);
  assert.deepEqual(personal.dust,old.sky);
  assert.deepEqual(personal.mine,shape);
  await send(crypto.randomUUID(),{start:0,slots:[6]});
  assert.deepEqual((await send(me,undefined,page,origin,true)).mine,shape);
  assert.equal((await send(me)).used,5);
});

test("five taps on the same edge still give five distinct visible stars", () => {
  const path = [];
  for (let i = 0; i < 5; i++) {
    const point = place({x:0,y:120},path);
    assert.ok(fits(point,path));
    path.push(point);
  }
});

test("only finished paths join the background and returning readers own their original path", async () => {
  const send = setup(true);
  const me = crypto.randomUUID();
  const other = crypto.randomUUID();
  const start = {start:0,points:shape.slice(0,3)};
  const partial = await send(me,start);
  assert.deepEqual(partial.mine, start.points);
  assert.deepEqual(await send(me,start), partial);
  assert.deepEqual((await send(other)).others, []);
  assert.deepEqual((await send(me,{start:3,points:shape.slice(3)})).mine,shape);
  assert.deepEqual((await send(other)).others,[shape]);
  assert.deepEqual((await send(me)).others,[]);
  assert.equal((await send(me,{start:5,points:[shape[0]]})).status,400);
  assert.deepEqual((await send(me)).mine,shape);
});

test("even a busy sky accepts distinct overlapping signatures and keeps the first reader's path", async () => {
  const send = setup(true);
  const first = crypto.randomUUID();
  const batch = { start:0, points:shape };
  await Promise.all([send(first,batch),send(crypto.randomUUID(),batch)]);
  assert.deepEqual((await send(first)).others,[shape]);
  for (let i = 0; i < 20; i++) await send(crypto.randomUUID(),batch);
  const last = crypto.randomUUID();
  const before = await send(last);
  assert.deepEqual(before.mine,[]);
  assert.equal(before.others.length,12);
  assert.deepEqual((await send(last,batch)).mine,shape);
  assert.deepEqual((await send(first)).mine,shape);
  assert.deepEqual(Object.keys(before).sort(),["dust","mine","others","status"]);
});

test("personal paths reject out-of-bounds, duplicate and forged placements", async () => {
  const send = setup(true);
  const me = crypto.randomUUID();
  for (const points of [[{x:300,y:50}],[null],[shape[0],shape[0]],[],[...shape,shape[0]]])
    assert.equal((await send(me,{start:0,points})).status,400);
  assert.equal((await send(me,{start:1,points:shape.slice(1)})).status,409);
  assert.equal((await send(me,{start:0,points:shape},page,"https://example.org")).status,403);
  assert.deepEqual((await send(me)).mine,[]);
});

test("five stars per browser, retry-safe batches and no reader totals", async () => {
  const send = setup();
  const reader = crypto.randomUUID();
  const batch = { start: 0, slots: [1,2,3] };
  const first = await send(reader, batch);
  assert.equal(first.used, 3);
  assert.deepEqual(await send(reader, batch), first);
  assert.equal((await send(reader,{start:3, slots:[4,5]})).used,5);
  assert.equal((await send(reader,{start:5, slots:[6]})).status,400);
  const other = await send(crypto.randomUUID());
  assert.equal(other.used,0);
  assert.equal(other.sky.filter(Boolean).length,5);
  assert.deepEqual(Object.keys(other).sort(),["sky","status","used"]);
});

test("concurrent readers keep both stars even when choosing the same spot", async () => {
  const send = setup();
  const tap = () => send(crypto.randomUUID(),{start:0,slots:[9]});
  await Promise.all([tap(),tap()]);
  const view = await send(crypto.randomUUID());
  assert.equal(view.sky.filter(Boolean).length,2);
});

test("a full sky keeps evolving without growing beyond its drawing area", async () => {
  const send = setup();
  for (let slot = 0; slot < 32; slot++) {
    await send(crypto.randomUUID(), {start:0, slots:[slot]});
  }
  const before = await send(crypto.randomUUID());
  const after = await send(crypto.randomUUID(), {start:0, slots:[5]});
  assert.equal(after.sky.filter(Boolean).length,32);
  assert.notEqual(before.sky[5],after.sky[5]);
});

test("reject unknown articles, malformed placements and cross-site submissions", async () => {
  const send = setup();
  const id = crypto.randomUUID();
  assert.equal((await send(id,undefined,"/notes/missing/")).status,404);
  assert.equal((await send(id,{start:0,slots:[-1]})).status,400);
  assert.equal((await send(id,{start:0,slots:[0]},page,"https://example.org")).status,403);
  assert.equal((await send(id,{start:1,slots:[0]})).status,409);
  assert.equal((await send(id)).used,0);
});

import assert from "node:assert/strict";
import test from "node:test";

import { respond } from "./constellation.mjs";

const origin = "https://nethangabrielb.dev";
const page = "/notes/example/";
const sitemap = `<loc>${origin}${page}</loc>`;
function setup() {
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
  return async (id, data, path = page, source = origin) => {
    const request = new Request(origin + "/api/constellation?page=" + encodeURIComponent(path), {
      method: data ? "POST" : "GET", body: JSON.stringify(data),
      headers: { origin: source, "x-reader": id, "content-type": "application/json" },
    });
    const response = await respond(request, store, sitemap);
    return { status: response.status, ...await response.json() };
  };
}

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

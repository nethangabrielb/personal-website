import assert from "node:assert/strict";
import test from "node:test";

import { library, publishChanges, saveState, verifyPrivate } from "./github.mjs";
import { handle, scheduled } from "./hosted.mjs";

// This fake implements only GitHub transport. Normal parsing, owner checks,
// state updates and commit construction run unchanged.
function fakeGithub(t) {
  const files = new Map();
  const blobs = new Map();
  const tree = new Map();
  let changes;
  let head = "base";
  let reject = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname.replace("/repos/nethangabrielb/personal-website", "");
    const data = options.body && JSON.parse(options.body);
    if (path === "-content") return Response.json({ private:true, full_name:repo });
    if (path.startsWith("-content/contents/")) {
      const file = files.get(path);
      if (options.method === "GET") return file ? Response.json(file) : new Response(null,{status:404});
      if (data.sha !== file?.sha) return new Response(null,{status:409});
      const next = { sha:crypto.randomUUID(), content:data.content };
      files.set(path,next);
      blobs.set(next.sha,next.content);
      return Response.json({content:next});
    }
    if (path === "/git/ref/heads/main") return Response.json({object:{sha:head}});
    if (path === "/git/commits/"+head) return Response.json({tree:{sha:"tree"}});
    if (path === "/git/trees/tree") return Response.json({tree:Array.from(tree,([path,sha]) => ({path,sha}))});
    if (path.includes("/git/blobs/")) return Response.json({content:blobs.get(path.split("/").at(-1))});
    if (path === "/git/trees") {
      changes = data.tree;
      return Response.json({sha:"next"});
    }
    if (path === "/git/commits") {
      assert.deepEqual(data.parents,[head]);
      return Response.json({sha:crypto.randomUUID()});
    }
    if (path === "/git/refs/heads/main") {
      assert.equal(data.force,false);
      if (reject) return new Response(null,{status:409});
      for (const item of changes) {
        if (item.sha === null) tree.delete(item.path);
        else {
          const sha = crypto.randomUUID();
          tree.set(item.path,sha);
          blobs.set(sha,Buffer.from(item.content).toString("base64"));
        }
      }
      head = data.sha;
      return Response.json({});
    }
    assert.fail("Unexpected synthetic GitHub route");
  });
  return {tree, files, conflict: value => { reject = value; }};
}

test("private preview renders table math but leaves code literal and malformed math readable", async t => {
  fakeGithub(t);
  const call = (name, data) => handle(name, new Request("https://example.test", {
    method: "POST", body: JSON.stringify(data),
  }), "synthetic");
  const body = [
    "Costs $5 and $10.", "$$a+b$$",
    "| Variable | Value |\n| --- | ---: |\n| $x$ | 2 |",
    "$$\n\\frac{1}{2}\n$$", "`$literal$`", "$\\invalidcommand$", "![Draft](/uploads/plot.webp)",
  ].join("\n\n");
  const saved = await call("save", { ...article, id: undefined, version: undefined, body });
  const { html } = await call("preview", saved);
  assert.ok(html.includes("Costs $5 and $10."));
  assert.equal(html.match(/class="katex-display"/g)?.length, 2);
  assert.match(html, /<td[^>]*><span class="katex">/);
  assert.match(html, /class="katex-display".*<mfrac>/s);
  assert.match(html, /<code>\$literal\$<\/code>/);
  assert.match(html, /\\invalidcommand/);
  assert.match(html, /src="\/admin\/api\/media\/plot.webp"/);
});

test("hosted first save, failed branch update, retry, draft isolation and unpublish", async t => {
  const git = fakeGithub(t);
  const call = (name, data) => handle(name, new Request("https://example.test", data ? {method:"POST",body:JSON.stringify(data)} : {}), "synthetic");
  const initial = await call("posts");
  assert.deepEqual(initial.posts,[]);
  assert.equal(git.files.size,0);
  const saved = await call("save",{...article,id:undefined,version:undefined});
  assert.equal(git.files.size,1);
  assert.equal(git.tree.size,0);
  git.conflict(true);
  await assert.rejects(call("publish",saved));
  assert.equal(git.tree.size,0);
  git.conflict(false);
  await call("publish",saved);
  assert.deepEqual([...git.tree.keys()],[file]);
  const next = await call("save",{...article,...saved,body:"Working copy"});
  const updated = await call("posts");
  assert.equal(updated.live[0].body,article.body);
  assert.equal(updated.posts[0].body,"Working copy");
  await assert.rejects(call("publish",saved));
  await call("unpublish",next);
  assert.equal(git.tree.size,0);
  assert.equal((await call("posts")).posts[0].body,"Working copy");
});

const article = { id:"one", section:"blog", slug:"first", title:"First", published:"2025-02-01", body:"Hello", description:"Summary", version:"a" };
const file = "src/content/blog/first.md";
const repo = "nethangabrielb/personal-website-content";

test("empty private repo starts without a README; fail closed on public or renamed repo", async () => {
  const calls = [];
  const api = async (path, method, body) => {
    calls.push({path, method, body});
    if (!path) return {private:true,full_name:repo};
    if (!method) throw Object.assign(new Error(), {status:404});
    return {content:{sha:"first"}};
  };
  await verifyPrivate(api);
  const state = await library(api, async () => [article]);
  assert.equal(state.posts[0].title, "First");
  await saveState(api, state);
  assert.equal(calls.at(-1).method, "PUT");
  assert.equal(calls.at(-1).body.sha, undefined);
  await saveState(api, state);
  assert.equal(calls.at(-1).body.sha, "first");
  for (const info of [{private:false,full_name:repo},{private:true,full_name:"other"}])
    await assert.rejects(verifyPrivate(async () => info));
});

test("empty branch conflict is distinct from a conflict on an existing branch", async () => {
  const load = branches => library(async path => {
    if (path.startsWith("/branches")) return branches;
    throw Object.assign(new Error(), {status:409});
  }, async () => []);
  assert.deepEqual((await load([])).posts, []);
  await assert.rejects(load([{name:"main"}]));
});

test("scheduled release uses the approved snapshot, not subsequent edits", async t => {
  const git = fakeGithub(t);
  const call = (name, data) => handle(name, new Request("https://example.test", data ? {method:"POST",body:JSON.stringify(data)} : {}), "synthetic");
  const future = {...article,id:undefined,version:undefined,published:"2099-01-01"};
  const saved = await call("save", future);
  await call("publish",saved);
  await call("save",{...future,...saved,body:"Do not publish"});
  await scheduled("synthetic");
  assert.equal(git.tree.size,0);
  t.mock.timers.enable({apis:["Date"],now:Date.parse("2099-01-01")});
  await scheduled("synthetic");
  const state = await call("posts");
  assert.equal(state.live[0].body,article.body);
  assert.equal(state.posts[0].body,"Do not publish");
  assert.equal(state.posts[0].scheduled,undefined);
});

test("public commit contains only requested post and referenced images, never revision history", async () => {
  const name = "11111111-1111-4111-8111-111111111111.webp";
  const draft = {...article, body:"![Example](/uploads/"+name+")", history:[{body:"secret revision"}], scheduled:{body:"secret draft"}};
  const entries = await publishChanges(draft, [], new Map(), async image => {
    assert.equal(image, name);
    return "imageSHA";
  });
  assert.deepEqual(entries.map(item => item.path).sort(), ["public/uploads/"+name, file]);
  assert.doesNotMatch(JSON.stringify(entries), /secret/);
  await assert.rejects(publishChanges(draft, [], new Map([[file,"different"]]), async () => "imageSHA"));
  await assert.rejects(publishChanges({...draft,slug:"../../bad"}, [], new Map(), async () => ""));
});

test("unpublish removes the article and only unshared media", async () => {
  const name = "11111111-1111-4111-8111-111111111111.webp";
  const path = "public/uploads/"+name;
  const live = {...article, path:file, body:"![Example](/uploads/"+name+")"};
  const tree = new Map([[file,"sha"], [path,"img"]]);
  const changes = await publishChanges(article,[live],tree,null,true);
  assert.deepEqual(changes.map(item => item.path).sort(), [path,file]);
  assert.ok(changes.every(item => item.sha === null));
  const shared = await publishChanges(article,[live,{...live,id:"two"}],tree,null,true);
  assert.deepEqual(shared.map(item => item.path),[file]);
});

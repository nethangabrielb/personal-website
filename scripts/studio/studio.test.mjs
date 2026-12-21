import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { publicFile } from "./static.mjs";
import { authorize, publish, save, seed, validate } from "./store.mjs";

const post = { id: "test", section: "blog", title: "Synthetic & <example>", slug: "test",
  description: "Description", published: "2025-01-01", body: "Test body", seoTitle: "Custom title" };

test("owner and same origin required", () => {
  assert.equal(authorize(undefined, undefined, "x", "x"), false);
  assert.equal(authorize("1", "2", "x", "x"), false);
  assert.equal(authorize("1", "1", "y", "x"), false);
  assert.equal(authorize("1", "1", "x", "x"), true);
});

test("reject unsafe paths, collisions, invalid dates and stale writes", () => {
  for (const changes of [{slug:"../test"}, {section:"work"}, {published:"2026-02-30"}, {title:" "}]) {
    assert.throws(() => validate({...post,...changes}, []));
  }
  assert.throws(() => validate(post, [{...post,id:"different"}]));
  const first = save([], post);
  assert.throws(() => save([first], post));
  assert.equal(save([first], {...first,body:"Edit"}).history[0].body, post.body);
});

test("publish, failed rebuild and unpublish keep private drafts out of static pages", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "writing-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const notes = await seed();
  const image = "11111111-1111-4111-8111-111111111111.webp";
  await mkdir(join(dir, "media"));
  await writeFile(join(dir, "media", image), "synthetic image");
  await writeFile(join(dir, "media", "private.webp"), "draft");
  await writeFile(join(dir, "drafts.json"), "private");
  const current = (path) => readFile(join(dir,"current/dist",path),"utf8");
  const body = post.body + "\n\n![Example](/uploads/" + image + ")\n\n## First\n\n### Detail\n\n## First\n\n#### Nested" +
    "\n\n## Rate $x$\n\n| Input | Output |\n| --- | ---: |\n| $x$ | $x^2$ |\n\n$$\n\\frac{1}{2}\n$$";
  await publish(dir, [...notes, { ...post, body }, { ...post, id: "short", slug: "short", body: "## One" }]);
  assert.deepEqual(await readdir(join(dir, "current/dist/uploads")), [image]);
  assert.match(await current("index.html"), /blog\/test\//);
  assert.doesNotMatch(await current("sitemap.xml"), /admin/);
  assert.equal((await publicFile(dir, "/blog/test/")).status, 200);
  assert.equal((await publicFile(dir, "/admin/")).status, 200);
  for (const url of ["/../live.json", "/../../drafts.json", "/%2e%2e/live.json", "/uploads/private.webp", "/missing/"]) {
    assert.equal((await publicFile(dir, url)).status, 404);
  }
  const article = await current("blog/test/index.html");
  assert.match(article, /Custom title/);
  const toc = article.match(/<article-contents\b[\s\S]*?<\/article-contents>/)?.[0] ?? "";
  const anchors = [...toc.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(anchors, ["first", "detail", "first-1", "rate-x"]);
  assert.match(toc, />Rate x<\/a>/);
  assert.match(article, /<td[^>]*><span class="katex">/);
  assert.match(article, /class="katex-display".*<mfrac>/s);
  for (const slug of anchors) assert.ok(article.includes(`id="${slug}"`));
  assert.equal((await current("blog/short/index.html")).includes("<article-contents"), false);
  assert.match(await current("rss.xml"), /Synthetic &amp; &lt;example&gt;/);
  assert.match(await current("sitemap.xml"), /blog\/test\//);
  const note = await current("notes/how-diffradius-analyzes-code-changes/index.html");
  assert.match(note, /checkout.ts/);
  assert.ok(note.includes('href="#reverse-the-arrows-to-find-consumers"'));
  assert.equal(note.match(/<pre[^>]+data-language="text"[^>]*>/)?.[0].includes("github-light"), true);
  await assert.rejects(publish(dir, [{...post,body:"![missing](/uploads/00000000-0000-4000-8000-000000000000.webp)"}]));
  assert.match(await current("blog/test/index.html"), /Test body/);
  await publish(dir, notes);
  assert.equal((await publicFile(dir, "/uploads/" + image)).status, 404);
  assert.deepEqual(await readdir(join(dir,"current/dist/blog")), ["index.html"]);
  for (const path of ["index.html","rss.xml","sitemap.xml","blog/index.html"])
    assert.doesNotMatch(await current(path), /blog\/test\//);
});

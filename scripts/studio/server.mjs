import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import sharp from "sharp";

import { publicFile } from "./static.mjs";
import { authorize, build, InputError, publish, save, seed, snapshot, today, validate, writeJson } from "./store.mjs";

const { STUDIO_ORIGIN: origin, STUDIO_OWNER: owner, GITHUB_CLIENT_ID: client, GITHUB_CLIENT_SECRET: secret } = process.env;
if (!/^\d+$/.test(owner ?? "") || !client || !secret || !origin || new URL(origin).origin !== origin ||
    !(origin.startsWith("https://") || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin))) {
  throw new Error("Configure the studio origin, GitHub OAuth app and numeric owner ID. See README.md.");
}
const dir = resolve(process.env.STUDIO_DATA || join(homedir(), ".portfolio-studio"));
if (dir === process.cwd() || dir.startsWith(`${process.cwd()}/`)) throw new Error("Keep studio storage outside the site checkout.");
process.umask(0o077);
const media = join(dir, "media");
await mkdir(media, { recursive: true });
const file = join(dir, "drafts.json");
const readJson = async path => JSON.parse(await readFile(path, "utf8"));
const existing = await readJson(file).catch(error => {
  if (error.code !== "ENOENT") throw error;
  return null;
});
let posts = existing ?? (await seed()).map(post => ({ ...post, version: randomUUID() }));
// Never promote a working draft to recover from a missing live manifest.
let live = existing ? await readJson(join(dir, "current/live.json")) :
  posts.filter(post => !post.draft && (!post.published || post.published <= today())).map(snapshot);
await publish(dir, live);
if (!existing) await writeJson(file, posts);

async function replace(id, post) {
  const next = posts.filter(item => item.id !== id);
  if (post) next.unshift(post);
  await writeJson(file, next);
  posts = next;
}

async function release(post, remove = false) {
  const next = live.filter(item => item.id !== post.id);
  if (!remove) next.push(snapshot(post));
  await publish(dir, next);
  live = next;
}

let busy = false;
let scheduleFailed = false;
setInterval(async () => {
  if (busy) return;
  const due = posts.find(post => post.scheduled && post.scheduled.published <= today());
  if (!due) return;
  busy = true;
  try {
    await release(due.scheduled);
    await replace(due.id, { ...due, scheduled: undefined });
    scheduleFailed = false;
  } catch {
    scheduleFailed = true;
    console.error("Scheduled release failed. Retrying in one minute.");
  } finally { busy = false; }
}, 60000);

async function readBody(req, limit) {
  const parts = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit) throw new InputError("File too large. Use images under 8 MB and text under 1 MB.");
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}

async function action(name, req) {
  if (name === "upload") {
    const bytes = await readBody(req, 8_000_000);
    const image = sharp(bytes, { limitInputPixels: 32000000 });
    const info = await image.metadata().catch(() => null);
    if (!info || !["jpeg", "png", "webp"].includes(info.format)) throw new InputError("Choose a PNG, JPEG or WebP image.");
    const filename = `${randomUUID()}.webp`;
    await image.rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 88 }).toFile(join(media, filename));
    return { filename };
  }
  const data = JSON.parse((await readBody(req, 1_000_000)).toString());
  const post = posts.find(item => item.id === data.id);
  if (name === "save") {
    if (data.id && !post) throw new InputError("Post no longer exists. Export your edits first.");
    const next = save(posts, { ...data, id: data.id || randomUUID() });
    await replace(next.id, { ...next, scheduled: post?.scheduled });
    return { id: next.id, version: next.version };
  }
  if (!post || post.version !== data.version) throw new InputError("Post changed. Reload before continuing.");
  if (name === "preview" || name === "publish") {
    validate(post, [...live, ...posts.flatMap(item => item.scheduled ?? [])]);
    if (name === "preview") {
      const preview = await build(dir, [{ ...snapshot(post), published: today() }]);
      try {
        const html = await readFile(join(preview, "dist", post.section, post.slug, "index.html"), "utf8");
        const article = html.match(/<article\b[\s\S]*?<\/article>/)?.[0] ?? "";
        return { html: article.replaceAll("/uploads/", "/admin/api/media/") };
      } finally { await rm(preview, { recursive: true, force: true }); }
    }
    if (post.published > today()) {
      await replace(post.id, { ...post, scheduled: snapshot(post) });
      return {};
    }
    await release(post);
    await replace(post.id, { ...post, scheduled: undefined });
  } else if (name === "unpublish") {
    if (live.some(item => item.id === post.id)) await release(post, true);
    await replace(post.id, { ...post, scheduled: undefined });
  } else if (name === "delete") {
    if (post.scheduled || live.some(item => item.id === post.id)) throw new InputError("Unpublish this post first.");
    await replace(post.id);
  } else throw new InputError("Unknown action.");
  return {};
}

const prefix = "/admin/api/";
const callback = origin + prefix + "callback";
const attributes = `HttpOnly; SameSite=Lax; Path=${prefix}${origin.startsWith("https:") ? "; Secure" : ""}`;
let session;
let login;

createServer(async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  const redirect = location => res.writeHead(303, { location }).end();
  const json = (status, value) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
  try {
    const url = new URL(req.url, origin);
    if (!url.pathname.startsWith(prefix)) {
      if (req.method !== "GET" && req.method !== "HEAD") return json(405, {});
      const { status, type, bytes } = await publicFile(dir, url.pathname);
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Content-Security-Policy", "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
      return res.writeHead(status, { "Content-Type": type }).end(bytes);
    }
    const name = url.pathname.slice(prefix.length);
    const cookies = req.headers.cookie?.split("; ") ?? [];
    if (name === "login" && req.method === "GET") {
      login = { state: randomUUID(), expires: Date.now() + 600000 };
      res.setHeader("Set-Cookie", `studio_login=${login.state}; Max-Age=600; ${attributes}`);
      return redirect("https://github.com/login/oauth/authorize?" + new URLSearchParams({ client_id: client, redirect_uri: callback, state: login.state }));
    }
    if (name === "callback" && req.method === "GET") {
      if (!login || login.expires < Date.now() || !cookies.includes(`studio_login=${login.state}`) || url.searchParams.get("state") !== login.state || !url.searchParams.has("code")) return redirect("/admin/?denied");
      login = undefined;
      const exchange = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({ client_id: client, client_secret: secret, code: url.searchParams.get("code"), redirect_uri: callback }),
      });
      const grant = await exchange.json();
      if (!grant.access_token) return redirect("/admin/?denied");
      const identity = await fetch("https://api.github.com/user", { headers: { Authorization: `Bearer ${grant.access_token}` }, signal: AbortSignal.timeout(10000) });
      const user = String((await identity.json()).id);
      if (!identity.ok || user !== owner) return redirect("/admin/?denied");
      session = { id: randomUUID(), user, expires: Date.now() + 28800000 };
      res.setHeader("Set-Cookie", `studio_session=${session.id}; Max-Age=28800; ${attributes}`);
      return redirect("/admin/");
    }
    if (!session || session.expires <= Date.now() || !cookies.includes(`studio_session=${session.id}`)) return json(401, { error: "Sign in again in another tab, then retry." });
    if (req.method === "GET" && name === "posts") return json(200, { posts, live, media: await readdir(media), scheduleFailed });
    if (req.method === "GET" && /^media\/[a-f0-9-]{36}\.webp$/.test(name)) {
      const bytes = await readFile(join(dir, name));
      return res.writeHead(200, { "Content-Type": "image/webp" }).end(bytes);
    }
    if (req.method !== "POST" || !authorize(owner, session.user, req.headers.origin, origin)) return json(403, {});
    if (name === "logout") {
      session = undefined;
      res.setHeader("Set-Cookie", `studio_session=; Max-Age=0; ${attributes}`);
      return json(200, {});
    }
    if (busy) return json(409, { error: "Another update is running. Try again shortly." });
    busy = true;
    try { return json(200, await action(name, req)); }
    finally { busy = false; }
  } catch (error) {
    return json(400, { error: error instanceof InputError ? error.message : "Could not finish. Check the post and server, then retry." });
  }
}).listen(4322, "127.0.0.1", () => console.log("Portfolio and studio ready on 127.0.0.1:4322."));

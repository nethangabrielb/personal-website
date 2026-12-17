import { randomUUID } from "node:crypto";

import { commitRelease, library, mediaName, published, repositories, saveState } from "./github.mjs";
import { InputError, save, snapshot, today, validate } from "./posts.mjs";

async function preview(post, key) {
  const response = await fetch("https://api.github.com/markdown", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "markdown", text: post.body }), signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new InputError("Preview failed. The draft is still private.");
  const html = (await response.text()).replaceAll('src="/uploads/', 'src="/admin/api/media/');
  const title = post.title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return { html: `<article><h1 class="text-2xl font-medium">${title}</h1><div class="prose-decisions mt-6">${html}</div></article>` };
}

// Claim the private revision before changing the public branch. A timed-out
// request can be retried after the lease; matching public versions are no-ops.
async function release(repos, state, post, target, remove) {
  state.busyUntil = Date.now() + 90000;
  await saveState(repos.privateApi, state);
  try {
    await commitRelease(repos, state, target, remove);
    delete post.scheduled;
  } finally {
    delete state.busyUntil;
    await saveState(repos.privateApi, state);
  }
}

export async function scheduled(key) {
  const repos = await repositories(key);
  const state = await library(repos.privateApi, async () => []);
  if (state.busyUntil > Date.now()) return;
  const due = state.posts.find(post => post.scheduled && post.scheduled.published <= today());
  if (due) await release(repos, state, due, due.scheduled, false);
}

export async function handle(name, request, key) {
  const repos = await repositories(key);
  const { privateApi, publicApi } = repos;
  let publicState;
  const getLive = async () => (publicState ??= await published(publicApi)).live;
  const state = await library(privateApi, async () => (await getLive()).map(snapshot));
  const { posts, media } = state;
  if (request.method === "GET") {
    if (name === "posts") {
      const live = (await getLive()).map(snapshot);
      const scheduledLate = posts.some(post => post.scheduled && post.scheduled.published < today());
      return { posts, live, scheduleFailed: scheduledLate, media: media.map(item => item.name), hosted: true };
    }
    const filename = name.slice(6);
    if (name.startsWith("media/") && mediaName.test(filename)) {
      const item = media.find(image => image.name === filename);
      if (item) {
        const blob = await privateApi(`/git/blobs/${item.sha}`);
        return new Response(Buffer.from(blob.content, "base64"), { headers: { "Content-Type": "image/webp" } });
      }
    }
    throw new InputError("Unknown resource.");
  }
  if (state.busyUntil > Date.now()) throw new InputError("A publish is in progress. Try again in 90 seconds.");
  if (name === "upload") {
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length > 4000000) throw new InputError("Choose an image smaller than 4 MB.");
    const { default: sharp } = await import("sharp");
    const image = sharp(bytes, { limitInputPixels: 32000000 });
    const info = await image.metadata().catch(() => null);
    if (!info || !["png", "webp", "jpeg"].includes(info.format)) throw new InputError("Choose a PNG, JPEG or WebP image.");
    const webp = await image.rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
    const filename = `${randomUUID()}.webp`;
    const result = await privateApi(`/contents/media/${filename}`, "PUT", { message: "Save private image", content: webp.toString("base64") });
    media.unshift({ name: filename, sha: result.content.sha });
    await saveState(privateApi, state);
    return { filename };
  }
  const input = await request.json();
  const post = posts.find(item => item.id === input.id);
  if (name === "save") {
    if (input.id && !post) throw new InputError("Post no longer exists. Download edits before reloading.");
    const next = save(posts, { ...input, id: input.id || randomUUID() });
    if (Buffer.byteLength(JSON.stringify(snapshot(next))) > 150000) throw new InputError("Use less than 150 KB of text per post.");
    next.scheduled = post?.scheduled;
    state.posts = [next, ...posts.filter(item => item !== post)];
    await saveState(privateApi, state);
    return { id: next.id, version: next.version };
  }
  if (!post || post.version !== input.version) throw new InputError("Post changed. Reload before continuing.");
  if (name === "preview") return preview(post, key);
  if (name === "publish") {
    validate(post, posts.flatMap(item => item.scheduled ?? []));
    if (post.published > today()) {
      validate(post, await getLive());
      post.scheduled = snapshot(post);
      await saveState(privateApi, state);
      return {};
    }
    await release(repos, state, post, post, false);
  } else if (name === "unpublish") {
    await release(repos, state, post, post, true);
  } else if (name === "delete") {
    if (post.scheduled || (await getLive()).some(item => item.id === post.id)) throw new InputError("Unpublish this post first.");
    state.posts = posts.filter(item => item !== post);
    await saveState(privateApi, state);
  } else throw new InputError("Unknown action.");
  return {};
}

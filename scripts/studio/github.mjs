import { parseFrontmatter } from "astro/markdown";

import { InputError, markdown, snapshot, validate } from "./posts.mjs";

const owner = "nethangabrielb";
const site = `${owner}/personal-website`;
const vault = `${owner}/personal-website-content`;
const index = "/contents/studio.json";
export const mediaName = /^[a-f0-9-]{36}\.webp$/;

function repository(repo, key) {
  return async (path, method = "GET", data) => {
    const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method, redirect: "error", signal: AbortSignal.timeout(12000),
      headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) {
      const message = [409,422].includes(response.status) ? "GitHub rejected a conflicting update. Download edits and refresh before retrying." :
        "GitHub request failed. Check repository access and try again.";
      throw Object.assign(new InputError(message), { status: response.status });
    }
    return response.json();
  };
}

export async function verifyPrivate(api) {
  const info = await api("");
  if (info.private !== true || info.full_name !== vault) throw new InputError("The content repository must be private and owned by the configured account.");
}

export async function repositories(key) {
  const privateApi = repository(vault, key);
  await verifyPrivate(privateApi);
  return { privateApi, publicApi: repository(site, key) };
}

// Reads never initialize the repository. First save uses Contents PUT, which
// creates the initial commit even when no default branch exists yet.
export async function library(api, initial) {
  let file;
  try { file = await api(index); }
  catch (error) {
    // An unborn default branch can produce 409 instead of file-not-found.
    if (error.status !== 404 && !(error.status === 409 && (await api("/branches?per_page=1")).length === 0)) throw error;
    return { posts: await initial(), media: [] };
  }
  const payload = file.content || (await api(`/git/blobs/${file.sha}`)).content;
  return { ...JSON.parse(Buffer.from(payload, "base64").toString()), sha: file.sha };
}

export async function saveState(api, state) {
  const { sha, ...data } = state;
  const bytes = Buffer.from(JSON.stringify(data));
  if (bytes.length > 3500000) throw new InputError("Writing archive too large. Export your changes and prune older drafts.");
  const result = await api(index, "PUT", { sha, message: "Update private writing", content: bytes.toString("base64") });
  state.sha = result.content.sha;
}

export async function published(api) {
  const head = await api("/git/ref/heads/main");
  const parent = head.object.sha;
  const commit = await api(`/git/commits/${parent}`);
  const base = commit.tree.sha;
  const listing = await api(`/git/trees/${base}?recursive=1`);
  if (listing.truncated) throw new InputError("Cannot safely inspect the entire site tree.");
  const tree = new Map(listing.tree.map(item => [item.path, item.sha]));
  const paths = [...tree.keys()].filter(path => /^src\/content\/(notes|blog)\/[a-z0-9-]+\.mdx?$/.test(path));
  const live = [];
  for (let start = 0; start < paths.length; start += 5) {
    live.push(...await Promise.all(paths.slice(start, start + 5).map(async path => {
      const sha = tree.get(path);
      const blob = await api(`/git/blobs/${sha}`);
      const { frontmatter: meta, content } = parseFrontmatter(Buffer.from(blob.content, "base64").toString());
      const [, , section, file] = path.split("/");
      const slug = file.replace(/\.mdx?$/, "");
      const body = content.trim().replace(/<pre><code>\{`([\s\S]*?)`\}<\/code><\/pre>/g, "```text\n$1\n```");
      return { ...snapshot(meta), path, section, slug, body, published: meta.published || "",
        id: meta.studioId || `${section}-${slug}`, version: meta.studioVersion || sha, draft: meta.draft };
    })));
  }
  return { parent, base, tree, live: live.filter(post => !post.draft) };
}

function images(post) {
  return Array.from(post.body.matchAll(/\/uploads\/([a-f0-9-]{36}\.webp)/g), match => match[1]);
}

export async function publishChanges(post, live, tree, upload, remove = false) {
  const previous = live.find(entry => entry.id === post.id);
  const entries = [];
  const add = (path, value) => entries.push({ path, type: "blob", mode: "100644", ...value });
  const path = `src/content/${post.section}/${post.slug}.md`;
  if (!remove) {
    validate(post, live);
    for (const candidate of [path, `${path}x`]) {
      if (tree.has(candidate) && candidate !== previous?.path) throw new InputError("Another file already owns this URL.");
    }
    const content = markdown({ ...snapshot(post), studioId: post.id, studioVersion: post.version });
    add(path, { content });
    for (const name of new Set(images(post))) {
      const target = `public/uploads/${name}`;
      if (!tree.has(target)) add(target, { sha: await upload(name) });
    }
  }
  if (previous) {
    if (remove || previous.path !== path) add(previous.path, { sha: null });
    const retained = new Set(live.filter(item => item.id !== post.id).flatMap(images));
    if (!remove) images(post).forEach(name => retained.add(name));
    for (const name of new Set(images(previous))) {
      const target = `public/uploads/${name}`;
      if (tree.has(target) && !retained.has(name)) add(target, { sha: null });
    }
  }
  return entries;
}

export async function commitRelease(repos, state, post, remove) {
  const { publicApi, privateApi } = repos;
  const { parent, base, tree, live } = await published(publicApi);
  const previous = live.find(entry => entry.id === post.id);
  if (remove ? !previous : previous?.version === post.version) return;
  const upload = async name => {
    const sha = state.media.find(item => item.name === name)?.sha;
    if (!sha) throw new InputError("An image is missing from the library.");
    const blob = await privateApi(`/git/blobs/${sha}`);
    return (await publicApi("/git/blobs", "POST", { content: blob.content, encoding: "base64" })).sha;
  };
  const changes = await publishChanges(post, live, tree, upload, remove);
  const next = await publicApi("/git/trees", "POST", { base_tree: base, tree: changes });
  const commit = await publicApi("/git/commits", "POST", {
    message: remove ? `Unpublish ${previous.slug}` : `Publish ${post.slug}`,
    tree: next.sha, parents: [parent],
  });
  await publicApi("/git/refs/heads/main", "PATCH", { sha: commit.sha, force: false });
}

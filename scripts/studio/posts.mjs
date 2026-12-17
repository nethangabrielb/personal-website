import { randomUUID } from "node:crypto";

export const today = () => new Date().toISOString().slice(0, 10);
export class InputError extends Error {}

export function authorize(owner, user, origin, expected) {
  return Boolean(owner && user === owner && origin && origin === expected);
}

export function validate(post, others) {
  if (!["blog", "notes"].includes(post.section) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug) || post.slug.length > 100 || post.slug === "index")
    throw new InputError("Use a short URL slug with lowercase letters, numbers and hyphens, not ‘index’.");
  if (![post.title, post.description, post.body].every(value => value.trim()))
    throw new InputError("Add a title, description and article before publishing.");
  if (post.published && (!/^\d{4}-\d{2}-\d{2}$/.test(post.published) || !Number.isFinite(Date.parse(post.published)) || new Date(post.published).toISOString().slice(0,10) !== post.published))
    throw new InputError("Choose a valid publication date.");
  if (others.some(other => other.id !== post.id && other.section === post.section && other.slug === post.slug))
    throw new InputError("That URL is already in use. Choose another slug.");
}

export function snapshot(post) {
  const { id, section, slug, title, description, seoTitle, published, body, version } = post;
  return { id, section, slug, title, description, seoTitle, published, body, version };
}

export function save(posts, input) {
  const old = posts.find(post => post.id === input.id);
  if (old?.version !== input.version) throw new InputError("This post changed elsewhere. Export your edits before reloading.");
  const next = snapshot(input);
  for (const value of Object.values(next)) {
    if (value !== undefined && typeof value !== "string") throw new InputError("Invalid post.");
  }
  const history = old ? [snapshot(old), ...(old.history ?? [])].slice(0, 20) : [];
  return { ...next, version: randomUUID(), history };
}

export function markdown(post) {
  const metadata = ["title", "description", "seoTitle", "published", "studioId", "studioVersion"].filter(key => post[key])
    .map(key => `${key}: ${JSON.stringify(post[key])}`).join("\n");
  return `---\n${metadata}\n---\n\n${post.body}\n`;
}

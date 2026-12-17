import { createHash } from "node:crypto";

import { fits, light, sites, starLimit } from "../../src/data/constellation.ts";
import { framesFor } from "../../src/data/journey.ts";

const reply = (status, data = {}) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store" },
});

// Store all paths, but render only the four newest neighbours plus a rotating
// cross-section of older work. Never return a reader key or unfinished neighbour.
function personalView(data, reader) {
  const paths = data.paths ?? {};
  const completed = Object.keys(paths).filter(key => key !== reader && paths[key].length === starLimit);
  const recent = completed.splice(-4).reverse();
  const older = Math.min(8, completed.length);
  for (let i = 0; i < older; i++) {
    const offset = Math.floor(i * completed.length / older);
    recent.push(completed[(offset + reader.charCodeAt(0)) % completed.length]);
  }
  return { mine: paths[reader] ?? [], others: recent.map(key => paths[key]), dust: data.sky ?? [] };
}

export function cosmosView(data, reader) {
  const paths = data.paths ?? {};
  const keys = Object.keys(paths).filter(key => paths[key].length === starLimit);
  const frames = framesFor(keys.map(key => paths[key]), keys.indexOf(reader));
  return { frames, mine: paths[reader] ?? [], dust: data.sky ?? [] };
}

export async function respond(request, store, sitemap) {
  const url = new URL(request.url);
  const page = url.searchParams.get("page");
  if (!/^\/(notes|blog)\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/$/.test(page) ||
      !sitemap.includes(`<loc>https://nethangabrielb.dev${page}</loc>`)) return reply(404);
  if (!["GET", "POST"].includes(request.method)) return reply(405);
  const id = request.headers.get("x-reader");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) return reply(400);
  const reader = createHash("sha256").update(page + id).digest("base64url").slice(0, 22);
  const version = url.searchParams.get("v");
  const personal = version === "2" || version === "3";
  const view = version === "3" ? cosmosView : personalView;
  let start, additions;
  if (request.method === "POST") {
    if (request.headers.get("origin") !== url.origin) return reply(403);
    if (request.headers.get("content-type") !== "application/json" || Number(request.headers.get("content-length")) > 256) return reply(400);
    const input = await request.json().catch(() => null);
    start = input?.start;
    additions = personal ? input?.points : input?.slots;
    if (!Number.isInteger(start) || start < 0 || !Array.isArray(additions) || !additions.length ||
        start + additions.length > starLimit) return reply(400);
    if (!personal && additions.some(slot => !Number.isInteger(slot) || slot < 0 || slot >= sites)) return reply(400);
  }

  // Keep the original grid for already-open clients. Both versions update the
  // same article atomically, preserving the other version's contributions.
  const key = "v1" + page.slice(0, -1);
  for (let attempt = 0; attempt < 5; attempt++) {
    const record = await store.getWithMetadata(key, { type: "json" });
    const data = record?.data ?? { sky: Array(sites).fill(0), readers: {} };
    const path = data.paths?.[reader] ?? [];
    const used = personal ? path.length : data.readers[reader] ?? 0;
    if (!additions || start < used) return reply(200, personal ? view(data, reader) : { sky: data.sky, used });
    if (start > used) return reply(409);
    if (personal) {
      for (const point of additions) {
        if (!fits(point, path)) return reply(400);
        path.push({ x: point.x, y: point.y });
      }
      data.paths ??= {};
      // Insertion order is completion order even when a reader returns later.
      if (path.length === starLimit) delete data.paths[reader];
      data.paths[reader] = path;
    } else {
      data.sky = additions.reduce((sky, slot, i) => light(sky, slot, used + i), data.sky);
      data.readers[reader] = used + additions.length;
    }
    const condition = record ? { onlyIfMatch: record.etag } : { onlyIfNew: true };
    const result = await store.setJSON(key, data, condition);
    if (result.modified) return reply(200, personal ? view(data, reader) : { sky: data.sky, used: data.readers[reader] });
  }
  return reply(503);
}

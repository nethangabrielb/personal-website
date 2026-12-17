import { createHash } from "node:crypto";

import { light, sites, starLimit } from "../../src/data/constellation.ts";

const reply = (status, data = {}) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store" },
});

export async function respond(request, store, sitemap) {
  const url = new URL(request.url);
  const page = url.searchParams.get("page");
  if (!/^\/(notes|blog)\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/$/.test(page) ||
      !sitemap.includes(`<loc>https://nethangabrielb.dev${page}</loc>`)) return reply(404);
  if (!["GET", "POST"].includes(request.method)) return reply(405);
  const id = request.headers.get("x-reader");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) return reply(400);
  const reader = createHash("sha256").update(page + id).digest("base64url").slice(0, 22);
  let start;
  let slots;
  if (request.method === "POST") {
    if (request.headers.get("origin") !== url.origin) return reply(403);
    if (request.headers.get("content-type") !== "application/json" || Number(request.headers.get("content-length")) > 256) return reply(400);
    const input = await request.json().catch(() => null);
    start = input?.start;
    slots = input?.slots;
    if (!Number.isInteger(start) || start < 0 || !Array.isArray(slots) || !slots.length ||
        start + slots.length > starLimit || slots.some(slot => !Number.isInteger(slot) || slot < 0 || slot >= sites)) return reply(400);
  }

  // Keep the drawing and private allowances together so retries cannot charge
  // a reader twice or overwrite another reader's concurrent addition.
  const key = "v1" + page.slice(0, -1);
  for (let attempt = 0; attempt < 5; attempt++) {
    const record = await store.getWithMetadata(key, { type: "json" });
    const { sky, readers } = record?.data ?? { sky: Array(sites).fill(0), readers: {} };
    const used = readers[reader] ?? 0;
    if (!slots || start < used) return reply(200, { sky, used });
    if (start > used) return reply(409);
    const next = slots.reduce((drawing, slot, i) => light(drawing, slot, used + i), sky);
    readers[reader] = used + slots.length;
    const condition = record ? { onlyIfMatch: record.etag } : { onlyIfNew: true };
    const result = await store.setJSON(key, { sky: next, readers }, condition);
    if (result.modified) return reply(200, { sky: next, used: readers[reader] });
  }
  return reply(503);
}

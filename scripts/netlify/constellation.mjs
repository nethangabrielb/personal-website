import { readFile } from "node:fs/promises";

import { getStore } from "@netlify/blobs";

import { respond } from "../studio/constellation.mjs";

export const config = {
  path: "/api/constellation",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

export default async function constellation(request) {
  try {
    const sitemap = await readFile("public/sitemap.xml", "utf8");
    const store = getStore({ name: "article-skies", consistency: "strong" });
    return await respond(request, store, sitemap);
  } catch {
    return Response.json({}, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

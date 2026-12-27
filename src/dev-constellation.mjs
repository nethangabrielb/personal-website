/* global Request, URL */
import { Buffer } from "node:buffer";
import { readFile } from "node:fs/promises";

// The live service is a Netlify function, so `astro dev` would answer 404 and the
// reader sky would hide itself. Serve the same handler here, with stars kept in
// memory: nothing reaches the real store, and a restart clears them.
export function devConstellation() {
  const records = new Map();
  const store = {
    async getWithMetadata(key) {
      const record = records.get(key);
      return record ? { data: JSON.parse(record.json), etag: String(record.version) } : null;
    },
    async setJSON(key, data, { onlyIfMatch, onlyIfNew }) {
      const record = records.get(key);
      if (onlyIfNew ? record : String(record?.version) !== onlyIfMatch) return { modified: false };
      records.set(key, { json: JSON.stringify(data), version: (record?.version ?? 0) + 1 });
      return { modified: true };
    },
  };

  return {
    name: "dev-constellation",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/constellation", async (req, res, next) => {
        try {
          const { respond } = await server.ssrLoadModule("/scripts/studio/constellation.mjs");
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const request = new Request(new URL(req.originalUrl, `http://${req.headers.host}`), {
            method: req.method,
            headers: Object.entries(req.headers).filter(([name, value]) => !name.startsWith(":") && typeof value === "string"),
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          });
          const response = await respond(request, store, await readFile("public/sitemap.xml", "utf8"));
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(await response.text());
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

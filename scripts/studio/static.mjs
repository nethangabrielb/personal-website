import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const types = new Map(Object.entries({
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml",
  ".woff": "font/woff", ".woff2": "font/woff2", ".pdf": "application/pdf",
  ".xml": "application/xml", ".txt": "text/plain", ".ico": "image/x-icon",
}));

export async function publicFile(dir, pathname) {
  const root = join(dir, "current/dist");
  if (/^\/[a-zA-Z0-9_./-]*$/.test(pathname) && !pathname.includes("..")) {
    const file = extname(pathname) ? pathname : join(pathname, "index.html");
    const type = types.get(extname(file));
    if (type) {
      try {
        return { status: 200, type, bytes: await readFile(join(root, file)) };
      } catch (error) {
        if (!["ENOENT", "ENOTDIR", "EISDIR"].includes(error.code)) throw error;
      }
    }
  }
  return { status: 404, type: types.get(".html"), bytes: await readFile(join(root, "404.html")) };
}

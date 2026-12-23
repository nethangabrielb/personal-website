import { readdir, readFile, writeFile } from "node:fs/promises";

const output = new URL("../dist/", import.meta.url);
const assets = new URL("../public/", import.meta.url);

// Indexability and URLs come from the emitted page metadata.
const pages = (await readdir(output, { recursive: true }))
  .filter((file) => file.endsWith("index.html") && file !== "admin/index.html")
  .sort();
const pagesWithUrls = await Promise.all(pages.map(async (page) => {
  const html = await readFile(new URL(page, output), "utf8");
  if (/<meta name="robots" content="[^"]*\bnoindex\b/i.test(html)) return null;
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical) throw new Error(`Missing canonical URL in ${page}`);
  return canonical;
}));
const urls = pagesWithUrls.filter(Boolean);
const site = new URL(urls[0]).origin;
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>
`;
const robots = `User-agent: *
Allow: /

Sitemap: ${site}/sitemap.xml
`;
for (const dir of [assets, output]) {
  await writeFile(new URL("robots.txt", dir), robots);
  await writeFile(new URL("sitemap.xml", dir), sitemap);
}
console.log(`Generated robots.txt and sitemap.xml for ${urls.length} pages`);

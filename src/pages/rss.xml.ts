import { byDate, publishedNotes } from "@/data/notes";
import { SITE } from "@/data/site";

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export async function GET() {
  const articles = (await Promise.all([publishedNotes("blog"), publishedNotes()])).flat().sort(byDate);
  const items = articles.map(({ collection, id, data }) => {
    const url = new URL(`/${collection}/${id}/`, SITE.siteUrl);
    return `<item><title>${escapeXml(data.title)}</title><link>${url}</link><guid>${url}</guid>
      <description>${escapeXml(data.description)}</description>
      ${data.published ? `<pubDate>${new Date(data.published).toUTCString()}</pubDate>` : ""}</item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${SITE.name} | Writing</title><link>${SITE.siteUrl}</link>
<description>Blog and engineering notes</description>${items.join("")}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml" } });
}

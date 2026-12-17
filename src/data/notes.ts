import { type CollectionEntry, getCollection } from "astro:content";

export const sections = {
  blog: { label: "Blog", description: "Personal essays on learning, work, and life as a developer by Nethan Bagasbas." },
  notes: { label: "Engineering notes", description: "Technical notes on developer tools, software performance, and local inference by Nethan Bagasbas." },
};

export type Section = keyof typeof sections;
export type Article = CollectionEntry<Section>;

export function byDate(a: Article, b: Article) {
  return (b.data.published ?? "").localeCompare(a.data.published ?? "") || b.id.localeCompare(a.id);
}

export async function publishedNotes(section: Section = "notes"): Promise<Article[]> {
  const today = new Date().toISOString().slice(0, 10);
  const entries = await getCollection(section, ({ data }) =>
    !data.draft && (!data.published || data.published <= today));
  return entries.sort(byDate);
}

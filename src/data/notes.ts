import { getCollection } from "astro:content";

export async function publishedNotes() {
  const entries = await getCollection("notes", ({ data }) => !data.draft);
  return entries.sort((a, b) =>
    (b.data.published ?? "").localeCompare(a.data.published ?? "") || b.id.localeCompare(a.id),
  );
}

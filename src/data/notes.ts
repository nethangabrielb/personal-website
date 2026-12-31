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

export interface NoteLink { href: string; title: string; description: string; published?: string }

export const noteLink = ({ collection, id, data }: Article): NoteLink => ({
  href: `/${collection}/${id}/`, title: data.title, description: data.description, published: data.published,
});

// The homepage is for people who don't know these projects yet, so it says what
// each article is about in plain words. A new post uses its own title and description.
const introductions: Record<string, Pick<NoteLink, "title" | "description"> | undefined> = {
  "stopping-ai-review-loops": {
    title: "How I stop AI code reviews from looping",
    description: "What went wrong in those 7 hours, and the rules I use now.",
  },
  "cache-safe-virtual-context": {
    title: "Why deleting context can cost more than keeping it",
    description: "The measurements behind VCTX, including the ones that proved me wrong.",
  },
  "how-diffradius-analyzes-code-changes": {
    title: "How to find what a code change might break",
    description: "The idea behind DiffRadius.",
  },
};

export async function homepageArticles(): Promise<NoteLink[]> {
  const articles = (await Promise.all([publishedNotes("blog"), publishedNotes()])).flat().sort(byDate);
  return articles
    // The local model section already links to this one.
    .filter(({ id }) => id !== "running-a-35b-model-on-6gb-vram")
    .slice(0, 3)
    .map((article) => ({ ...noteLink(article), published: undefined, ...introductions[article.id] }));
}

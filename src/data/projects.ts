import { type CollectionEntry, getCollection } from "astro:content";

type Project = CollectionEntry<"work">["data"];

export const publishedWork = () => getCollection("work", ({ data }) => !data.draft);

export function projectLinks({ links, sourceUrl }: Project) {
  return links.some(({ href }) => href === sourceUrl)
    ? links
    : [...links, { label: "GitHub", href: sourceUrl }];
}

export type ShowcaseProject = Pick<Project,
  "title" | "category" | "year" | "subtitle" | "summary" | "archNote" | "links" | "benchmark"
  | "linkFromArtwork" | "note"
> & {
  slug: string;
  path?: string;
  primaryImage: { src: string; srcSet?: string; width: number; height: number; alt: string };
};

const leetBug: ShowcaseProject = {
  slug: "leet-bug",
  linkFromArtwork: false,
  title: "LeetBug",
  category: "Applications",
  year: "2026",
  subtitle: "I solved it today. Could I solve it again next week?",
  summary: "LeetBug builds review into a 31-day coding practice plan. Problems come back after three or seven days depending on how confident you felt solving them.",
  archNote: "TypeScript · Spaced repetition",
  primaryImage: {
    src: "/leet-bug.svg", width: 960, height: 540,
    alt: "A beetle with code brackets on its wings circles back to a 31-day calendar of stars, with days 1, 4, and 11 lit.",
  },
  links: [{ label: "GitHub", href: "https://github.com/nethangabrielb/leet-bug" }],
};

export async function projectDirectory(): Promise<ShowcaseProject[]> {
  const studies = (await publishedWork())
    .sort((a, b) => (a.data.featuredOrder ?? Infinity) - (b.data.featuredOrder ?? Infinity))
    .map(({ id, data }) => ({
      slug: id, path: `/work/${id}/`, title: data.title, category: data.category, year: data.year,
      subtitle: data.subtitle, summary: data.summary, archNote: data.archNote,
      linkFromArtwork: data.linkFromArtwork, note: data.note,
      links: projectLinks(data), benchmark: data.benchmark,
      // The work schema requires either a screenshot or a benchmark with artwork.
      primaryImage: data.primaryImage ?? data.benchmark!.illustration,
    }));
  return [...studies, leetBug];
}

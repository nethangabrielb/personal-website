import { type CollectionEntry, getCollection } from "astro:content";

type Project = CollectionEntry<"work">["data"];

export const publishedWork = () => getCollection("work", ({ data }) => !data.draft);

export function projectLinks({ links, sourceUrl }: Project) {
  return [...links, { label: "Source", href: sourceUrl }];
}

export const additionalWork: Pick<Project, "title" | "subtitle" | "year" | "sourceUrl">[] = [
  {
    title: "User Import Application",
    year: "2026",
    subtitle: "A PHP CLI and React interface share one CSV importer. Preview invalid rows and duplicate emails before writing to PostgreSQL.",
    sourceUrl: "https://github.com/nethangabrielb/user-import-application",
  },
  {
    title: "LeetBug",
    year: "2026",
    subtitle: "A 31-day coding practice plan that brings problems back after three or seven days based on your confidence.",
    sourceUrl: "https://github.com/nethangabrielb/leet-bug",
  },
];

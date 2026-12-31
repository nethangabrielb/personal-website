import { type CollectionEntry, getCollection } from "astro:content";

type Work = CollectionEntry<"work">;
export type Link = { label: string; href: string };
export type Picture = { src: string; srcSet?: string; width: number; height: number; alt: string };

export interface Project {
  slug: string;
  path?: string;
  title: string;
  subtitle: string;
  archNote: string;
  links: Link[];
  image: Picture;
}

export const publishedWork = () => getCollection("work", ({ data }) => !data.draft);

export function projectLinks({ links, sourceUrl }: Work["data"]): Link[] {
  return links.some(({ href }) => href === sourceUrl)
    ? links
    : [...links, { label: "GitHub", href: sourceUrl }];
}

export function projectImage({ primaryImage, benchmark }: Work["data"]): Picture {
  // The work schema requires either a screenshot or a benchmark with artwork.
  return primaryImage ?? benchmark!.illustration;
}

const screenshot = (name: string, alt: string): Picture => ({
  src: `/${name}-1100.webp`,
  srcSet: `/${name}-550.webp 550w, /${name}-1100.webp 1100w`,
  width: 1100, height: 620, alt,
});

// Projects with public code and no case study.
export const REDLINE: Project = {
  slug: "redline",
  title: "Redline",
  subtitle: "Shows your frame rate and catches stutters while you play, in a 2.89 MB install.",
  archNote: "For Windows 11 games",
  image: screenshot("redline", "Redline showing 143 frames per second and a chart with two stutters marked in red."),
  links: [
    { label: "Get Redline", href: "https://github.com/nethangabrielb/redline/releases" },
    { label: "Code", href: "https://github.com/nethangabrielb/redline" },
  ],
};

export const VESPER: Project = {
  slug: "vesper",
  title: "Vesper",
  subtitle: "A terminal with split panes, Git and coding agents built in.",
  archNote: "For Windows 11 and Linux on Windows",
  image: screenshot("vesper", "Vesper with a list of coding agents beside three terminal panes."),
  links: [
    { label: "Get Vesper", href: "https://github.com/nethangabrielb/Vesper/releases" },
    { label: "Code", href: "https://github.com/nethangabrielb/Vesper" },
  ],
};

export const ORCHESTRATE_DEMO = screenshot("pi-orchestrate-demo",
  "An illustrated demo of Pi Orchestrate handing a date validation task to a second model.");

const LEETBUG: Project = {
  slug: "leet-bug",
  title: "LeetBug",
  subtitle: "I solved it today. Could I solve it again next week?",
  archNote: "TypeScript · Spaced repetition",
  image: {
    src: "/leet-bug.svg", width: 960, height: 540,
    alt: "A beetle with code brackets on its wings circles back to a 31-day calendar, with days 1, 4, and 11 marked.",
  },
  links: [{ label: "Code", href: "https://github.com/nethangabrielb/leet-bug" }],
};

export async function projectDirectory(): Promise<Project[]> {
  const studies = (await publishedWork())
    .sort((a, b) => (a.data.featuredOrder ?? Infinity) - (b.data.featuredOrder ?? Infinity))
    .map(({ id, data }) => ({
      slug: id, path: `/work/${id}/`, title: data.title, subtitle: data.subtitle,
      archNote: data.archNote, links: projectLinks(data), image: projectImage(data),
    }));
  return [...studies, REDLINE, VESPER, LEETBUG];
}

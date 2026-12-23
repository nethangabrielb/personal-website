import { type CollectionEntry, getCollection } from "astro:content";

type Project = CollectionEntry<"work">["data"];

export const publishedWork = () => getCollection("work", ({ data }) => !data.draft);

export function projectLinks({ links, sourceUrl }: Project) {
  return [...links, { label: "Source", href: sourceUrl }];
}

export type ShowcaseProject = Pick<Project,
  "title" | "category" | "year" | "subtitle" | "summary" | "archNote" | "links" | "benchmark"
> & {
  slug: string;
  path?: string;
  primaryImage: { src: string; srcSet?: string; width: number; height: number; alt: string };
  note?: string;
};

const tools: ShowcaseProject[] = [
  {
    slug: "pi-vctx",
    primaryImage: {
      src: "/pi-vctx-640.webp",
      srcSet: "/pi-vctx-640.webp 640w, /pi-vctx-1280.webp 1280w",
      width: 640, height: 360,
      alt: "pi-vctx benchmarks: 99.1% peak warm cache hit rate across six replays, 39.5% lower billed token cost in the 10× replay, 43% less wall time with GLM-5.3 Flash, and no LLM compaction pauses.",
    },
    title: "pi-vctx",
    category: "Open source",
    year: "2026",
    subtitle: "What if coding agents had virtual memory?",
    summary: "When a coding agent runs low on context, pi-vctx replaces older tool output with short references. The agent can retrieve the original output when it needs it again.",
    archNote: "TypeScript · Pi · OMP · Prompt caching",
    note: "/notes/cache-safe-virtual-context/",
    links: [
      { label: "GitHub", href: "https://github.com/nethangabrielb/pi-vctx" },
      { label: "npm", href: "https://www.npmjs.com/package/pi-vctx" },
      { label: "Releases", href: "https://github.com/nethangabrielb/pi-vctx/releases" },
    ],
  },
  {
    slug: "pi-orchestrate",
    title: "Pi Orchestrate",
    category: "Open source",
    year: "2026",
    subtitle: "Why pay a reasoning model to make every edit?",
    summary: "I wanted to keep the model that understands the problem in charge of review, while letting a lower-cost model implement the change. Both work in the same Pi session.",
    archNote: "TypeScript · Pi · Multi-model delegation",
    primaryImage: {
      src: "/pi-orchestrate.svg", width: 960, height: 540,
      alt: "The orchestrator hands the task to the executor, which sends the result back for review.",
    },
    links: [
      { label: "GitHub", href: "https://github.com/nethangabrielb/pi-orchestrate" },
      { label: "npm", href: "https://www.npmjs.com/package/@nethangabrielb/pi-orchestrate" },
      { label: "Releases", href: "https://github.com/nethangabrielb/pi-orchestrate/releases" },
    ],
  },
];

const leetBug: ShowcaseProject = {
  slug: "leet-bug",
  title: "LeetBug",
  category: "Applications",
  year: "2026",
  subtitle: "I solved it today. Could I solve it again next week?",
  summary: "LeetBug builds review into a 31-day coding practice plan. Problems come back after three or seven days depending on how confident you felt solving them.",
  archNote: "TypeScript · Spaced repetition",
  primaryImage: {
    src: "/leet-bug.svg", width: 960, height: 540,
    alt: "A beetle with code brackets on its wings circles back to a 31-day practice calendar.",
  },
  links: [{ label: "GitHub", href: "https://github.com/nethangabrielb/leet-bug" }],
};

export async function projectDirectory(): Promise<ShowcaseProject[]> {
  const studies = (await publishedWork())
    .sort((a, b) => (a.data.featuredOrder ?? Infinity) - (b.data.featuredOrder ?? Infinity))
    .map(({ id, data }) => ({
      slug: id, path: `/work/${id}/`, title: data.title, category: data.category, year: data.year,
      subtitle: data.subtitle, summary: data.summary, archNote: data.archNote,
      links: projectLinks(data), benchmark: data.benchmark,
      // The work schema requires either a screenshot or a benchmark with artwork.
      primaryImage: data.primaryImage ?? data.benchmark!.illustration,
    }));
  return [...tools, ...studies, leetBug];
}

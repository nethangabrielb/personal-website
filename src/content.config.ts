import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

const screenshotSchema = z.object({
  src: z.string(),
  srcSet: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string(),
  caption: z.string(),
});

const diagramNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  lines: z.array(z.string()).min(1).max(2),
  detail: z.string(),
  col: z.number().int().min(0),
  row: z.number().int().min(0),
});

const diagramEdgeSchema = z.object({
  from: z.string(),
  to: z.string(),
  label: z.string().optional(),
});

const work = defineCollection({
  loader: glob({ base: "./src/content/work", pattern: "**/*.mdx" }),
  schema: z.object({
    featuredOrder: z.number().int().positive().optional(),
    category: z.enum(["Open source", "Systems & AI", "Applications"]).default("Applications"),
    languages: z.array(z.string()).min(1),
    linkFromArtwork: z.boolean().default(false),
    note: z.string().startsWith("/notes/").optional(),
    draft: z.boolean().default(false),
    title: z.string(),
    year: z.string(),
    dateRange: z.string(),
    subtitle: z.string(),
    summary: z.string(),
    archNote: z.string(),
    stack: z.array(z.string()),
    links: z.array(z.object({ label: z.string(), href: z.url() })),
    sourceUrl: z.url(),
    problem: z.string(),
    primaryImage: screenshotSchema.optional(),
    benchmark: z.object({
      illustration: screenshotSchema.pick({ src: true, width: true, height: true, alt: true }),
      model: z.string(), hardware: z.string(), host: z.string(),
      context: z.string(), structured: z.number(), conversation: z.number(),
    }).optional(),
    gallery: z.array(screenshotSchema),
    diagram: z.object({
      ariaLabel: z.string(),
      nodes: z.array(diagramNodeSchema).min(2),
      edges: z.array(diagramEdgeSchema).min(1),
    }),
  }).refine(({ primaryImage, benchmark }) => Boolean(primaryImage) !== Boolean(benchmark),
    "Choose one preview: primaryImage or benchmark"),
});

const writing = (section: "blog" | "notes") => defineCollection({
  loader: glob({ base: `./src/content/${section}`, pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    seoTitle: z.string().optional(),
    published: z.iso.date().optional(),
    draft: z.boolean().default(false),
  }),
});

const notes = writing("notes");
const blog = writing("blog");

export const collections = { work, notes, blog };

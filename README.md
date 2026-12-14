# Nethan Bagasbas

Source for [nethangabrielb.dev](https://nethangabrielb.dev/), a static portfolio of engineering projects and notes.

## Development

Use pnpm and a Node.js version supported by Astro 7. Install the locked dependencies with `pnpm install --frozen-lockfile`, then run `pnpm dev`.

Run checks in this order:

```sh
ASTRO_TELEMETRY_DISABLED=1 pnpm astro check
pnpm lint
ASTRO_TELEMETRY_DISABLED=1 pnpm build
```

`pnpm preview` serves the generated `dist/` directory. Publish that directory as static files. Use `pnpm build` rather than invoking Astro directly: the postbuild script reads emitted page canonicals and updates `robots.txt` and `sitemap.xml` in both `dist/` and `public/`. No server process is required in production.

## Structure

- Astro renders the routes in `src/pages/` and the shared `src/layouts/BaseLayout.astro`. Astro’s client router handles page transitions. Tailwind CSS v4 runs through its Vite plugin. `src/styles/global.css` defines the monochrome palette and typography using self-hosted Geist and IBM Plex Mono.
- React 19 hydrates the homepage work selector on load and the architecture diagrams when visible. Notes, project indexes, and case study prose are static HTML.
- `src/data/site.ts` holds profile, experience, education, stack, and contact details. `src/content.config.ts` validates MDX frontmatter for both collections.

## Authoring

**Projects:** Add `src/content/work/<slug>.mdx` for `/work/<slug>/`. Copy an existing entry for the diagram nodes and edges. Set `subtitle` for compact lists, `summary` for the introduction and metadata, `archNote` for preview technologies, and `links` for public resources. Source is appended from `sourceUrl`. Choose exactly one `primaryImage` or `benchmark`. A positive `featuredOrder` places the project on the homepage; omit it to keep just the archive and case study. Source-only projects belong in `src/data/projects.ts`.

**Notes:** Add `src/content/notes/<slug>.mdx` with `title` and `description`. Set `published` to a quoted ISO date (`YYYY-MM-DD`) when the publication date is known. Dated notes sort newest first. The notes index and navigation appear only when there is published content.

Set `draft: true` in either collection to exclude an entry from routes, listings, and the sitemap. Check contextual links in other articles when moving an entry back to draft.

**Media:** Put optimized WebP screenshots and width variants in `public/`. Supply root-relative `src`, `srcSet`, intrinsic dimensions, descriptive `alt`, and a caption. Use the largest image for `src` so visitors can open it at full resolution. Keep the resume, verification file, icons, and social preview paths stable. After changing the tab icon in `public/nethan-icon.svg`, run `node scripts/generate-favicon.js` to regenerate the PNG and Apple touch variants. See `DESIGN.md` for layout and typography conventions.

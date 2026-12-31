# COPY.md — nethangabrielb.dev

The pages are the source of truth for copy. This file says where each part lives and which facts go stale. Voice and style rules are in `DESIGN.md`.

| Text | File |
| --- | --- |
| Experience, tech stack, contact links, default title and description | `src/data/site.ts` |
| Homepage sections | `src/components/home/*.astro` |
| About text (homepage and `/about/`) | `src/components/Bio.astro` |
| Case studies | `src/content/work/*.mdx` |
| Projects without a case study | `src/data/projects.ts` |
| Articles | the writing studio, or `src/content/{notes,blog}/` |
| Plain-language article titles on the homepage | `src/data/notes.ts` |

## Facts to keep current

- **Role and job results:** `src/data/site.ts`, and the structured data in `src/layouts/BaseLayout.astro`. The 5.3 and 0.28 second figures also set the hero in `Hero.astro` and `--now` in `global.css`.
- **GitHub stars and npm downloads:** `Vctx.astro` and `LocalModel.astro`. They are typed in by hand, last checked in December 2026.
- **VCTX benchmark figures:** `Vctx.astro`, from `bench/BENCHMARK.md` in the VCTX repository.
- **Resume:** `public/bagasbas-resume.pdf`. Keep its dates and claims in step with the site.

Do not invent facts, dates, metrics, or internal project names.

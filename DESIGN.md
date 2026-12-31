# DESIGN.md — nethangabrielb.dev

## 1. Aesthetic direction

**Drawn to scale.** Nethan's work is making heavy things small and slow things fast, so the site shows its results at their real proportions. The homepage opens on a screen that is 5.3 seconds wide, with a yellow edge that is 0.28 of them. Every bar and block below follows the same rule.

- **Blue is the starting point**: the problem, the full bill, the heavy thing.
- **Yellow is what Nethan made of it.** Don't spend it on decoration. The footer is the exception, because it asks for the next job.
- If a shape looks like a measurement, it must be one. Keep the number, its unit, and its source beside it, and say which parts are simplified.

The site is light-only, with square corners and flat colour.

## 2. Stack and constraints

- **Framework:** Astro (static output), MDX, Content Layer API (`astro/zod`).
- **Styling:** Tailwind CSS v4 via `@tailwindcss/vite` (not `@astrojs/tailwind`). Tokens and shared classes live in `src/styles/global.css`. A component's own layout lives in its scoped `<style>`.
- **Client JavaScript:** small custom elements that start in `connectedCallback` and clean up in `disconnectedCallback`, so they survive client-side navigation. React hydrates only for `ArchitectureDiagram.tsx` (`client:visible` on `/work/[slug]`).
- **Page transitions:** `<ClientRouter />` with a `160ms` cross-fade.

## 3. Colour

| Token | Value | Use |
| --- | --- | --- |
| `--blue` | `#1b32d1` | Opening bands, full bars, the selected diagram node |
| `--deep` | `#0d1a78` | Empty space inside a blue scene, the reader stars |
| `--pale` | `#93a1ff` | The lighter half of a blue pair: cached text, blocks on disk |
| `--mine` | `#ffdc2b` | Nethan's result, the footer, button hover |
| `--ink` | `#0b1030` | Text, rules, buttons, the band above articles and the admin |
| `--soft` | `#4a5070` | Notes, dates, and captions on white |
| `--line` | `#c9cde2` | Image borders and light rules |
| `--ground` | `#eef0fb` | Chart and diagram backgrounds |

Text keeps at least 4.5:1 contrast. On blue, notes use `#dfe3ff`. Don't tint product screenshots.

## 4. Typography

- **Archivo** for everything. Headings are weight 800 at 112% width (`h1`, `h2`, `.display-sm`). The font file is in `src/assets/fonts/` and is served through Astro's `fonts` setting, so builds don't need the network.
- **IBM Plex Mono** only for code and architecture diagrams.
- Reading measure is `52–68ch`.

## 5. Layout

- Everything is left-aligned. `--gutter` sets the page margins and `.section` the vertical rhythm.
- **Homepage order:** hero → experience → tech stack → selected work → VCTX → local model → more tools → how I work and articles → about → contact. A recruiter who stops after the third section has seen the job, the skills, and three live apps.
- **Inner pages** open with `PageTitle`, a band that sits behind the nav: blue for work and about, ink for articles.
- Lists of text use `.ledger` or `NoteList`: a 2px rule, the name on the left, the detail on the right.
- One column at `820px` and below.

## 6. Components

- **`home/Hero.astro`:** the 5.3 second axis. The replay button runs at real speed.
- **`ScaleBar.astro`:** one result against its starting point. `maybe` draws the uncertain part hatched.
- **`home/CacheSession.astro`:** the VCTX simulation. The billing rules are in `src/data/cache-session.ts` and tested in `scripts/studio/cache-session.test.mjs`, because the text beside it quotes the outcome.
- **`home/LocalModel.astro`:** 138 blocks of 0.25 GiB. The bins' `--columns` and `--rows` drive both the CSS and the script.
- **`ProjectCard.astro`:** every project in a grid gets an image, a sentence, a note, and links. Never mix cards with and without images.
- **`Links.astro`:** a row of links. External ones open in a new tab with `rel="noopener noreferrer"`.
- **`CopyEmail.astro`:** copies the address and announces it through its own `role="status"`.
- **`ReaderSky.astro`:** the shared constellation beside articles. It plays its melody only after a tap, with its own sound switch.
- **Project artwork:** projects without an interface screenshot use an original `960 × 540` SVG in `public/`, on flat `--blue` with white linework and yellow for the one idea that matters. SVGs loaded as images can't use site fonts or tokens, so they use Arial and literal colours.
- **Link previews:** `public/portfolio-social.png` and `public/social/<slug>.jpg`, `1200 × 630`, with the yellow edge on the left.

**Motion:** each animation shows a measurement or a cause, runs once, and can be replayed. Nothing loops. Under `prefers-reduced-motion` everything shows its final state.

### Writing

- **Voice:** first person, plain sentences, one idea each. Someone who isn't a developer should be able to follow the homepage.
- **Order:** say what a thing is before what it does, and what it does before any number.
- **Project subtitle:** the question or frustration that started the project, in Nethan's words.
- **Project summary:** starts with the project's name and says what it does. Leave the stack to `archNote`, which lists up to four short items.
- **Decision headings:** start with a verb and name the decision ("Keep a moving feed in order"), not a topic ("Performance").
- **Captions and diagram details:** full sentences that say what to notice. Alt text says what is visible.
- **Numbers:** give the conditions and the limits beside every measurement.

## 7. Hard bans

Do not generate or retain any of the following:

1. Zero-padded index numbers (`01`, `02`, `03`) on sections, cards, tabs, or projects.
2. Uppercase `tracking-widest` eyebrow labels above headings.
3. Pill or tag clouds (`rounded-full` badges around tech stacks, status pills like "Active Role").
4. Bento stat grids or KPI summary cards.
5. Bordered cards wrapping text blocks.
6. Decorative telemetry: live clocks, GPS coordinates, `++` crosshairs, or keyboard-shortcut banners.
7. Fake macOS window dots or fake browser URL bars around screenshots.
8. Multi-tab carousels or `UI Preview / Blueprint` toggles on homepage project cards.
9. Contact forms.
10. Emojis anywhere in UI or copy.
11. Repeating the same role, degree, or credential across sections of one page.
12. Gradients, glows, glass effects, and rounded corners.

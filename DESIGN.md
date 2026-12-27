# DESIGN.md — nethangabrielb.dev

## 1. Aesthetic Direction

**The sky beneath the ground.** The site takes its mood from Nokron, the underground city in Elden Ring. Architecture is the layout: visitors stand in a gateway, pass a colonnade, and follow a river to a still pool. Dark-only.

The reference is a mood, not a skin. All scenery is original flat SVG. Never use game screenshots, logos, icons, fonts, or UI frames. Navigation, labels, and descriptions of work stay literal ("Work", never "Legacy Dungeons"). The nod is stated once, in the `/about` colophon.

## 2. Tech Stack & Constraints

- **Framework:** Astro (static output) + MDX + Content Layer API (`astro/zod`)
- **Styling:** Tailwind CSS v4 via `@tailwindcss/vite` (do NOT use deprecated `@astrojs/tailwind`). All tokens live in `src/styles/global.css`.
- **Package Manager:** `pnpm`
- **Client JavaScript Budget:** Scenery is build-time SVG and CSS. React islands hydrate only for `Colonnade.tsx` (`client:load` on `/`) and `ArchitectureDiagram.tsx` (`client:visible` on `/work/[slug]`).
- **Navigation Transitions:** Astro `<ClientRouter />` with a `160ms` cross-fade.

## 3. Color System

Flat fills only. Depth comes from layered silhouettes, never gradients, glassmorphism, or glowing shadows.

| Token | Value | Strict Usage |
| --- | --- | --- |
| `--bg` | `#090B18` | Page canvas, gateway stone, nearest silhouettes |
| `--surface`, `--surface-hover` | `#12152A`, `#1B2040` | Colonnade wall, frames, code, hover fill |
| `--stone-line` | `#3D4672` | Carved moldings. Never text |
| `--sky`, `--cloud-1`, `--cloud-2` | `#172353`, `#1D2C65`, `#263676` | Sky, clouds, window panes |
| `--ruin-far`, `--ruin-mid` | `#131C45`, `#0E1430` | Distant silhouettes |
| `--water` | `#13204C` | River and pool |
| `--ink` | `#E9E6DC` | Titles, active states, primary button |
| `--ink-secondary` | `#A9ABC0` | Body copy |
| `--ink-muted` | `#9092AB` | Dates. Not on `--cloud-2` |
| `--star` | `#9DB8FF` | Links, focus rings, lit constellations |
| `--gold` | `#D8BE84` | The star held by the enthroned figure, and nothing else |

Text keeps at least 4.5:1 contrast on whatever is behind it. Do not tint product screenshots.

## 4. Typography

- **Cormorant** (`.display`, weight 500) for titles and project names only, `1.3rem` and up. It is too thin for text.
- **EB Garamond** for all reading and interface text. Italic marks dates and captions.
- **IBM Plex Mono** only for code and architecture diagrams.
- Garamond runs small, so the root font size is `118.75%`. Size type in rem. Numerals are lining, so names like AD107 stay legible.
- Reading measure is `60–62ch`.

## 5. Layout

- **One center axis**, like a nave. Titles, headings, and actions are centered; paragraphs longer than three lines are left-aligned. The river is the one place that leaves the axis.
- **Homepage:** gateway (name, one line, profile links) → introduction → colonnade (work) → notes → pillars (technical background) → river (experience, then education) → pool (footer).
- **Inner pages:** `PageTitle`, then content. Projects and `/about` get an arched window above the title. No skyline behind long text.
- **Corners** are square or `2px`. Curves belong to arches and water.

## 6. Components

- **`Gateway.astro`:** full-screen `Sky` and `City` seen through a giant arch. Use with `<BaseLayout scene>`. Used on `/` and `/404`. Stars are masked out behind the navigation and title.
- **`City.astro`:** the skyline and throne. `reflected` flips it for the footer pool.
- **`ArchWindow.tsx`:** a lancet window holding one project's constellation, lit by its `.window` parent. Each new project needs a drawing in `src/data/project-stars.ts`; without one it falls back to an N.
- **`Colonnade.tsx`:** an accessible tab list. Left and Right, `Home`, and `End` move between windows; the choice persists in history state. Below `64rem` it scrolls sideways, with the next window peeking in.
- **`Course.astro`:** the river. The bends are computed from the number of stops, so adding one needs no redraw.
- **`Pillars.astro`, `CopyEmail.astro`, `PageTitle.astro`:** shared across pages.
- **Project artwork:** projects without a real interface screenshot use an original `960 × 540` SVG in `public/`. Each one sits on the same sky, clouds, and dark ground, with `--ink` linework, `--ruin-mid` fills, and `--star` for the one idea that matters. SVGs loaded as images cannot use site fonts or tokens, so they use `Georgia, serif` and literal color values.
- **`Ambience.astro`:** optional background music, off by default and remembered per browser. The score in `src/scripts/ambience-score.ts` is original and generated live. Never replace it with game audio or an imitation of a game track. It is a sparse lament in B minor, which shares its notes with the constellation melody in D. Keep the silences, and avoid full major chords.
- **`ReaderSky.astro`:** plays its melody only after a tap, with its own sound switch.

**Motion:** scrolling walks you through the gate, and one star falls on arrival. No looping ambient animation. Everything stops under `prefers-reduced-motion`, and browsers without scroll timelines get a still scene. Write `animation-timeline` rules as longhands: the CSS minifier folds the shorthand into a form browsers reject.

### Writing

- **Voice:** first person, plain sentences, one idea each. Atmosphere belongs in the scenery and the homepage introduction; project pages stay literal.
- **Project subtitle:** the question or frustration that started the project, in Nethan’s words.
- **Project summary:** starts with the project’s name and says what it does. Leave the stack to `archNote`, which lists up to four short items.
- **Decision headings:** start with a verb and name the decision ("Keep a moving feed in order"), not a topic ("Performance").
- **Captions and diagram details:** full sentences that say what to notice. Alt text says what is visible.
- **Numbers:** give the conditions and the limits beside every measurement.

## 7. HARD BANS (Zero Tolerance)

Do NOT generate or retain any of the following:

1. Zero-padded index numbers (`01`, `02`, `03`, `04`) on sections, cards, tabs, or projects.
2. Uppercase `tracking-widest` eyebrow labels above headings.
3. Pill/tag clouds (`rounded-full` badges around tech stacks, status pills like "Active Role" or "Live Production").
4. Bento stat grids or KPI summary cards.
5. Bordered cards wrapping text blocks (bio cards, experience cards, stack boxes, contact link cards).
6. Decorative telemetry: live clocks, GPS coordinates, `++` crosshairs, or keyboard-shortcut banners.
7. Fake macOS window dots or fake browser URL bars around screenshots.
8. Multi-tab carousels or `UI Preview / Blueprint` toggles on homepage project cards.
9. Contact forms.
10. Emojis anywhere in UI or copy.
11. Repeating the same role, degree, or credential across multiple sections.

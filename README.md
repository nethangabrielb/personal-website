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

`pnpm preview` serves the generated `dist/` directory. Publish that directory as static files. Use `pnpm build` rather than invoking Astro directly: the postbuild script reads emitted page canonicals and updates `robots.txt` and `sitemap.xml` in both `dist/` and `public/`. No server process is required for file-based publishing. Use the Netlify Functions setup below for hosted editing. The standalone Node service is a separate alternative.

## Article navigation and reader stars

Blog posts and engineering notes with at least two level-two or level-three headings get an automatic “On this page” list. Each article also has a shared constellation on Netlify. It appears under the contents on desktop and after the article on small screens. Each reader gets a personal five-star constellation. Tap anywhere in the sky, aim with the arrow keys and press Enter or Space, or activate the text for a random placement. Stars connect only to your previous star. Partial drawings resume in the same browser; only finished shapes join the shared background. **Find my stars** follows your own branch and reconnects your original five stars in order, with the same melody and stereo placement. **Return to cosmos** takes the same route back. Select **Skip journey** or press Escape to finish immediately. Reduced motion skips the zoom and the sound switch works independently.

To rehearse the full journey locally, run `pnpm dev` and visit `http://localhost:4321/notes/stopping-ai-review-loops/?cosmos=demo` (use the port Astro prints). This development-only preview uses 2,000 synthetic drawings and a completed signature. It never calls the constellation API or consumes a star. Use **Find my stars** to begin. To try placing stars, open any article under `pnpm dev`: `src/dev-constellation.mjs` runs the real handler with stars kept in memory, so nothing reaches production and a restart clears them. `pnpm preview` has no API, so the sky stays hidden there.

The `/api/constellation` function uses the site-wide `article-skies` Netlify Blobs store. No extra API key is needed. Reads and writes count toward Netlify usage. Each page path has its own drawing, so changing a slug starts a new sky. In completion order, every twelve drawings form a galaxy, every twelve galaxies form a cluster, and so on. Incomplete groups stay in the overview at their own scale. The server derives the overview and just the current reader’s route on load and placement; a recent drawing can still be in the foreground of a large cosmos. All paths remain stored, with no public totals. Legacy grid stars remain as dust; since those placements had no individual paths, every browser gets a fresh personal drawing. The five-star allowance uses a random per-article browser identifier in local storage and a hashed key alongside its path. Clearing site data or switching devices can reset it; this is not proof of unique people. Netlify rate limits the endpoint, and conditional writes protect simultaneous updates. A static-only preview does not host this function.

## Owner-only writing studio

The blog archive is at `/blog/`. The latest three posts across the blog and engineering notes appear on the homepage once published. Blog posts and engineering notes share `/rss.xml`. The public site contains only a sign-in shell at `/admin/`; deploying `dist/` alone does **not** enable editing.

### Netlify setup (recommended)

The production functions use **nethangabrielb/personal-website** on `main` as the public site and **nethangabrielb/personal-website-content** on its default branch as private storage. Confirm those names and the Netlify production branch before enabling. The private repo can be empty: no README, clone, build hook or manual first commit required. Opening the studio only reads; saving a draft or uploading the first image creates the initial commit.

1. In the existing GitHub OAuth App set Homepage URL to `https://nethangabrielb.dev` and Authorization callback URL to `https://nethangabrielb.dev/admin/api/callback`. GitHub sign-in verifies identity, not repository write privileges.
2. In GitHub Developer settings create a **fine-grained personal access token** for only the two repositories above, with **Contents: Read and write** and the automatic Metadata read permission. No workflow or administration access. Set an expiration and rotate before it expires. Direct pushes to the public main branch must be allowed for the account. Do not bypass branch protections.
3. In Netlify, set these variables privately for **Production only**, scoped to **Functions** where available. Never set them in netlify.toml, client code or deploy previews. Do not share their values.
   - `STUDIO_ORIGIN`: `https://nethangabrielb.dev` (no trailing slash; use the browser's canonical origin).
   - `STUDIO_OWNER`: numeric GitHub account ID, not username.
   - `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`: from the OAuth app.
   - `STUDIO_REPO_KEY`: the fine-grained repository token.
4. Deploy the reviewed code via the existing Netlify Git integration (`pnpm build`, publish directory `dist`). The functions directory and API rewrite are in `netlify.toml`. No persistent Node process or Supabase project is required. Re-deploy after changing variables.
5. Visit `/admin/`, sign in, save a harmless test draft, reload and check the private repo. Confirm no public file was created. Test image insertion and private preview. Only test publishing with content you are comfortable making permanently public. Check the GitHub commit and **Netlify deploy result** separately. GitHub success is not a deployment receipt.

**Hosted behavior:** The private store contains `studio.json` with the working copies, dates and up to 20 recent revisions, plus `media/`. The first save imports existing top-level articles. Keep this repository private, dedicated to the studio and backed up. Use the editor as the source of truth after initialization. Avoid editing articles directly in the public repo or via the standalone editor. Hosted saves run after six idle seconds or explicitly. Wait for “Draft saved” before leaving. Each save creates a private Git revision. Hosted limits: 150 KB per post, 3.5 MB total working archive including history, 4 MB per input image. Private preview renders the title and article body without the public page navigation.

**Markdown in Blog and Engineering notes:** Preview and published articles support GitHub-style tables, task lists, strikethrough, footnotes, fenced code, definition lists, superscripts and subscripts. Choose **Table**, **Inline math** or **Equation** to insert an editable example. Use `$x^2$` in a sentence, or place `$$` on separate lines around a [KaTeX expression](https://katex.org/docs/supported.html). Fenced `math` blocks also work. Use `\$` for a literal dollar sign.

**Publication:** A single non-forced public branch update includes the requested Markdown file and its referenced images. A future date saves a private snapshot for the scheduled Netlify function (every 15 minutes UTC, one due post per run). The schedule needs a valid repository key and active Netlify functions. This consumes provider usage even on an idle blog. The Git integration rebuilds the site after each public update. If the build fails, inspect Netlify and retry the deploy, or correct the post and publish another version. Unpublishing removes the current article and unshared studio images from the branch, **not Git history, past deploys or caches**. Deleting a draft likewise does not purge private history. Never include secrets. A timed-out publish can take 90 seconds to unlock; reload and check both repositories before retrying. Monitor GitHub access, Netlify limits, and scheduled function logs.

### Standalone Node alternative (not required on Netlify)

1. Use a dedicated writable checkout on a persistent Linux host with Node 24, pnpm and the locked dependencies. Run one process, not multiple replicas. Do not run the development server in this checkout. No database or GitHub repository permissions are required.
2. Create a GitHub OAuth App. For local use set its homepage to `http://127.0.0.1:4322` and callback to `http://127.0.0.1:4322/admin/api/callback`. For production use the real HTTPS origin and the same callback path. Use separate OAuth apps for local and production.
3. Supply these **server process settings** through your host's private settings, not through public Astro variables or tracked files. The service does not load dotenv files.

   - `STUDIO_ORIGIN`: exact browser origin, no trailing slash. Use `http://127.0.0.1:4322` locally.
   - `STUDIO_OWNER`: your immutable numeric GitHub user ID, not your handle. GitHub's public user profile API returns this as `id`.
   - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`: the OAuth app settings.
   - `STUDIO_DATA`: optional absolute path to persistent private storage outside the checkout. Defaults to `~/.portfolio-studio`. Keep it private and backed up.

4. Run `pnpm studio`. It builds the site, then listens on `127.0.0.1:4322`. Open `/admin/` at the configured origin. In production reverse-proxy **all** paths over HTTPS to that listener, preserving the browser Origin header. Disable caching and request/query logging for `/admin/*`, allow 8 MB uploads and a build timeout of at least 120 seconds. Do not expose the checkout or storage directory. Do not point the live site at the ordinary repo `dist/` when using studio publishing.
5. Sign in via GitHub. Only the configured account can access posts and media. Sessions last eight hours and end on sign-out, another login or service restart. If a session expires, sign back in from another tab and retry the save.

### Standalone authoring and recovery

On first start the studio imports the current top-level notes and blog files. The studio uses Markdown, not executable MDX; the existing DiffRadius code sample is converted to a fenced block. After import the private store owns writing. Changes to repo articles are **not** synchronized. Restarting the service rebuilds the site from the current code and last published versions. Do not switch back to a plain repo build without exporting published writing and referenced media first.

Use **New post** to choose Blog or Engineering notes. Enter a URL slug, title, description and Markdown. Drafts autosave; **Preview** builds a private article on demand. Images are re-encoded as WebP. Only referenced uploads enter the public release. Avoid embedding untrusted HTML. Changing a published slug or section changes its URL without a redirect.

**Publish** builds a separate static release and switches the live symlink only on success. A future date schedules the saved version for midnight UTC (checked every minute while running). Schedule again to include later edits. **Unpublish** also cancels a schedule. Already-downloaded copies and third-party caches cannot be recalled.

**Export writing** downloads text, current versions and revision history, not the image bytes. **Download Markdown** exports one working copy. For full recovery back up the entire private data directory with the service stopped, preserving its symlink and absolute location. Never publish these backups. If a save fails, download the working copy before reloading. Keep at most one editing tab open. The last 20 draft revisions are available when reopening a post.

Run `pnpm test:studio` for synthetic publication, visibility, access-rule and recovery tests. Before going live verify sign-in, draft recovery, preview, image insertion, publishing, unpublishing and sign-out on a separate test instance.

## Structure

- Astro renders the routes in `src/pages/` and the shared `src/layouts/BaseLayout.astro`. Astro’s client router handles page transitions. Tailwind CSS v4 runs through its Vite plugin. `src/styles/global.css` defines the palette, typography, and shared classes. Archivo is self-hosted from `src/assets/fonts/` through Astro’s `fonts` setting; IBM Plex Mono sets code and diagrams.
- The homepage sections are in `src/components/home/`. Their interactive parts are small custom elements with no framework. React 19 hydrates only the architecture diagrams, when visible. Everything else is static HTML.
- `src/data/site.ts` holds profile, experience, stack, and contact details. `COPY.md` lists where the rest of the text lives and which facts go stale. `src/content.config.ts` validates MDX frontmatter for both collections.

## Authoring

**Projects:** Add `src/content/work/<slug>.mdx` for `/work/<slug>/`. Copy an existing entry for the diagram nodes and edges. Set `subtitle` for compact lists, `summary` for the introduction and metadata, `archNote` for preview technologies, and `links` for public resources. Source is appended from `sourceUrl`. Choose exactly one `primaryImage` or `benchmark`. `featuredOrder` sets the position on `/work/`; projects without it come after the others. Set `note` to link the related article. The homepage picks its projects in `src/components/home/`. Source-only projects belong in `src/data/projects.ts`.

**Blog:** Add `src/content/blog/<slug>.md` with `title`, `description` and optional `seoTitle` and quoted `published` date. Future dates become visible on the first build on or after that UTC date.

**Notes:** Add `src/content/notes/<slug>.mdx` with `title` and `description`. Set `published` to a quoted ISO date (`YYYY-MM-DD`) when the publication date is known. Dated notes sort newest first. The notes index and navigation appear only when there is published content.

Set `draft: true` in either collection to exclude an entry from routes, listings, and the sitemap. Check contextual links in other articles when moving an entry back to draft.

**Media:** Put optimized WebP screenshots and width variants in `public/`. Supply root-relative `src`, `srcSet`, intrinsic dimensions, descriptive `alt`, and a caption. Use the largest image for `src` so visitors can open it at full resolution. Keep the resume, verification file, icons, and social preview paths stable. After changing the tab icon in `public/nethan-icon.svg`, run `node scripts/generate-favicon.js` to regenerate the PNG and Apple touch variants. See `DESIGN.md` for layout and typography conventions.

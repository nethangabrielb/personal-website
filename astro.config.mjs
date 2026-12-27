import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import { devConstellation } from "./src/dev-constellation.mjs";
import { markdown } from "./src/markdown.mjs";

export default defineConfig({
  site: "https://nethangabrielb.dev",
  output: "static",
  markdown,
  integrations: [mdx(), react()],
  vite: {
    plugins: [tailwindcss(), devConstellation()],
  },
});

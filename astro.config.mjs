import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";

import { devConstellation } from "./src/dev-constellation.mjs";
import { markdown } from "./src/markdown.mjs";

export default defineConfig({
  site: "https://nethangabrielb.dev",
  output: "static",
  markdown,
  integrations: [mdx(), react()],
  // The file lives in the repo because the writing studio builds previews offline.
  fonts: [{
    provider: fontProviders.local(),
    name: "Archivo",
    cssVariable: "--font-archivo",
    fallbacks: ["Arial", "sans-serif"],
    options: {
      variants: [{ src: ["./src/assets/fonts/archivo.woff2"], weight: "400 800", stretch: "100% 112%", style: "normal" }],
    },
  }],
  vite: {
    plugins: [tailwindcss(), devConstellation()],
  },
});

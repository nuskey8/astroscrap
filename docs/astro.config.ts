import { defineConfig } from "astro/config";
import astroscrap from "astroscrap";

const base = process.env.DOCS_BASE || "/";
const site = process.env.DOCS_SITE || "https://astroscrap.nuskey8.workers.dev";

export default defineConfig({
  site,
  base,
  integrations: [
    astroscrap({
      title: "Astroscrap",
      author: "nuskey8",
      lang: "en",
      search: { placeholder: "Search documentation..." },
      header: {
        items: [
          { type: "themeToggle" },
          {
            type: "brand",
            brand: "siGithub",
            label: "GitHub",
            url: "https://github.com/nuskey8/astroscrap",
          },
        ],
      },
    }),
  ],
});

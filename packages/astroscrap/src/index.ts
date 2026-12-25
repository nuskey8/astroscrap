// oxlint-disable-next-line typescript/triple-slash-reference -- loads the virtual module declaration for consumers.
/// <reference path="./lib/config/virtual-config.d.ts" />

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import {
  createVirtualConfigPlugin,
  noteSlug,
  noteUrl,
  resolveOptions,
  type ScrapOptions,
} from "./lib/config";
import { markdownConfig } from "./lib/markdown";
import { copyGeneratedThumbnails } from "./lib/notes";

export { scrapLoader } from "./loader";
export type { ScrapParser, ScrapRenderContext, ScrapRenderResult } from "./parser-types";
export type { HeaderItem, ScrapOptions } from "./lib/config";

const PAGES = [
  ["/", "index.astro"],
  ["/[id]", "[id].astro"],
  ["/404", "404.astro"],
  ["/_astroscrap/search.json", "search.json.ts"],
  ["/_astroscrap/notes/[page]", "notes-page.astro"],
] as const;

export default function scrap(options: ScrapOptions = {}): AstroIntegration {
  const settings = resolveOptions(options);

  return {
    name: "astroscrap",
    hooks: {
      "astro:config:setup": ({ config, injectRoute, updateConfig }) => {
        updateConfig({
          markdown: markdownConfig(config, settings.baseDir, noteSlug, (id) =>
            noteUrl(id, config.base),
          ),
          prefetch: config.prefetch ?? true,
          vite: {
            plugins: [
              createVirtualConfigPlugin(
                settings,
                config.root,
                existsSync(new URL("favicon.svg", config.publicDir)),
              ),
              {
                name: "astroscrap:katex-font-display",
                enforce: "pre",
                transform(css, id) {
                  if (id.endsWith("/katex/dist/katex.min.css")) {
                    return css.replaceAll("font-display:block", "font-display:swap");
                  }
                },
              },
            ],
          },
        });

        for (const [pattern, page] of PAGES) {
          injectRoute({
            pattern,
            entrypoint: new URL(`../../src/pages/${page}`, import.meta.url),
            prerender: true,
          });
        }
        if (settings.sort) {
          injectRoute({
            pattern: "/_astroscrap/notes.json",
            entrypoint: new URL("../../src/pages/notes.json.ts", import.meta.url),
            prerender: true,
          });
        }
      },
      "astro:build:done": ({ dir }) => {
        copyGeneratedThumbnails(fileURLToPath(dir));
      },
    },
  };
}

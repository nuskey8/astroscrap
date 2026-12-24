import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glob, type Loader, type LoaderContext } from "astro/loaders";
import { cosense } from "./lib/cosense";
import { parseNoteFrontmatter } from "./lib/frontmatter";
import { noteUrl } from "./lib/paths";

import type { ScrapParser } from "./parser-types";

interface GlobEntryType {
  extensions: string[];
  getEntryInfo(params: { contents: string; fileUrl: URL }): unknown;
  getRenderFunction?(): Promise<
    (entry: { body?: string }) => Promise<{
      html: string;
      metadata: { frontmatter: Record<string, unknown>; imagePaths: string[] };
    }>
  >;
}

// shortcut: Astro 7 supplies entryTypes to glob at runtime, switch when a public entry type API is available.
type GlobContext = LoaderContext & { entryTypes: Map<string, GlobEntryType> };

const extensionPattern = /\.[^.]+$/;

export function scrapLoader({
  baseDir = "./scraps",
  parsers: overrides = {},
}: { baseDir?: string; parsers?: Record<string, ScrapParser> } = {}): Loader {
  const parsers: Record<string, ScrapParser> = { sb: cosense, scb: cosense, ...overrides };
  const extensions = [...new Set(["md", ...Object.keys(parsers)])];
  if (extensions.some((extension) => !/^[a-z0-9]+$/.test(extension))) {
    throw new TypeError("Astroscrap parser extensions must be lowercase ASCII letters or digits.");
  }
  const loader = glob({
    pattern: extensions.map((extension) => `*.${extension}`),
    base: baseDir,
    generateId: ({ entry }) => entry.replace(extensionPattern, ""),
  });
  const renderVersion = Date.now().toString();

  return {
    name: "scrap-loader",
    load(context) {
      const globContext = context as GlobContext;
      if (Object.keys(parsers).length && !globContext.entryTypes) {
        throw new Error("Astroscrap requires Astro’s glob entry types to load Cosense notes.");
      }
      const entryTypes = new Map(globContext.entryTypes);
      const markdown = entryTypes.get(".md");
      const dir = resolve(fileURLToPath(context.config.root), baseDir);
      for (const [extension, parser] of Object.entries(parsers)) {
        entryTypes.set(`.${extension}`, {
          extensions: [`.${extension}`],
          getEntryInfo:
            extension === "md" && markdown
              ? markdown.getEntryInfo
              : ({ contents }) => ({ body: contents, data: {}, slug: undefined, rawData: "" }),
          async getRenderFunction() {
            return async ({ body }) => {
              const ids = new Map<string, string>();
              const slugsById = new Map<string, string>();
              const titles: [string, string][] = [];
              for (const entry of readdirSync(dir, { withFileTypes: true })) {
                if (
                  entry.isDirectory() ||
                  !extensions.includes(entry.name.split(".").at(-1) ?? "") ||
                  !extensionPattern.test(entry.name)
                ) {
                  continue;
                }
                const id = entry.name.replace(extensionPattern, "");
                ids.set(id.toLowerCase(), id);
                if (!entry.name.endsWith(".md")) continue;
                const { title, slug } = parseNoteFrontmatter(
                  readFileSync(resolve(dir, entry.name), "utf8"),
                );
                if (slug) {
                  const normalized = slug.trim().replace(/^\/+|\/+$/g, "");
                  if (normalized) slugsById.set(id, normalized);
                }
                if (title) titles.push([title.toLowerCase(), id]);
              }
              for (const [titleKey, id] of titles) {
                if (!ids.has(titleKey)) ids.set(titleKey, id);
              }
              const result = await parser(body ?? "", {
                noteLink(target) {
                  const found = ids.get(target.toLowerCase());
                  const id = found ?? target;
                  const slug = slugsById.get(id) ?? id;
                  return { id, href: noteUrl(slug, context.config.base), missing: !found };
                },
              });
              return {
                html: result.html,
                metadata: {
                  frontmatter: {
                    noteTargets: result.noteTargets ?? [],
                    notePreview: result.notePreview ?? {},
                  },
                  imagePaths: [],
                },
              };
            };
          },
        });
      }
      const options: GlobContext = {
        ...context,
        entryTypes,
        generateDigest: (data) => context.generateDigest({ data, renderVersion }),
      };
      return loader.load(options);
    },
  };
}

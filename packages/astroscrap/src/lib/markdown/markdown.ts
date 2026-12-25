import { fileURLToPath } from "node:url";
import type { AstroConfig } from "astro";
import { isUnifiedProcessor, unified } from "@astrojs/markdown-remark";
import remarkMath from "remark-math";
import remarkMermaid from "./mermaid.js";
import rehypeKatex from "rehype-katex";
import remarkCards from "./cards.js";
import remarkNoteLinks from "./links.js";

export function markdownConfig(
  config: AstroConfig,
  baseDir: string,
  noteSlug: (id: string) => string,
  noteUrl: (id: string) => string,
): Partial<AstroConfig["markdown"]> {
  const processor = config.markdown.processor;
  if (!isUnifiedProcessor(processor) && processor.name !== "satteri") {
    throw new Error("Astroscrap Markdown requires Astro’s default or unified Markdown processor.");
  }
  const options = isUnifiedProcessor(processor) ? processor.options : undefined;
  return {
    shikiConfig: {
      ...config.markdown.shikiConfig,
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
    },
    processor: unified({
      ...options,
      remarkPlugins: [
        ...(options?.remarkPlugins ?? []),
        [
          remarkNoteLinks,
          { root: fileURLToPath(config.root), baseDir, base: config.base, noteSlug, noteUrl },
        ],
        remarkCards,
        remarkMath,
        remarkMermaid,
      ],
      rehypePlugins: [...(options?.rehypePlugins ?? []), rehypeKatex],
    }),
  };
}

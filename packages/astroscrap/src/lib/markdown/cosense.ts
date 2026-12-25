import { youTubeVideoId, videoFile } from "./video";
import katex from "katex";
import { renderMermaid } from "./mermaid.js";
import { parse, type Document, type Inline } from "@astroscrap/cosense-parser";
import {
  bundledLanguages,
  bundledLanguagesAlias,
  createHighlighter,
  type BundledLanguage,
} from "shiki";
import type { ScrapParser, ScrapRenderContext, ScrapRenderResult } from "../../parser-types";

const imageUrl = /\.(?:png|jpe?g|gif|webp|svg|avif)(?:[?#]|$)|^https?:\/\/(?:i\.)?gyazo\.com\//i;
const safeUrl = /^(?:https?:\/\/|ftp:\/\/|mailto:)/i;
const escapes: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escape = (value: string) => value.replace(/[&<>"']/g, (character) => escapes[character]);
const themes = { light: "github-light", dark: "github-dark" } as const;
let highlighter: ReturnType<typeof createHighlighter> | undefined;
const languageLoads = new Map<string, Promise<void>>();

async function highlight(value: string, name: string): Promise<string> {
  const lang = name.split(".").at(-1)?.toLowerCase() ?? "";
  if (!Object.hasOwn(bundledLanguages, lang) && !Object.hasOwn(bundledLanguagesAlias, lang)) {
    return `<pre><code>${escape(value)}</code></pre>`;
  }
  const shiki = await (highlighter ??= createHighlighter({
    themes: Object.values(themes),
    langs: [],
  }));
  let load = languageLoads.get(lang);
  if (!load) {
    load = shiki.loadLanguage(lang as BundledLanguage).catch((error) => {
      languageLoads.delete(lang);
      throw error;
    });
    languageLoads.set(lang, load);
  }
  await load;
  return shiki.codeToHtml(value, { lang, themes, defaultColor: false });
}

export async function renderCosense(
  document: Document,
  context: ScrapRenderContext,
): Promise<ScrapRenderResult> {
  const targets = new Set<string>();
  const preview: NonNullable<ScrapRenderResult["notePreview"]> = {};
  const output: string[] = [];
  const lists: number[] = [];

  function noteLink(target: string, label: string) {
    const { id, href, missing } = context.noteLink(target);
    targets.add(id);
    return `<a href="${escape(href)}"${missing ? ' class="missing-link"' : ""}>${escape(label)}</a>`;
  }

  function inline(nodes: Inline[], prose?: string[]): string {
    return nodes
      .map((node) => {
        switch (node.type) {
          case "text":
            prose?.push(node.value);
            return escape(node.value);
          case "code":
            prose?.push(node.value);
            return `<code>${escape(node.value)}</code>`;
          case "math":
            return katex.renderToString(`\\displaystyle ${node.value}`, { throwOnError: false });
          case "hashtag":
            prose?.push(`#${node.value}`);
            return noteLink(node.value, `#${node.value}`);
          case "pageLink":
          case "icon": {
            const label = node.page || node.project || "";
            prose?.push(label);
            if (node.project === undefined) return noteLink(node.page, label);
            const href = [node.project, node.page]
              .filter(Boolean)
              .map(encodeURIComponent)
              .join("/");
            return `<a href="https://scrapbox.io/${href}">${escape(label)}</a>`;
          }
          case "url":
          case "media": {
            const label = node.label ?? node.url;
            if (!safeUrl.test(node.url)) return escape(label);
            if (/^https?:\/\//i.test(node.url)) {
              let id: string | undefined;
              try {
                id = youTubeVideoId(new URL(node.url));
              } catch {}
              if (id) {
                if (!preview.image && !preview.video)
                  preview.video = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
                return `<iframe class="cosense-video" src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube video" loading="lazy" allowfullscreen></iframe>`;
              }
              if (videoFile(node.url)) {
                if (!preview.image && !preview.video) preview.video = node.url;
                return `<video class="note-video" src="${escape(node.url)}" controls preload="metadata"></video>`;
              }
            }
            if (node.type !== "media" || !imageUrl.test(node.url)) {
              prose?.push(label);
              return `<a href="${escape(node.url)}">${escape(label)}</a>`;
            }
            const src = /^https?:\/\/gyazo\.com\/[0-9a-f]{32}$/i.test(node.url)
              ? node.url.replace(/\/\/gyazo\.com\//i, "//i.gyazo.com/") + ".png"
              : node.url;
            const alt = node.label ?? "";
            if (!preview.image && !preview.video) preview.image = { src, alt };
            const image = `<img src="${escape(src)}" alt="${escape(alt)}" class="${node.fullWidth ? "cosense-image-full" : "cosense-image"}">`;
            return node.href && safeUrl.test(node.href)
              ? `<a href="${escape(node.href)}">${image}</a>`
              : image;
          }
          case "decoration": {
            let value = inline(node.children, prose);
            for (const [mark, tag] of [
              ["*", "strong"],
              ["/", "em"],
              ["-", "del"],
            ]) {
              if (node.marks.includes(mark)) value = `<${tag}>${value}</${tag}>`;
            }
            return `<span class="${escape([...node.marks].map((mark) => `deco-${mark}`).join(" "))}">${value}</span>`;
          }
        }
      })
      .join("");
  }

  for (const [index, block] of document.children.entries()) {
    const blank = block.type === "line" && block.children.length === 0;
    const depth = blank ? 0 : block.indent.length;
    while (lists.length && lists[lists.length - 1] > depth) {
      lists.pop();
      output.push("</li></ul>");
    }
    if (blank) {
      if (index < document.children.length - 1) output.push('<p class="cosense-text"><br></p>');
      continue;
    }
    if (depth) {
      if (lists[lists.length - 1] === depth) output.push("</li><li>");
      else {
        lists.push(depth);
        output.push('<ul class="cosense-list"><li>');
      }
    }
    switch (block.type) {
      case "line": {
        const prose: string[] | undefined = preview.excerpt ? undefined : [];
        output.push(`<p class="cosense-text">${inline(block.children, prose)}</p>`);
        const excerpt = prose?.join("").replace(/\s+/g, " ").trim();
        if (excerpt) preview.excerpt = excerpt;
        break;
      }
      case "quote":
        output.push(
          `<blockquote><p class="cosense-text">${inline(block.children)}</p></blockquote>`,
        );
        break;
      case "command":
        output.push(
          `<p class="cosense-text"><code>${block.prompt} ${escape(block.value)}</code></p>`,
        );
        break;
      case "codeBlock": {
        const svg = /(?:^|\.)mermaid$/i.test(block.name)
          ? renderMermaid(block.lines.join("\n"), `mermaid-${index}`)
          : undefined;
        if (svg) {
          output.push(`<div class="mermaid">${svg}</div>`);
          break;
        }
        output.push(
          `<figure class="cosense-block cosense-code"><figcaption><span class="cosense-block-name">${escape(block.name)}<button type="button" class="cosense-copy" aria-label="Copy ${escape(block.name)}" title="Copy code"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path></svg><svg class="cosense-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg></button></span><span class="sr-only cosense-copy-status" role="status"></span></figcaption>${await highlight(block.lines.join("\n"), block.name)}</figure>`,
        );
        break;
      }
      case "table":
        output.push(
          `<figure class="cosense-block cosense-table"><figcaption><button type="button" class="cosense-block-name cosense-download" data-name="${escape(block.name)}" aria-label="Download ${escape(block.name)} as CSV" title="Download CSV">${escape(block.name)}</button></figcaption><table><tbody>${block.rows.map((row) => `<tr>${row.map((cell) => `<td class="cosense-text">${inline(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></figure>`,
        );
        break;
    }
  }
  while (lists.pop() !== undefined) output.push("</li></ul>");
  return { html: output.join(""), noteTargets: [...targets], notePreview: preview };
}

export const cosense: ScrapParser = (source, context) => renderCosense(parse(source), context);

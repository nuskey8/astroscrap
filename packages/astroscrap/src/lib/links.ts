import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import type { RemarkPlugin } from "@astrojs/markdown-remark";
import type { Definition, Html, Link, LinkReference, Paragraph, Root, Text } from "mdast";
import { CircleAlert, Info, Lightbulb, ShieldAlert, TriangleAlert, type IconNode } from "lucide";
import { EXIT, SKIP, visit } from "unist-util-visit";
import { parseNoteFrontmatter } from "./frontmatter";
import { youTubeVideoId, videoFile } from "./video";
import { normalizeBase } from "./paths";

export interface NotePreview {
  excerpt?: string;
  video?: string;
  image?: { src: string; alt: string };
}

const alertIcons = {
  note: Info,
  tip: Lightbulb,
  important: CircleAlert,
  warning: TriangleAlert,
  caution: ShieldAlert,
};

type AlertKind = keyof typeof alertIcons;

const ALERT_PATTERN = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\n|$)/;
const RAW_HTML_TAG =
  /<(\/?(?:title|textarea|style|xmp|iframe|noembed|noframes|script|plaintext))(?=[\s/>]|$)/gi;
const LINK_PATH = /^\/([^/?#]+)(\/?(?:[?#].*)?)$/;
const NOTE_TARGET = /^\/([^/?#]+)\/?(?:[?#].*)?$/;

function prefixBaseUrls(tree: Root, base: string) {
  if (base === "/") return;

  visit(tree, (node) => {
    if (node.type !== "link" && node.type !== "image" && node.type !== "definition") return;
    const { url } = node;
    if (!url.startsWith("/") || url.startsWith("//") || url.startsWith(base)) return;
    node.url = `${base.slice(0, -1)}${url}`;
  });
}

function renderAlertIcon(icon: IconNode): string {
  return icon
    .map(
      ([tag, attributes]) =>
        `<${tag} ${Object.entries(attributes)
          .map(([key, value]) => `${key}="${value}"`)
          .join(" ")}></${tag}>`,
    )
    .join("");
}

function transformAlerts(tree: Root) {
  visit(tree, "blockquote", (node, _index, parent) => {
    if (parent?.type !== "root") return;

    const first = node.children[0];
    if (first?.type !== "paragraph" || first.children[0]?.type !== "text") return;

    const text = first.children[0];
    const match = ALERT_PATTERN.exec(text.value);
    if (!match) return;

    const kind = match[1].toLowerCase() as AlertKind;
    text.value = text.value.slice(match[0].length);
    if (!text.value) first.children.shift();
    if (!first.children.length) node.children.shift();

    node.data = {
      ...node.data,
      hProperties: { className: ["markdown-alert", `markdown-alert-${kind}`] },
    };
    const title: Paragraph = {
      type: "paragraph",
      data: { hProperties: { className: ["markdown-alert-title"] } },
      children: [
        {
          type: "html",
          value: `<svg aria-hidden="true" class="markdown-alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${renderAlertIcon(alertIcons[kind])}</svg>`,
        },
        { type: "text", value: match[1][0] + match[1].slice(1).toLowerCase() },
      ],
    };
    node.children.unshift(title);
  });
}

function escapeRawHtml(tree: Root) {
  visit(tree, "html", (node: Html) => {
    node.value = node.value.replace(RAW_HTML_TAG, "&lt;$1");
  });
}

function transformWikiLinks(tree: Root) {
  const pattern = /\[\[([^[\]|]+)(?:\|([^[\]]+))?\]\]/g;

  visit(tree, (node, index, parent) => {
    if (node.type === "link" || node.type === "linkReference") return SKIP;
    if (node.type !== "text" || index === undefined || !parent) return;

    const parts: (Link | Text)[] = [];
    let cursor = 0;

    for (const match of node.value.matchAll(pattern)) {
      const id = match[1].trim();
      if (!id) continue;

      const start = match.index ?? 0;
      if (cursor < start) {
        parts.push({ type: "text", value: node.value.slice(cursor, start) });
      }
      parts.push({
        type: "link",
        url: `/${encodeURIComponent(id)}/`,
        children: [{ type: "text", value: match[2]?.trim() || id }],
      });
      cursor = start + match[0].length;
    }

    if (!parts.length) return;
    if (cursor < node.value.length) {
      parts.push({ type: "text", value: node.value.slice(cursor) });
    }
    parent.children.splice(index, 1, ...parts);
    return [SKIP, index + parts.length];
  });
}

function markMissingLink(node: Link | LinkReference) {
  const data = node.data as typeof node.data & { hProperties?: Record<string, unknown> };
  node.data = { ...data, hProperties: { ...data?.hProperties, className: ["missing-link"] } };
}

function canonicalizeNoteLinks(
  tree: Root,
  noteIds: ReadonlyMap<string, string>,
  slugsById: ReadonlyMap<string, string>,
  noteSlug: (id: string) => string,
  noteUrl: (id: string) => string,
): Set<string> {
  const targets = new Set<string>();
  const missingIds = new Map<string, string>();
  const idsBySlug = new Map(
    [...new Set(noteIds.values())].map((id) => [
      noteSlug(slugsById.get(id) ?? id).toLowerCase(),
      id,
    ]),
  );
  const canonicalUrl = (url: string) =>
    url.replace(LINK_PATH, (original: string, encoded: string, suffix: string) => {
      try {
        const id = decodeURIComponent(encoded);
        const key = id.toLowerCase();
        if (key === "404") return original;
        const resolved = noteIds.get(key) ?? idsBySlug.get(key);
        if (!resolved && !missingIds.has(key)) missingIds.set(key, id);
        const target = resolved ?? missingIds.get(key)!;
        const targetSlug = slugsById.get(target) ?? target;
        idsBySlug.set(noteSlug(targetSlug).toLowerCase(), target);
        return noteUrl(targetSlug).replace(/\/$/, "") + suffix;
      } catch {
        return original;
      }
    });

  const definitions = new Map<string, string>();
  visit(tree, "definition", (node: Definition) => {
    node.url = canonicalUrl(node.url);
    definitions.set(node.identifier.toLowerCase(), node.url);
  });
  visit(tree, (node) => {
    if (node.type !== "link" && node.type !== "linkReference") return;
    if (node.type === "link") node.url = canonicalUrl(node.url);

    const url = node.type === "link" ? node.url : definitions.get(node.identifier.toLowerCase());
    if (!url) return;

    const match = NOTE_TARGET.exec(url);
    if (!match) return;

    try {
      const decoded = decodeURIComponent(match[1]);
      const id = idsBySlug.get(decoded.toLowerCase()) ?? decoded;
      if (id.toLowerCase() === "404") return;
      targets.add(id);
      if (!noteIds.has(id.toLowerCase())) markMissingLink(node);
    } catch {
      // An invalid percent escape cannot identify a note.
    }
  });

  return targets;
}

function extractNotePreview(tree: Root): NotePreview {
  const preview: NotePreview = {};

  const imageDefinitions = new Map<string, string>();
  visit(tree, "definition", ({ identifier, url }) => {
    if (!imageDefinitions.has(identifier)) imageDefinitions.set(identifier, url);
  });
  visit(tree, (node) => {
    if (node.type === "link") {
      try {
        const url = new URL(node.url);
        if (!/^https?:$/.test(url.protocol)) return;
        const id = youTubeVideoId(url);
        if (id) preview.video = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        else if (videoFile(url.href)) preview.video = url.href;
        if (preview.video) return EXIT;
      } catch {}
    }
    if (node.type !== "image" && node.type !== "imageReference") return;
    const src = node.type === "image" ? node.url : imageDefinitions.get(node.identifier);
    if (!src || (/^[a-z][a-z0-9+.-]*:/i.test(src) && !/^https?:\/\//i.test(src))) return;
    preview.image = { src, alt: node.alt ?? "" };
    return EXIT;
  });

  visit(tree, "paragraph", (node) => {
    const text: string[] = [];
    visit(node, (child) => {
      if (child.type === "text" || child.type === "inlineCode") text.push(child.value);
    });
    const excerpt = text.join("").replace(/\s+/g, " ").trim();
    if (!excerpt) return;
    preview.excerpt = excerpt;
    return EXIT;
  });

  return preview;
}

function readNoteMeta(
  root?: string,
  baseDir = "./scraps",
): {
  noteIds: Map<string, string>;
  slugsById: Map<string, string>;
} {
  const scraps = resolve(root ?? process.cwd(), baseDir);
  const noteIds = new Map<string, string>();
  const slugsById = new Map<string, string>();
  const titles: [string, string][] = [];

  for (const name of readdirSync(scraps)) {
    if (!/\.(md|sb|scb)$/.test(name)) continue;
    const id = name.replace(/\.(md|sb|scb)$/, "");
    noteIds.set(id.toLowerCase(), id);
    if (!name.endsWith(".md")) continue;

    const { title, slug } = parseNoteFrontmatter(readFileSync(resolve(scraps, name), "utf8"));
    if (slug) {
      const normalized = slug.trim().replace(/^\/+|\/+$/g, "");
      if (normalized) slugsById.set(id, normalized);
    }
    if (title) titles.push([title.toLowerCase(), id]);
  }

  for (const [titleKey, id] of titles) {
    if (!noteIds.has(titleKey)) noteIds.set(titleKey, id);
  }

  return { noteIds, slugsById };
}

export interface RemarkNoteLinksOptions {
  root?: string;
  baseDir?: string;
  base?: string;
  noteSlug?: (id: string) => string;
  noteUrl?: (id: string) => string;
}

const remarkNoteLinks: RemarkPlugin<[RemarkNoteLinksOptions?]> = (options = {}) => {
  return (tree, file) => {
    const { noteIds, slugsById } = readNoteMeta(options.root, options.baseDir);
    const base = normalizeBase(options.base ?? "/");

    transformAlerts(tree);
    escapeRawHtml(tree);
    transformWikiLinks(tree);
    const targets = canonicalizeNoteLinks(
      tree,
      noteIds,
      slugsById,
      options.noteSlug ?? ((id) => id),
      options.noteUrl ?? ((id) => `/${encodeURIComponent(id)}/`),
    );
    prefixBaseUrls(tree, base);
    const preview = extractNotePreview(tree);

    const astro = (file.data.astro ??= {});
    const frontmatter = (astro.frontmatter ??= {});
    frontmatter.noteTargets = [...targets];
    frontmatter.notePreview = preview;
  };
};

export default remarkNoteLinks;

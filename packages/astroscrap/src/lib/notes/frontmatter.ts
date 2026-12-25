import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const FIELD_PATTERN = /^(title|slug)\s*:\s*(.*)$/;
const EXTENSION_PATTERN = /\.[^.]+$/;

export interface NoteMetaMap {
  noteIds: Map<string, string>;
  slugsById: Map<string, string>;
}

function parseYamlScalar(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return (
      trimmed
        .slice(1, -1)
        .replace(/\\(["\\])/g, "$1")
        .trim() || undefined
    );
  }

  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/''/g, "'").trim() || undefined;
  }

  const unquoted = trimmed.replace(/\s+#.*$/, "").trim();
  return unquoted || undefined;
}

export function parseNoteFrontmatter(source: string): { title?: string; slug?: string } {
  const match = FRONTMATTER_PATTERN.exec(source);
  if (!match) return {};

  const result: { title?: string; slug?: string } = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = FIELD_PATTERN.exec(line);
    if (!field) continue;
    const value = parseYamlScalar(field[2]);
    if (value !== undefined) {
      result[field[1] as "title" | "slug"] = value;
    }
  }
  return result;
}

export function readNoteMetaMap(
  dir: string,
  extensions: readonly string[] = ["md", "sb", "scb"],
): NoteMetaMap {
  const allowed = new Set(extensions);
  const noteIds = new Map<string, string>();
  const slugsById = new Map<string, string>();
  const titles: [string, string][] = [];

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() || !EXTENSION_PATTERN.test(entry.name)) continue;
    const ext = entry.name.split(".").at(-1) ?? "";
    if (!allowed.has(ext)) continue;

    const id = entry.name.replace(EXTENSION_PATTERN, "");
    noteIds.set(id.toLowerCase(), id);
    if (ext !== "md") continue;

    const { title, slug } = parseNoteFrontmatter(readFileSync(resolve(dir, entry.name), "utf8"));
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

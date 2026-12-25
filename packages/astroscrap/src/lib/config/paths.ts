import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { NoteMeta } from "../notes/visibility";

interface NoteEntryLike {
  id: string;
  data?: NoteMeta;
}

// Astro's [id] route requires the slug to fit in one path segment.
export const noteSlug = (id: string) => id.replace(/ /g, "_").replace(/\//g, "-");

/** Normalizes an Astro `base` value to either `/` or `/path/`. */
export function normalizeBase(base: string): string {
  const path = base.replace(/^\/+|\/+$/g, "");
  return path ? `/${path}/` : "/";
}

export const noteUrl = (id: string, base = "/") =>
  `${normalizeBase(base)}${encodeURIComponent(noteSlug(id)).replace(/%(?:24|26|2B|2C|3A|3B|3D|40)/gi, decodeURIComponent)}/`;

export function noteTitle(note: NoteEntryLike): string {
  return note.data?.title?.trim() || note.id;
}

export function normalizeCustomSlug(slug: string): string {
  return slug.trim().replace(/^\/+|\/+$/g, "");
}

export function notePageSlug(note: NoteEntryLike): string {
  const custom = note.data?.slug ? normalizeCustomSlug(note.data.slug) : undefined;
  return noteSlug(custom || note.id);
}

export function notePageUrl(note: NoteEntryLike, base = "/"): string {
  const custom = note.data?.slug ? normalizeCustomSlug(note.data.slug) : undefined;
  return noteUrl(custom || note.id, base);
}

export function resolveProjectPath(path: string | URL, root: URL): string {
  if (path instanceof URL) return fileURLToPath(path);
  return path.startsWith(".") || isAbsolute(path) ? resolve(fileURLToPath(root), path) : path;
}

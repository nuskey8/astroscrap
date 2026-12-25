import { getCollection } from "astro:content";
import { normalizeCustomSlug, noteTitle } from "../config/paths";
import { isNoteVisibility } from "./visibility";

export async function getNotes() {
  const notes = await getCollection("notes");
  for (const note of notes) {
    const { visibility, title, slug } = note.data;
    if (visibility !== undefined && !isNoteVisibility(visibility)) {
      throw new Error(`Invalid visibility for ${note.id}. Use public, unlisted, or private.`);
    }
    if (title !== undefined && (typeof title !== "string" || !title.trim())) {
      throw new Error(`Invalid title for ${note.id}. Use a non-empty string.`);
    }
    if (slug !== undefined && (typeof slug !== "string" || !normalizeCustomSlug(slug))) {
      throw new Error(`Invalid slug for ${note.id}. Use a non-empty string.`);
    }
  }
  return notes.sort((a, b) => noteTitle(a).localeCompare(noteTitle(b), "ja"));
}

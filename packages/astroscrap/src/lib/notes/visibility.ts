export const NOTE_VISIBILITIES = ["public", "unlisted", "private"] as const;

export type NoteVisibility = (typeof NOTE_VISIBILITIES)[number];

const visibilitySet: ReadonlySet<string> = new Set(NOTE_VISIBILITIES);

export interface NoteMeta {
  visibility?: string;
  pinned?: boolean;
  title?: string;
  slug?: string;
}

interface NoteLike {
  data: NoteMeta;
}

export function isNoteVisibility(value: unknown): value is NoteVisibility {
  return typeof value === "string" && visibilitySet.has(value);
}

/** Notes that may appear in the index and search results. */
export function isPublicNote(note: NoteLike): boolean {
  return note.data.visibility === undefined || note.data.visibility === "public";
}

/** Notes that are published as pages outside the development server. */
export function isPublishedNote(note: NoteLike): boolean {
  return isPublicNote(note) || note.data.visibility === "unlisted";
}

/** Notes offered as search suggestions. Unlisted notes stay hidden in development too. */
export function isSearchableNote(note: NoteLike, development: boolean): boolean {
  return isPublicNote(note) || (development && note.data.visibility === "private");
}

export function isPinnedNote(note: NoteLike): boolean {
  return note.data.pinned === true && isPublicNote(note);
}

export type NoteCardStatus = "private" | "unlisted" | "pinned";

export function getNoteCardStatus(
  note: NoteLike,
  development: boolean,
): NoteCardStatus | undefined {
  if (development && note.data.visibility === "private") return "private";
  if (development && note.data.visibility === "unlisted") return "unlisted";
  if (isPinnedNote(note)) return "pinned";
  return undefined;
}

export const NOTE_SORTS = ["title", "updated", "created", "linked"] as const;

export type NoteSort = (typeof NOTE_SORTS)[number];

export interface SortableNote {
  title: string;
  updated: number;
  created: number;
  linked: number;
  pinned?: boolean;
}

export function isNoteSort(value: unknown): value is NoteSort {
  return typeof value === "string" && (NOTE_SORTS as readonly string[]).includes(value);
}

export function parseDateValue(value: unknown): number | undefined {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : undefined;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string" && value.trim()) {
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : undefined;
  }
  return undefined;
}

export function compareNotes(a: SortableNote, b: SortableNote, sort: NoteSort): number {
  const pinnedDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
  if (pinnedDiff !== 0) return pinnedDiff;

  let diff = 0;
  switch (sort) {
    case "updated":
      diff = b.updated - a.updated;
      break;
    case "created":
      diff = b.created - a.created;
      break;
    case "linked":
      diff = b.linked - a.linked;
      break;
    case "title":
      break;
  }

  return diff !== 0 ? diff : a.title.localeCompare(b.title, "ja");
}

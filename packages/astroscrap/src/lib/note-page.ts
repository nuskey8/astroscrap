import { notePageUrl, noteTitle, noteUrl } from "./paths";
import type { RelatedNoteGraph } from "./related";
import type { NoteMeta } from "./visibility";

export interface IndirectNoteGroup<Note> {
  title: string;
  href: string;
  missing: boolean;
  notes: Note[];
}

export interface RelatedNoteProps<Note> {
  directNotes: Note[];
  missingNotes: string[];
  indirectGroups: IndirectNoteGroup<Note>[];
}

export function buildRelatedNoteProps<Note extends { id: string; data?: NoteMeta }>(
  graph: RelatedNoteGraph,
  notesById: ReadonlyMap<string, Note>,
  id: string,
  base = "/",
): RelatedNoteProps<Note> {
  const { oneHop, twoHop } = graph.get(id) ?? { oneHop: [], twoHop: new Map<string, string[]>() };

  return {
    directNotes: oneHop.flatMap((target) => notesById.get(target) ?? []),
    missingNotes: oneHop.filter((target) => !notesById.has(target)),
    indirectGroups: Array.from(twoHop, ([via, ids]) => {
      const key = via.slice(via.indexOf(":") + 1);
      const entry = notesById.get(key);
      return {
        title: entry ? noteTitle(entry) : key,
        href: entry ? notePageUrl(entry, base) : noteUrl(key, base),
        missing: !entry,
        notes: ids.flatMap((target) => notesById.get(target) ?? []),
      };
    }),
  };
}

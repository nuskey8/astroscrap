import { render } from "astro:content";
import { normalizeBase } from "../lib/config";
import { buildRelatedNotes, getFileTimestamps, isPublicNote, parseDateValue } from "../lib/notes";
import { getNoteCardData } from "../lib/notes/card";
import { getIndexNotes } from "../lib/notes/index-notes";

export async function GET({ url }: { url: URL }) {
  const base = normalizeBase(import.meta.env.BASE_URL);
  const notes = await getIndexNotes();
  const hiddenIds = new Set(notes.filter((note) => !isPublicNote(note)).map((note) => note.id));

  const renderedEntries = await Promise.all(
    notes.map(async (note) => {
      const rendered = await render(note);
      const targets = ((rendered.remarkPluginFrontmatter.noteTargets ?? []) as string[]).filter(
        (id) => !hiddenIds.has(id),
      );
      return { note, targets };
    }),
  );

  const graph = buildRelatedNotes(
    renderedEntries
      .filter(({ note }) => !hiddenIds.has(note.id))
      .map(({ note, targets }) => ({ id: note.id, targets })),
  );

  const items = await Promise.all(
    renderedEntries.map(async ({ note }) => {
      const card = await getNoteCardData(note, url, base);
      const data = note.data as { updated?: unknown; created?: unknown };
      const fsTimes = note.filePath ? getFileTimestamps(note.filePath) : { created: 0, updated: 0 };
      return {
        ...card,
        updated: parseDateValue(data.updated) ?? fsTimes.updated,
        created: parseDateValue(data.created) ?? fsTimes.created,
        linked: graph.get(note.id)?.oneHop.length ?? 0,
      };
    }),
  );

  return Response.json(items);
}

import { notePageUrl, noteTitle } from "../lib/config";
import { isSearchableNote } from "../lib/notes";
import { getNotes } from "../lib/notes/notes";

export async function GET() {
  const notes = (await getNotes()).filter((note) => isSearchableNote(note, import.meta.env.DEV));
  return Response.json(
    notes.map((note) => {
      const title = noteTitle(note);
      return {
        id: title,
        href: notePageUrl(note, import.meta.env.BASE_URL),
        search: `${title} ${title !== note.id ? `${note.id} ` : ""}${note.body ?? ""}`,
      };
    }),
  );
}

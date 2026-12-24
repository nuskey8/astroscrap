import { getNotes } from "../lib/notes";
import { notePageUrl, noteTitle } from "../lib/paths";
import { isSearchableNote } from "../lib/visibility";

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

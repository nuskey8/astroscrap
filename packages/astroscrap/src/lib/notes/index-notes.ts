import { getNotes } from "./notes";
import { isPinnedNote, isPublicNote } from "./visibility";

export const PAGE_SIZE = 60;

export async function getIndexNotes() {
  return (await getNotes())
    .filter((note) => import.meta.env.DEV || isPublicNote(note))
    .sort((a, b) => Number(isPinnedNote(b)) - Number(isPinnedNote(a)));
}

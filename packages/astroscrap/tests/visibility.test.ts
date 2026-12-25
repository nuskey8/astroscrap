import { expect, test } from "vite-plus/test";
import {
  isNoteVisibility,
  isPinnedNote,
  isPublicNote,
  isPublishedNote,
  isSearchableNote,
} from "../src/lib/notes";

const note = (visibility?: string, pinned?: boolean) => ({ data: { visibility, pinned } });

test("visibility helpers expose the index, build, and search rules", () => {
  expect(isNoteVisibility("public")).toBe(true);
  expect(isNoteVisibility("draft")).toBe(false);

  expect(isPublicNote(note())).toBe(true);
  expect(isPublicNote(note("public"))).toBe(true);
  expect(isPublicNote(note("unlisted"))).toBe(false);
  expect(isPublicNote(note("private"))).toBe(false);

  expect(isPublishedNote(note("unlisted"))).toBe(true);
  expect(isPublishedNote(note("private"))).toBe(false);

  expect(isSearchableNote(note("unlisted"), true)).toBe(false);
  expect(isSearchableNote(note("private"), true)).toBe(true);
  expect(isSearchableNote(note("private"), false)).toBe(false);
});

test("only public notes can be pinned", () => {
  expect(isPinnedNote(note(undefined, true))).toBe(true);
  expect(isPinnedNote(note("public", true))).toBe(true);
  expect(isPinnedNote(note("unlisted", true))).toBe(false);
  expect(isPinnedNote(note("public", false))).toBe(false);
});

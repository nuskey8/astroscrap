import { expect, test } from "vite-plus/test";
import { compareNotes, isNoteSort, parseDateValue } from "../src/lib/note-sort";

test("isNoteSort accepts only supported sort keys", () => {
  expect(isNoteSort("title")).toBe(true);
  expect(isNoteSort("updated")).toBe(true);
  expect(isNoteSort("created")).toBe(true);
  expect(isNoteSort("linked")).toBe(true);
  expect(isNoteSort("random")).toBe(false);
  expect(isNoteSort(null)).toBe(false);
});

test("parseDateValue handles Date, number, and ISO strings", () => {
  expect(parseDateValue(new Date("2026-01-02T00:00:00Z"))).toBe(Date.parse("2026-01-02T00:00:00Z"));
  expect(parseDateValue(12345)).toBe(12345);
  expect(parseDateValue("2026-01-02")).toBe(Date.parse("2026-01-02"));
  expect(parseDateValue("not-a-date")).toBeUndefined();
  expect(parseDateValue(undefined)).toBeUndefined();
});

test("compareNotes keeps pinned notes first and sorts by selected key", () => {
  const notes = [
    { title: "B", updated: 300, created: 100, linked: 1 },
    { title: "A", updated: 100, created: 300, linked: 5 },
    { title: "Pinned", updated: 50, created: 50, linked: 0, pinned: true },
    { title: "C", updated: 200, created: 200, linked: 5 },
  ];

  expect([...notes].sort((a, b) => compareNotes(a, b, "title")).map((n) => n.title)).toEqual([
    "Pinned",
    "A",
    "B",
    "C",
  ]);
  expect([...notes].sort((a, b) => compareNotes(a, b, "updated")).map((n) => n.title)).toEqual([
    "Pinned",
    "B",
    "C",
    "A",
  ]);
  expect([...notes].sort((a, b) => compareNotes(a, b, "created")).map((n) => n.title)).toEqual([
    "Pinned",
    "A",
    "C",
    "B",
  ]);
  expect([...notes].sort((a, b) => compareNotes(a, b, "linked")).map((n) => n.title)).toEqual([
    "Pinned",
    "A",
    "C",
    "B",
  ]);
});

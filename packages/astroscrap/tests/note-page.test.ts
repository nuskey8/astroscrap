import { expect, test, vi } from "vite-plus/test";
import { assertUniqueNoteSlugs, buildRelatedNoteProps, buildRelatedNotes } from "../src/lib/notes";

test("related page props resolve note entries and group indirect links by hub", () => {
  const graph = buildRelatedNotes([
    { id: "a", targets: ["b", "missing"] },
    { id: "b", targets: ["a", "c"] },
    { id: "c", targets: [] },
    { id: "incoming", targets: ["a"] },
  ]);
  const notesById = new Map(["a", "b", "c", "incoming"].map((id) => [id, { id }]));

  expect(buildRelatedNoteProps(graph, notesById, "a")).toEqual({
    directNotes: [{ id: "b" }, { id: "incoming" }],
    missingNotes: [],
    indirectGroups: [{ title: "b", href: "/b/", missing: false, notes: [{ id: "c" }] }],
  });

  const sparse = new Map([
    ["a", { id: "a" }],
    ["b", { id: "b" }],
  ]);
  expect(buildRelatedNoteProps(graph, sparse, "a")).toEqual({
    directNotes: [{ id: "b" }],
    missingNotes: ["incoming"],
    indirectGroups: [{ title: "b", href: "/b/", missing: false, notes: [] }],
  });

  expect(buildRelatedNoteProps(graph, notesById, "a", "/astroscrap").indirectGroups[0].href).toBe(
    "/astroscrap/b/",
  );
});

test("related page props use frontmatter title and slug for indirect hubs", () => {
  const graph = buildRelatedNotes([
    { id: "a", targets: ["b"] },
    { id: "b", targets: ["c"] },
    { id: "c", targets: [] },
  ]);
  const notesById = new Map([
    ["a", { id: "a", data: {} }],
    ["b", { id: "b", data: { title: "C#", slug: "c-sharp" } }],
    ["c", { id: "c", data: {} }],
  ]);

  expect(buildRelatedNoteProps(graph, notesById, "a")).toEqual({
    directNotes: [{ id: "b", data: { title: "C#", slug: "c-sharp" } }],
    missingNotes: [],
    indirectGroups: [
      {
        title: "C#",
        href: "/c-sharp/",
        missing: false,
        notes: [{ id: "c", data: {} }],
      },
    ],
  });
});

test("warns only for reserved characters in the effective page slug", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    assertUniqueNoteSlugs(
      [
        { id: "C#" },
        { id: "FAQ", data: { slug: "why?" } },
        { id: "F#", data: { slug: "f-sharp" } },
      ],
      ["Missing#", "CI/CD"],
    );
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("C#"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("why?"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Missing#"));
  } finally {
    warn.mockRestore();
  }
});

test("assertUniqueNoteSlugs rejects colliding custom and missing note slugs", () => {
  expect(() =>
    assertUniqueNoteSlugs(
      [
        { id: "Alpha", data: { slug: "shared" } },
        { id: "Beta", data: { slug: "Shared" } },
      ],
      [],
    ),
  ).toThrow("have the same URL.");

  expect(() =>
    assertUniqueNoteSlugs([{ id: "Alpha", data: { slug: "CI-CD" } }], ["CI/CD"]),
  ).toThrow("have the same URL.");

  expect(() =>
    assertUniqueNoteSlugs([{ id: "Alpha", data: { slug: "alpha-page" } }], ["Beta"]),
  ).not.toThrow();
});

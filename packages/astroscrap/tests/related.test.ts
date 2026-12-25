import { expect, test } from "vite-plus/test";
import { buildRelatedNotes } from "../src/lib/notes";

test("related notes include incoming links and missing hubs up to two hops", () => {
  const related = buildRelatedNotes([
    { id: "a", targets: ["a", "b", "unwritten"] },
    { id: "b", targets: ["c"] },
    { id: "c", targets: ["far"] },
    { id: "incoming", targets: ["a", "c"] },
    { id: "unwritten-peer", targets: ["unwritten"] },
    { id: "far", targets: [] },
    { id: "isolated", targets: [] },
  ]);

  expect(related.get("a")).toEqual({
    oneHop: ["b", "incoming"],
    twoHop: new Map([
      ["note:b", ["c"]],
      ["note:unwritten", ["unwritten-peer"]],
    ]),
  });
  expect(related.get("isolated")).toEqual({ oneHop: [], twoHop: new Map() });
});

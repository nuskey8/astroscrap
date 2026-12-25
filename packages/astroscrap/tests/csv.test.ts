import { expect, test } from "vite-plus/test";
import { toCsv } from "../src/lib/markdown";

test("quotes commas, quotes, and line breaks in CSV cells", () => {
  expect(
    toCsv([
      ["a,b", 'say "hi"'],
      ["one\ntwo", ""],
    ]),
  ).toBe('"a,b","say ""hi"""\r\n"one\ntwo",""');
});

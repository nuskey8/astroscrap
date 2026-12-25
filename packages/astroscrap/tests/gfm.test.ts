import { createNotesDirectory } from "./notes-directory";
import { unified } from "@astrojs/markdown-remark";
import { expect, test } from "vite-plus/test";
import { remarkNoteLinks } from "../src/lib/markdown";

const root = createNotesDirectory();

test("renders GitHub Flavored Markdown together with wiki links", async () => {
  const renderer = await unified({ remarkPlugins: [[remarkNoteLinks, { root }]] }).createRenderer(
    {},
  );
  const { code } = await renderer.render(
    [
      "| Left | Right |",
      "| :--- | ---: |",
      "| one | two |",
      "",
      "- [x] Done",
      "- [ ] Todo",
      "",
      "~~deleted~~ https://example.com [[start|Home]]",
      "",
      "Footnote[^1]",
      "",
      "> [!WARNING]",
      "> Be careful.",
      "",
      "<script>alert(1)</script>",
      "",
      "[^1]: Footnote body",
    ].join("\n"),
  );

  expect(code).toContain("<table>");
  expect(code).toContain('align="right"');
  expect(code).toContain('type="checkbox"');
  expect(code).toContain("checked");
  expect(code).toContain("<del>deleted</del>");
  expect(code).toContain('href="https://example.com"');
  expect(code).toContain('href="/start/"');
  expect(code).toContain("data-footnotes");
  expect(code).not.toContain("<script>");
  expect(code).toContain("markdown-alert-warning");
  expect(code).toContain('class="markdown-alert-icon"');
  expect(code).toContain("Be careful.");
});

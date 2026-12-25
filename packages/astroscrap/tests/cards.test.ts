import { createNotesDirectory } from "./notes-directory";
import { unified } from "@astrojs/markdown-remark";
import { siGithub } from "simple-icons";
import { expect, test } from "vite-plus/test";
import { remarkCards, remarkNoteLinks } from "../src/lib/markdown";

const root = createNotesDirectory();

test("standalone links become cards while inline and internal links stay links", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root }], remarkCards],
  }).createRenderer({});
  const { code } = await renderer.render(
    [
      "https://example.com/",
      "",
      "[サイト](https://example.com/)",
      "",
      "[https://github.com/withastro/astro](https://github.com/withastro/astro)",
      "",
      "https://github.com/withastro/astro",
      "",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "",
      "https://x.com/example/status/123",
      "",
      "文章中の [リンク](https://example.com/) と [[start]]",
    ].join("\n"),
  );
  expect(code).toContain('class="link-card" href="https://example.com/"');
  expect(code).toContain('data-repository="withastro/astro"');
  expect(code).toContain('<a href="https://example.com/">サイト</a>');
  expect(code).toContain(
    '<a href="https://github.com/withastro/astro">https://github.com/withastro/astro</a>',
  );
  expect(code).toContain('src="https://example.com/favicon.ico"');
  expect(code).toContain(`<path d="${siGithub.path}"></path>`);
  expect(code).toContain('class="twitter-tweet"');
  expect(code).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
  expect(code).toContain('href="https://x.com/example/status/123"');
  expect(code).toContain('<a href="https://example.com/">リンク</a>');
  expect(code).toContain('<a href="/start/">start</a>');
});

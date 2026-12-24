import { createNotesDirectory } from "./notes-directory";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { unified } from "@astrojs/markdown-remark";
import { expect, test } from "vite-plus/test";
import remarkNoteLinks from "../src/lib/links";
import { noteSlug, noteUrl } from "../src/lib/paths";

const root = createNotesDirectory();

test("resolves note links from a configured directory", async () => {
  mkdirSync(join(root, "custom"));
  writeFileSync(join(root, "custom", "My Note.md"), "");
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl, baseDir: "custom" }]],
  }).createRenderer({});
  const { code, metadata } = await renderer.render("[[my note]]");
  expect(code).toContain('href="/My_Note/"');
  expect(metadata.frontmatter.noteTargets).toEqual(["My Note"]);
});

test("note URLs keep commas compatible with Astro routes", () => {
  expect(noteUrl("Hello, World!")).toBe("/Hello,_World!/");
  expect(noteUrl("Hello, World!", "/astroscrap/")).toBe("/astroscrap/Hello,_World!/");
});

test("note URLs keep path-safe reserved characters compatible with Astro routes", () => {
  expect(noteUrl("Hello: World!")).toBe("/Hello:_World!/");
  expect(noteUrl("a@b&c+d;e=f$g")).toBe("/a@b&c+d;e=f$g/");
});

test("links to missing notes with slashes keep the title and use a single URL segment", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl }]],
  }).createRenderer({});
  const { code, metadata } = await renderer.render("[[CI/CD]] [[CI CD]]");

  expect(noteSlug("CI/CD")).toBe("CI-CD");
  expect(code).toContain('<a href="/CI-CD/" class="missing-link">CI/CD</a>');
  expect(code).toContain('<a href="/CI_CD/" class="missing-link">CI CD</a>');
  expect(metadata.frontmatter.noteTargets).toEqual(["CI/CD", "CI CD"]);
});

test("internal links and images are prefixed with the base path", async () => {
  const base = "/astroscrap";
  const renderer = await unified({
    remarkPlugins: [
      [remarkNoteLinks, { root, base, noteSlug, noteUrl: (id: string) => noteUrl(id, base) }],
    ],
  }).createRenderer({});
  const { code, metadata } = await renderer.render(
    "[[start]] ![図](/images/figure.png) [external](https://example.com) [404](/404/)",
  );

  expect(code).toContain('<a href="/astroscrap/start/">start</a>');
  expect(code).toContain('src="/astroscrap/images/figure.png"');
  expect(code).toContain('href="https://example.com"');
  expect(code).toContain('href="/astroscrap/404/"');
  expect(metadata.frontmatter.notePreview.image).toEqual({
    src: "/astroscrap/images/figure.png",
    alt: "図",
  });
});

test("wiki links become Markdown links and internal targets are deduplicated", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl }]],
  }).createRenderer({});
  const url = noteUrl("読書 メモ");
  const { code, metadata } = await renderer.render(
    "前 [[読書 メモ|本]] と [[start]] 後。" + ` \`[[example]]\` [*[[literal]]*](${url}#section)`,
  );

  expect(code).toContain(`<a href="${url}" class="missing-link">本</a>`);
  expect(code).toContain('<a href="/start/">start</a>');
  expect(code).toContain("<code>[[example]]</code>");
  expect(code).toContain(`<a href="${url}#section" class="missing-link"><em>[[literal]]</em></a>`);
  expect(metadata.frontmatter.noteTargets).toEqual(["読書 メモ", "start"]);
});

test("card previews use prose and the first usable Markdown image", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl }]],
  }).createRenderer({});
  const { metadata } = await renderer.render(
    "## 見出し\n\n![拒否](javascript:bad) ![参考図][figure]\n\n本文の **抜粋** と [[start|入口]]。\n\n[figure]: /figure.png",
  );

  expect(metadata.frontmatter.notePreview).toEqual({
    excerpt: "本文の 抜粋 と 入口。",
    image: { src: "/figure.png", alt: "参考図" },
  });
});

test("card previews keep the first image and first prose paragraph", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl }]],
  }).createRenderer({});
  const { metadata } = await renderer.render(
    [
      "![最初の画像](/first.png)",
      "",
      "最初の段落。",
      "",
      "![二番目の画像](/second.png)",
      "",
      "最後の段落。",
    ].join("\n"),
  );

  expect(metadata.frontmatter.notePreview).toEqual({
    excerpt: "最初の段落。",
    image: { src: "/first.png", alt: "最初の画像" },
  });
});

test("reference links to missing notes are marked while existing notes are not", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl }]],
  }).createRenderer({});
  const { code, metadata } = await renderer.render(
    "[missing][m] [existing][e]\n\n[m]: /not-written/\n[e]: /start/",
  );
  expect(code).toContain('<a href="/not-written/" class="missing-link">missing</a>');
  expect(code).toContain('<a href="/start/">existing</a>');
  expect(metadata.frontmatter.noteTargets).toEqual(["not-written", "start"]);
});

test("note links resolve case-insensitively", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl }]],
  }).createRenderer({});
  const { code, metadata } = await renderer.render(
    "[[Astro]] [参照][ref] [[Missing]] [[missing]]\n\n[ref]: /ASTRO/#part",
  );
  expect(code).toContain('<a href="/astro/">Astro</a>');
  expect(code).toContain('<a href="/astro/#part">参照</a>');
  expect(code).toContain('<a href="/Missing/" class="missing-link">Missing</a>');
  expect(metadata.frontmatter.noteTargets).toEqual(["astro", "Missing"]);
});

test("the 404 route is not treated as a missing note", async () => {
  const renderer = await unified({
    remarkPlugins: [[remarkNoteLinks, { root, noteSlug, noteUrl }]],
  }).createRenderer({});
  const { code, metadata } = await renderer.render("[404](/404/)");
  expect(code).toContain('<a href="/404/">404</a>');
  expect(metadata.frontmatter.noteTargets).toEqual([]);
});

test("card previews use the first image or video in document order", async () => {
  const renderer = await unified({ remarkPlugins: [[remarkNoteLinks, { root }]] }).createRenderer(
    {},
  );
  const imageFirst = await renderer.render("![image](/first.png)\n\nhttps://youtu.be/dQw4w9WgXcQ");
  expect(imageFirst.metadata.frontmatter.notePreview.image.src).toBe("/first.png");
  expect(imageFirst.metadata.frontmatter.notePreview.video).toBeUndefined();
  const videoFirst = await renderer.render("https://youtu.be/dQw4w9WgXcQ\n\n![image](/first.png)");
  expect(videoFirst.metadata.frontmatter.notePreview.video).toBe(
    "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
  );
  expect(videoFirst.metadata.frontmatter.notePreview.image).toBeUndefined();
});

test("note links resolve frontmatter slug and title", async () => {
  mkdirSync(join(root, "frontmatter-notes"));
  writeFileSync(
    join(root, "frontmatter-notes", "c-sharp.md"),
    '---\ntitle: "C#"\nslug: c-sharp\n---\n\nC# note',
  );
  writeFileSync(
    join(root, "frontmatter-notes", "Hash.md"),
    '---\ntitle: "#hello"\nslug: /hash-hello/\n---\n\nHash note',
  );
  const renderer = await unified({
    remarkPlugins: [
      [remarkNoteLinks, { root, noteSlug, noteUrl, baseDir: "frontmatter-notes" }],
    ],
  }).createRenderer({});
  const { code, metadata } = await renderer.render("[[C#]] [[#hello]] [[Hash]]");
  expect(code).toContain('<a href="/c-sharp/">C#</a>');
  expect(code).toContain('<a href="/hash-hello/">#hello</a>');
  expect(code).toContain('<a href="/hash-hello/">Hash</a>');
  expect(metadata.frontmatter.noteTargets).toEqual(["c-sharp", "Hash"]);
});

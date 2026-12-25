import { expect, test } from "vite-plus/test";
import { cosense } from "../src/lib/markdown";

test("renders Cosense links, previews and highlighted code directly", async () => {
  const result = await cosense(
    "[[bold]] [Other Note] [https://example.com/a.png]\ncode:demo.js\n const x = 1;\ncode:unknown.ext\n <script>",
    {
      noteLink: () => ({ id: "Other Note", href: "/Other_Note/", missing: false }),
    },
  );
  expect(result.html).toContain("<strong>bold</strong>");
  expect(result.html).toContain('href="/Other_Note/"');
  expect(result.html).toContain("--shiki-light:");
  expect(result.html).toContain("--shiki-dark:");
  expect(result.html).toContain("<pre><code>&lt;script&gt;</code></pre>");
  expect(result.noteTargets).toEqual(["Other Note"]);
  expect(result.notePreview).toEqual({
    excerpt: "bold Other Note",
    image: { src: "https://example.com/a.png", alt: "" },
  });
});

test("renders block names at their indentation level", async () => {
  const result = await cosense(
    " Parent\n  code:<demo>.js\n   const x = 1;\n  table:Examples & data\n   A\tB\n Next",
    {
      noteLink: (id) => ({ id, href: `/${id}/`, missing: false }),
    },
  );
  expect(result.html).toContain(
    '<ul class="cosense-list"><li><p class="cosense-text">Parent</p><ul class="cosense-list"><li><figure class="cosense-block cosense-code"><figcaption><span class="cosense-block-name">&lt;demo&gt;.js',
  );
  expect(result.html).toContain('aria-label="Copy &lt;demo&gt;.js"');
  expect(result.html).toContain(
    '<figure class="cosense-block cosense-table"><figcaption><button type="button" class="cosense-block-name cosense-download" data-name="Examples &amp; data" aria-label="Download Examples &amp; data as CSV" title="Download CSV">Examples &amp; data</button></figcaption><table>',
  );
  expect(result.html).toContain('</figure></li></ul></li><li><p class="cosense-text">Next</p>');
});

test("renders cosense math and preserves invalid expressions", async () => {
  const context = { noteLink: (id: string) => ({ id, href: id, missing: false }) };
  const result = await cosense("[$ x^2] [$ \\notacommand]", context);
  expect(result.html).toContain('class="katex"');
  expect(result.html).toContain("\\notacommand");
});

test("renders Cosense fractions in display style without breaking inline flow", async () => {
  const result = await cosense("Before [$ \\frac{1}{2}] after", {
    noteLink: (id) => ({ id, href: id, missing: false }),
  });
  expect(result.html).toContain('displaystyle="true"');
  expect(result.html).toContain('<p class="cosense-text">Before <span class="katex">');
  expect(result.html).toContain(" after</p>");
});

test("preserves Cosense spaces and blank lines", async () => {
  const result = await cosense("A  B [* C  D]  \n\nNext\ntable:Example\n a  b\t c  d", {
    noteLink: (id) => ({ id, href: id, missing: false }),
  });
  expect(result.html).toContain('A  B <span class="deco-*"><strong>C  D</strong></span>  </p>');
  expect(result.html).toContain('<p class="cosense-text"><br></p>');
  expect(result.html).toContain('<td class="cosense-text">a  b</td>');
  expect(result.html).toContain('<td class="cosense-text"> c  d</td>');
});

test("distinguishes regular and full-width images", async () => {
  const result = await cosense("[https://example.com/a.png] [[https://example.com/a.png]]", {
    noteLink: (id) => ({ id, href: id, missing: false }),
  });
  expect(result.html).toContain('class="cosense-image"');
  expect(result.html).toContain('class="cosense-image-full"');
});

test("renders videos and uses the first video for the card preview", async () => {
  const result = await cosense(
    "[https://example.com/image.png]\n[https://youtu.be/dQw4w9WgXcQ]\n[https://example.com/movie.mp4]",
    {
      noteLink: (id) => ({ id, href: id, missing: false }),
    },
  );
  expect(result.html).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
  expect(result.html).toContain(
    '<video class="note-video" src="https://example.com/movie.mp4" controls',
  );
  expect(result.notePreview?.image?.src).toBe("https://example.com/image.png");
  const videoFirst = await cosense(
    "[https://youtu.be/dQw4w9WgXcQ] [https://example.com/image.png]",
    {
      noteLink: (id) => ({ id, href: id, missing: false }),
    },
  );
  expect(videoFirst.notePreview?.video).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
  expect(videoFirst.notePreview?.image).toBeUndefined();
});

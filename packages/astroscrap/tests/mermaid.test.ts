import { unified } from "@astrojs/markdown-remark";
import { expect, test } from "vite-plus/test";
import { cosense, markdownConfig } from "../src/lib/markdown";

test("renders Mermaid diagrams and preserves invalid code", async () => {
  const config = {
    root: new URL("../../../docs/", import.meta.url),
    base: "/",
    markdown: { processor: unified(), shikiConfig: {} },
  };
  const { processor } = markdownConfig(
    config as never,
    "scraps",
    (id) => id,
    (id) => id,
  );
  const renderer = await processor!.createRenderer({});
  const { code } = await renderer.render(
    "```mermaid\ngraph TD\n A-->B\n```\n\n```mermaid\ninvalid\n```",
  );
  expect(code).toContain('<div class="mermaid"><svg');
  expect(code).toContain("invalid");
  const result = await cosense("code:diagram.mermaid\n graph TD\n A-->B", {
    noteLink: (id) => ({ id, href: id, missing: false }),
  });
  expect(result.html).toContain('<div class="mermaid"><svg');
});

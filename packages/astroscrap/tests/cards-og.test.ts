import { unified } from "@astrojs/markdown-remark";
import { expect, test, vi } from "vite-plus/test";

vi.mock("../src/lib/markdown/open-graph", () => ({
  fetchOpenGraph: vi.fn(async () => ({
    title: "Title & name",
    description: "Description <test>",
    image: "https://example.com/cover.png",
  })),
}));

import { remarkCards } from "../src/lib/markdown";

test("renders escaped Open Graph information in a link card", async () => {
  const renderer = await unified({ remarkPlugins: [remarkCards] }).createRenderer({});
  const { code } = await renderer.render("https://example.com/");
  expect(code).toContain("Title &#x26; name");
  expect(code).not.toContain("Description");
  expect(code).not.toContain("https://example.com/cover.png");
  expect(code).toContain("example.com");
});

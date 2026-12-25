import { expect, test } from "vite-plus/test";
import { fetchOpenGraph, parseOpenGraph } from "../src/lib/markdown";

test("reads and decodes the Open Graph title", () => {
  expect(
    parseOpenGraph(
      '<title>Fallback</title><meta content="Title &amp; name" property="og:title"><meta name="description" content="Summary"><meta property="og:image" content="/cover.png">',
    ),
  ).toEqual({ title: "Title & name" });
});

test("does not fetch local or non-web URLs", async () => {
  expect(await fetchOpenGraph(new URL("http://127.0.0.1/private"))).toEqual({});
  expect(await fetchOpenGraph(new URL("file:///etc/passwd"))).toEqual({});
});

import { expect, test, vi } from "vite-plus/test";
import type { EventEmitter as Emitter } from "node:events";

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(async () => [{ address: "8.8.8.8", family: 4 }]),
}));
vi.mock("node:https", async () => {
  const { EventEmitter } = await import("node:events");
  return {
    request: vi.fn((_url, options, callback) => {
      const req = new EventEmitter() as Emitter & { end: () => void; destroy: () => void };
      req.destroy = () => {};
      req.end = () => {
        expect(options.family).toBe(4);
        options.lookup("example.com", {}, (_error: unknown, address: string) =>
          expect(address).toBe("8.8.8.8"),
        );
        const res = new EventEmitter() as Emitter & {
          statusCode: number;
          headers: object;
          setEncoding: () => void;
          destroy: () => void;
        };
        res.statusCode = 200;
        res.headers = { "content-type": "text/html; charset=utf-8" };
        res.setEncoding = () => {};
        res.destroy = () => {};
        callback(res);
        res.emit("data", '<html><head><meta property="og:title" content="Example"></head>');
      };
      return req;
    }),
  };
});

import { fetchOpenGraph } from "../src/lib/markdown";

test("fetches public HTML using the validated address and reads metadata before a large body", async () => {
  expect(await fetchOpenGraph(new URL("https://example.com/"))).toEqual({ title: "Example" });
});

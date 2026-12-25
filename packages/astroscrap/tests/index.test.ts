import { unified } from "@astrojs/markdown-remark";
import { icons } from "lucide";
import { siGithub } from "simple-icons";
import { expect, test, vi } from "vite-plus/test";
import scrap, { scrapLoader } from "../src/index";

test("exports an Astro integration and a content loader", () => {
  expect(scrap().name).toBe("astroscrap");
  expect(scrapLoader()).toMatchObject({ name: "scrap-loader", load: expect.any(Function) });
});

test("accepts an Astro base path", () => {
  const integration = scrap();
  const setup = integration.hooks["astro:config:setup"]!;
  expect(() =>
    setup({
      config: {
        base: "/astroscrap",
        root: new URL("file:///project/"),
        publicDir: new URL("file:///project/public/"),
        markdown: { processor: unified() },
      },
      updateConfig: vi.fn(),
      injectRoute: vi.fn(),
    } as unknown as Parameters<typeof setup>[0]),
  ).not.toThrow();
});

test("validates the title icon URL", () => {
  expect(() => scrap({ icon: "" })).toThrow("invalid icon URL");
  expect(() => scrap({ icon: "/icon.svg" })).not.toThrow();
});

test("provides English defaults and a configurable search placeholder", () => {
  for (const [options, expected] of [
    [
      {},
      {
        title: "Astroscrap",
        hasPublicFavicon: false,
        themeToggle: false,
        author: "",
        lang: "en",
        search: { placeholder: "Search notes..." },
        sort: true,
        footer: null,
      },
    ],
    [
      { title: "My Notes", lang: "ja", search: { placeholder: "Find a note" }, sort: false },
      {
        title: "My Notes",
        hasPublicFavicon: false,
        themeToggle: false,
        author: "",
        lang: "ja",
        search: { placeholder: "Find a note" },
        sort: false,
        footer: null,
      },
    ],
  ] as const) {
    const integration = scrap(options);
    const updateConfig = vi.fn();
    const setup = integration.hooks["astro:config:setup"]!;
    setup({
      config: {
        base: "/",
        root: new URL("file:///project/"),
        publicDir: new URL("file:///project/public/"),
        markdown: { processor: unified() },
      },
      updateConfig,
      injectRoute: vi.fn(),
    } as unknown as Parameters<typeof setup>[0]);
    const plugin = updateConfig.mock.calls[0][0].vite.plugins[0];
    expect(plugin.load("\0virtual:scrap-config")).toBe(
      `export const Title = null; export const Footer = null; export const HeaderItems = []; export default ${JSON.stringify(expected)}`,
    );
  }
});

test("supports stylesheet and footer customization", () => {
  for (const footer of ["Custom footer", false, { component: "./src/Footer.astro" }] as const) {
    const integration = scrap({ styles: "./src/theme.css", footer });
    const updateConfig = vi.fn();
    const setup = integration.hooks["astro:config:setup"]!;
    setup({
      config: {
        base: "/",
        root: new URL("file:///project/"),
        publicDir: new URL("file:///project/public/"),
        markdown: { processor: unified() },
      },
      updateConfig,
      injectRoute: vi.fn(),
    } as unknown as Parameters<typeof setup>[0]);
    const source = updateConfig.mock.calls[0][0].vite.plugins[0].load("\0virtual:scrap-config");
    expect(source).toContain('import "/project/src/theme.css"');
    if (typeof footer === "object")
      expect(source).toContain('import Footer from "/project/src/Footer.astro"');
    else expect(source).toContain(`"footer":${JSON.stringify(footer)}`);
  }
  expect(() => scrap({ styles: new URL("https://example.com/theme.css") })).toThrow(
    "invalid styles",
  );
  expect(() => scrap({ footer: { component: "" } })).toThrow("invalid footer");
});

test("resolves a custom title component from the Astro project root", () => {
  const integration = scrap({ title: { text: "My Site", component: "./src/Brand.astro" } });
  const updateConfig = vi.fn();
  const setup = integration.hooks["astro:config:setup"]!;
  setup({
    config: {
      base: "/",
      root: new URL("file:///project/"),
      publicDir: new URL("file:///project/public/"),
      markdown: { processor: unified() },
    },
    updateConfig,
    injectRoute: vi.fn(),
  } as unknown as Parameters<typeof setup>[0]);
  const source = updateConfig.mock.calls[0][0].vite.plugins[0].load("\0virtual:scrap-config");
  expect(source).toContain('import Title from "/project/src/Brand.astro"');
  expect(source).toContain('"title":"My Site"');
});

test("supports Lucide links, text, and custom components in header order", () => {
  const integration = scrap({
    header: {
      items: [
        { type: "icon", icon: "Code", label: "GitHub", url: "https://github.com/example" },
        {
          type: "brand",
          brand: "siGithub",
          label: "GitHub brand",
          url: "https://github.com/example",
        },
        { type: "text", text: "About", url: "/about/" },
        { text: "Hello" },
        { type: "themeToggle" },
        { type: "component", component: "./src/Badge.astro" },
      ],
    },
  });
  const updateConfig = vi.fn();
  const setup = integration.hooks["astro:config:setup"]!;
  setup({
    config: {
      base: "/",
      root: new URL("file:///project/"),
      publicDir: new URL("file:///project/public/"),
      markdown: { processor: unified() },
    },
    updateConfig,
    injectRoute: vi.fn(),
  } as unknown as Parameters<typeof setup>[0]);
  const source = updateConfig.mock.calls[0][0].vite.plugins[0].load("\0virtual:scrap-config");
  expect(source).toContain(
    JSON.stringify({ icon: icons.Code, label: "GitHub", url: "https://github.com/example" }),
  );
  expect(source).toContain(
    JSON.stringify({
      brand: siGithub.path,
      label: "GitHub brand",
      url: "https://github.com/example",
    }),
  );
  expect(source).not.toContain("lucide/dist/cjs");
  expect(source).toContain('import HeaderItem5 from "/project/src/Badge.astro"');
  expect(source.indexOf('"label":"GitHub"')).toBeLessThan(source.indexOf('"text":"About"'));
  expect(source.indexOf('"text":"About"')).toBeLessThan(source.indexOf('"text":"Hello"'));
  expect(source.indexOf('"text":"Hello"')).toBeLessThan(source.indexOf('"themeToggle":true'));
  expect(source.indexOf('"themeToggle":true')).toBeLessThan(
    source.indexOf("component: HeaderItem5"),
  );
});

test("rejects unknown icons and unsafe URLs", () => {
  expect(() =>
    scrap({
      header: { items: [{ icon: "NotAnIcon", label: "Test", url: "https://example.com" }] },
    } as never),
  ).toThrow("invalid header item");
  expect(() =>
    scrap({ header: { items: [{ icon: "Code", label: "Test", url: "javascript:alert(1)" }] } }),
  ).toThrow("invalid header item");
  expect(() =>
    scrap({ header: { items: [{ icon: "Code", label: "", url: "https://example.com" }] } }),
  ).toThrow("invalid header item");
  expect(() =>
    scrap({
      header: { items: [{ brand: "siUnknown", label: "Test", url: "https://example.com" }] },
    } as never),
  ).toThrow("invalid header item");
  expect(() =>
    scrap({
      header: { items: [{ brand: "siGithub", label: "Test", url: "javascript:alert(1)" }] },
    }),
  ).toThrow("invalid header item");
});

test("rejects mismatched and unknown header item types", () => {
  expect(() =>
    scrap({
      header: { items: [{ type: "text", icon: "Code", label: "Test", url: "/" }] },
    } as never),
  ).toThrow("invalid header item");
  expect(() => scrap({ header: { items: [{ type: "unknown", text: "Test" }] } } as never)).toThrow(
    "invalid header item",
  );
});

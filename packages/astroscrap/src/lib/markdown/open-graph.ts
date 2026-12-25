import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { parse } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

type HtmlNode = DefaultTreeAdapterTypes.Node;
type HtmlElement = DefaultTreeAdapterTypes.Element;
type HtmlParent = DefaultTreeAdapterTypes.ParentNode;
type HtmlText = DefaultTreeAdapterTypes.TextNode;

export interface OpenGraph {
  title?: string;
}

const MAX_REDIRECTS = 3;
const MAX_HTML_SIZE = 512_000;
const REQUEST_TIMEOUT_MS = 5_000;
const USER_AGENT = "scrap-link-preview/1.0";

function isElement(node: HtmlNode): node is HtmlElement {
  return "tagName" in node;
}

function isParent(node: HtmlNode): node is HtmlParent {
  return "childNodes" in node;
}

function isText(node: HtmlNode): node is HtmlText {
  return node.nodeName === "#text";
}

function textContent(node: HtmlParent): string {
  return node.childNodes.map((child) => (isText(child) ? child.value : "")).join("");
}

export function parseOpenGraph(html: string): OpenGraph {
  const meta = new Map<string, string>();
  let title = "";

  const walk = (node: HtmlNode) => {
    if (isElement(node)) {
      if (node.tagName === "meta") {
        const attrs = Object.fromEntries(
          node.attrs.map(({ name, value }) => [name.toLowerCase(), value]),
        );
        const key = String(attrs.property ?? attrs.name ?? "").toLowerCase();
        const content = attrs.content;
        if (key && content && !meta.has(key)) meta.set(key, content);
      } else if (node.tagName === "title") {
        title = textContent(node);
      }
    }
    if (isParent(node)) {
      for (const child of node.childNodes) walk(child);
    }
  };

  walk(parse(html));
  return { title: meta.get("og:title") ?? meta.get("twitter:title") ?? (title || undefined) };
}

function isPublicAddress(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255))
    return false;
  const [a, b, c] = parts;
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}

async function publicAddress(hostname: string): Promise<string | undefined> {
  const addresses = await lookup(hostname, { all: true, family: 4 });
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address)))
    return undefined;
  return addresses[0].address;
}

interface HtmlResponse {
  status: number;
  location?: string;
  html: string;
}

function fetchHtml(url: URL, address: string): Promise<HtmlResponse> {
  return new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(
      url,
      {
        family: 4,
        lookup: (_hostname, _options, callback) => callback(null, address, 4),
        headers: { Accept: "text/html", "User-Agent": USER_AGENT },
        timeout: REQUEST_TIMEOUT_MS,
      },
      (response) => {
        const status = response.statusCode ?? 0;

        if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400) {
          response.resume();
          resolve({ status, location: response.headers.location, html: "" });
          return;
        }

        if (status !== 200 || !response.headers["content-type"]?.includes("text/html")) {
          response.resume();
          resolve({ status, html: "" });
          return;
        }

        let html = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          html += chunk;
          if (/<\/head\s*>/i.test(html) || html.length > MAX_HTML_SIZE) {
            resolve({ status, html });
            response.destroy();
          }
        });
        response.on("end", () => resolve({ status, html }));
        response.on("error", reject);
      },
    );

    request.on("timeout", () => request.destroy());
    request.on("error", reject);
    request.end();
  });
}

export async function fetchOpenGraph(url: URL, redirects = 0): Promise<OpenGraph> {
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    redirects > MAX_REDIRECTS
  ) {
    return {};
  }

  try {
    const address = await publicAddress(url.hostname);
    if (!address) return {};

    const response = await fetchHtml(url, address);
    if (response.location) return fetchOpenGraph(new URL(response.location, url), redirects + 1);
    return response.html ? parseOpenGraph(response.html) : {};
  } catch {
    return {};
  }
}

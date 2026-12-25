import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeBase } from "./paths";

export const THUMBNAIL_WIDTH = 400;
const FETCH_TIMEOUT_MS = 5000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const THUMBS_CACHE_DIR = ".astro/astroscrap-thumbs";
const THUMBS_PUBLIC_DIR = "_astroscrap/thumbs";
const SKIP_EXTENSION_PATTERN = /\.(?:gif|svg)(?:[?#]|$)/i;

export interface ResolvedThumbnail {
  src: string;
  width?: number;
  height?: number;
}

type ThumbnailMeta = { width?: number; height?: number; skip?: boolean };

interface GlobalThumbnailState {
  inflight: Map<string, Promise<ResolvedThumbnail>>;
  usedFiles: Set<string>;
}

const GLOBAL_KEY = Symbol.for("astroscrap.thumbnails");

function getState(): GlobalThumbnailState {
  const g = globalThis as typeof globalThis & { [GLOBAL_KEY]?: GlobalThumbnailState };
  return (g[GLOBAL_KEY] ??= {
    inflight: new Map(),
    usedFiles: new Set(),
  });
}

function cacheDir(rootDir = process.cwd()): string {
  return join(rootDir, THUMBS_CACHE_DIR);
}

function cacheKey(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 16);
}

function readCachedMeta(metaPath: string): ThumbnailMeta | undefined {
  try {
    return JSON.parse(readFileSync(metaPath, "utf8")) as ThumbnailMeta;
  } catch {
    return undefined;
  }
}

async function optimizeExternalUrl(
  url: string,
  base: string,
  rootDir: string,
): Promise<ResolvedThumbnail> {
  const state = getState();
  const key = cacheKey(url);
  const fileName = `${key}.webp`;
  const dir = cacheDir(rootDir);
  const filePath = join(dir, fileName);
  const metaPath = join(dir, `${key}.json`);
  const publicSrc = `${normalizeBase(base)}${THUMBS_PUBLIC_DIR}/${fileName}`;

  if (existsSync(filePath) && existsSync(metaPath)) {
    const meta = readCachedMeta(metaPath);
    if (meta && !meta.skip) {
      state.usedFiles.add(fileName);
      return { src: publicSrc, width: meta.width, height: meta.height };
    }
  }

  const cachedMeta = readCachedMeta(metaPath);
  if (cachedMeta?.skip) return { src: url };

  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: "image/*" },
    });
    if (!response.ok) return { src: url };

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.startsWith("image/") || contentType.includes("svg")) {
      return { src: url };
    }

    const contentLength = Number(response.headers.get("content-length") || 0);
    if (contentLength > MAX_IMAGE_BYTES) return { src: url };

    const input = Buffer.from(await response.arrayBuffer());
    if (input.byteLength > MAX_IMAGE_BYTES) return { src: url };

    const { default: sharp } = await import("sharp");
    const metadata = await sharp(input).metadata();
    if (metadata.format === "svg" || (metadata.pages && metadata.pages > 1)) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(metaPath, JSON.stringify({ skip: true } satisfies ThumbnailMeta));
      return { src: url };
    }

    const { data, info } = await sharp(input)
      .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });

    mkdirSync(dir, { recursive: true });
    writeFileSync(filePath, data);
    writeFileSync(
      metaPath,
      JSON.stringify({ width: info.width, height: info.height } satisfies ThumbnailMeta),
    );
    state.usedFiles.add(fileName);
    return { src: publicSrc, width: info.width, height: info.height };
  } catch {
    return { src: url };
  }
}

export function resolveExternalThumbnail(
  url: string,
  base = "/",
  rootDir = process.cwd(),
): Promise<ResolvedThumbnail> {
  if (!/^https?:\/\//i.test(url) || SKIP_EXTENSION_PATTERN.test(url)) {
    return Promise.resolve({ src: url });
  }

  const state = getState();
  let task = state.inflight.get(url);
  if (!task) {
    task = optimizeExternalUrl(url, base, rootDir);
    state.inflight.set(url, task);
  }
  return task;
}

export function copyGeneratedThumbnails(outDir: string, rootDir = process.cwd()): void {
  const state = getState();
  if (!state.usedFiles.size) return;

  const srcDir = cacheDir(rootDir);
  const destDir = join(outDir, THUMBS_PUBLIC_DIR);
  mkdirSync(destDir, { recursive: true });

  for (const fileName of state.usedFiles) {
    const src = join(srcDir, fileName);
    if (existsSync(src)) {
      copyFileSync(src, join(destDir, fileName));
    }
  }
}

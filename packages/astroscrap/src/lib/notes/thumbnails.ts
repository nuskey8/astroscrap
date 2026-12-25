import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeBase } from "../config/paths";

const THUMBNAIL_WIDTH = 400;
const FETCH_TIMEOUT_MS = 5000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const CACHE_DIR = ".astro/astroscrap-thumbs";
const PUBLIC_DIR = "_astroscrap/thumbs";
const SKIP_EXT = /\.(?:gif|svg)(?:[?#]|$)/i;

export interface ResolvedThumbnail {
  src: string;
  width?: number;
  height?: number;
}

type CachedMeta = { width?: number; height?: number; skip?: boolean };

const GLOBAL_KEY = Symbol.for("astroscrap.thumbnails");
const getState = () => {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: { inflight: Map<string, Promise<ResolvedThumbnail>>; usedFiles: Set<string> };
  };
  return (g[GLOBAL_KEY] ??= { inflight: new Map(), usedFiles: new Set() });
};

function readMeta(path: string): CachedMeta | undefined {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as CachedMeta;
  } catch {
    return undefined;
  }
}

async function fetchAndResize(url: string, base: string): Promise<ResolvedThumbnail> {
  const state = getState();
  const key = createHash("sha256").update(url).digest("hex").slice(0, 16);
  const fileName = `${key}.webp`;
  const dir = join(process.cwd(), CACHE_DIR);
  const filePath = join(dir, fileName);
  const metaPath = join(dir, `${key}.json`);
  const publicSrc = `${normalizeBase(base)}${PUBLIC_DIR}/${fileName}`;

  const cached = readMeta(metaPath);
  if (cached?.skip) return { src: url };
  if (cached && existsSync(filePath)) {
    state.usedFiles.add(fileName);
    return { src: publicSrc, width: cached.width, height: cached.height };
  }

  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: "image/*" },
    });
    if (!response.ok) return { src: url };

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.startsWith("image/") || contentType.includes("svg")) return { src: url };

    const input = Buffer.from(await response.arrayBuffer());
    if (input.byteLength > MAX_IMAGE_BYTES) return { src: url };

    const { default: sharp } = await import("sharp");
    const metadata = await sharp(input).metadata();
    if (metadata.format === "svg" || (metadata.pages && metadata.pages > 1)) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(metaPath, JSON.stringify({ skip: true } satisfies CachedMeta));
      return { src: url };
    }

    const { data, info } = await sharp(input)
      .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });

    mkdirSync(dir, { recursive: true });
    writeFileSync(filePath, data);
    writeFileSync(metaPath, JSON.stringify({ width: info.width, height: info.height }));
    state.usedFiles.add(fileName);
    return { src: publicSrc, width: info.width, height: info.height };
  } catch {
    return { src: url };
  }
}

export async function resolveNoteThumbnail<T extends { src: string; width: number }>(
  src: string,
  filePath: string | undefined,
  requestUrl: URL,
  base: string,
  isProd: boolean,
  rasterAssets: Record<string, T>,
  rawAssets: Record<string, string>,
  optimizeLocal: (options: {
    src: T;
    width: number;
    format: "webp";
  }) => Promise<{ src: string; attributes: { width?: string | number; height?: string | number } }>,
): Promise<ResolvedThumbnail | undefined> {
  if (!src) return undefined;

  if (!/^(?:\/|https?:\/\/)/i.test(src)) {
    if (!filePath) return undefined;
    try {
      const pathname = decodeURI(new URL(src, new URL(`/${filePath}`, requestUrl)).pathname);
      const raster = rasterAssets[pathname];
      if (!raster) return rawAssets[pathname] ? { src: rawAssets[pathname] } : undefined;
      try {
        const optimized = await optimizeLocal({
          src: raster,
          width: Math.min(raster.width, THUMBNAIL_WIDTH),
          format: "webp",
        });
        return {
          src: optimized.src,
          width: Number(optimized.attributes.width) || undefined,
          height: Number(optimized.attributes.height) || undefined,
        };
      } catch {
        return { src: raster.src };
      }
    } catch {
      return undefined;
    }
  }

  if (!isProd || !/^https?:\/\//i.test(src) || SKIP_EXT.test(src)) return { src };

  const state = getState();
  let task = state.inflight.get(src);
  if (!task) {
    task = fetchAndResize(src, base);
    state.inflight.set(src, task);
  }
  return task;
}

export function copyGeneratedThumbnails(outDir: string, rootDir = process.cwd()): void {
  const { usedFiles } = getState();
  if (!usedFiles.size) return;

  const srcDir = join(rootDir, CACHE_DIR);
  const destDir = join(outDir, PUBLIC_DIR);
  mkdirSync(destDir, { recursive: true });
  for (const fileName of usedFiles) {
    const src = join(srcDir, fileName);
    if (existsSync(src)) copyFileSync(src, join(destDir, fileName));
  }
}

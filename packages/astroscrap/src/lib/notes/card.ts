import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import type { CollectionEntry } from "astro:content";
import { notePageUrl, noteTitle } from "../config/paths";
import { resolveNoteThumbnail } from "./thumbnails";
import { videoFile } from "../markdown/video";
import { getNoteCardStatus, isPinnedNote, type NoteCardStatus } from "./visibility";
import type { NotePreview } from "../../parser-types";

const rasterAssets = import.meta.glob<ImageMetadata>(
  ["/**/*.{avif,jpeg,jpg,png,webp}", "!/node_modules/**", "!/dist/**", "!/public/**"],
  { eager: true, import: "default" },
);

const rawAssets = import.meta.glob<string>(
  ["/**/*.{gif,svg}", "!/node_modules/**", "!/dist/**", "!/public/**"],
  { eager: true, import: "default", query: "?url" },
);

export interface NoteCardData {
  title: string;
  href: string;
  pinned: boolean;
  status?: NoteCardStatus;
  video?: { src: string; isFile: boolean };
  image?: { src: string; alt: string; width?: number; height?: number };
  excerpt?: string;
}

export async function getNoteCardData(
  note: CollectionEntry<"notes">,
  requestUrl: URL,
  base: string,
): Promise<NoteCardData> {
  const frontmatter = note.rendered?.metadata?.frontmatter as
    | { notePreview?: NotePreview }
    | undefined;
  const preview = frontmatter?.notePreview;
  const video = preview?.video
    ? { src: preview.video, isFile: videoFile(preview.video) }
    : undefined;
  const resolved =
    !video && preview?.image?.src
      ? await resolveNoteThumbnail(
          preview.image.src,
          note.filePath,
          requestUrl,
          base,
          import.meta.env.PROD,
          rasterAssets,
          rawAssets,
          getImage,
        )
      : undefined;
  const image = resolved && preview?.image ? { ...resolved, alt: preview.image.alt } : undefined;

  return {
    title: noteTitle(note),
    href: notePageUrl(note, base),
    pinned: isPinnedNote(note),
    status: getNoteCardStatus(note, import.meta.env.DEV),
    video,
    image,
    excerpt: !video && !image ? preview?.excerpt : undefined,
  };
}

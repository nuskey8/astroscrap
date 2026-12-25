import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import { render } from "astro:content";
import { getIndexNotes } from "../lib/index-notes";
import { getFileTimestamps } from "../lib/note-dates";
import { parseDateValue } from "../lib/note-sort";
import { normalizeBase, notePageUrl, noteTitle } from "../lib/paths";
import { buildRelatedNotes } from "../lib/related";
import { resolveExternalThumbnail, THUMBNAIL_WIDTH } from "../lib/thumbnails";
import { videoFile } from "../lib/video";
import { isPinnedNote, isPublicNote } from "../lib/visibility";
import type { NotePreview } from "../parser-types";

const rasterAssets = import.meta.glob<ImageMetadata>(
  ["/**/*.{avif,jpeg,jpg,png,webp}", "!/node_modules/**", "!/dist/**", "!/public/**"],
  { eager: true, import: "default" },
);
const rawAssets = import.meta.glob<string>(
  ["/**/*.{gif,svg}", "!/node_modules/**", "!/dist/**", "!/public/**"],
  { eager: true, import: "default", query: "?url" },
);

export async function GET({ url }: { url: URL }) {
  const base = normalizeBase(import.meta.env.BASE_URL);
  const notes = await getIndexNotes();
  const hiddenIds = new Set(notes.filter((note) => !isPublicNote(note)).map((note) => note.id));

  const renderedEntries = await Promise.all(
    notes.map(async (note) => {
      const rendered = await render(note);
      const targets = ((rendered.remarkPluginFrontmatter.noteTargets ?? []) as string[]).filter(
        (id) => !hiddenIds.has(id),
      );
      return { note, targets };
    }),
  );

  const graph = buildRelatedNotes(
    renderedEntries
      .filter(({ note }) => !hiddenIds.has(note.id))
      .map(({ note, targets }) => ({ id: note.id, targets })),
  );

  const items = await Promise.all(
    renderedEntries.map(async ({ note }) => {
      const frontmatter = note.rendered?.metadata?.frontmatter as
        | { notePreview?: NotePreview }
        | undefined;
      const preview = frontmatter?.notePreview;
      const image = preview?.image;
      let thumbnail: { src: string; alt: string; width?: number; height?: number } | undefined;

      if (!preview?.video && image?.src) {
        let src = image.src;
        let width: number | undefined;
        let height: number | undefined;
        if (!/^(?:\/|https?:\/\/)/i.test(src) && note.filePath) {
          try {
            const pathname = decodeURI(new URL(src, new URL(`/${note.filePath}`, url)).pathname);
            const raster = rasterAssets[pathname];
            if (raster) {
              try {
                const optimized = await getImage({
                  src: raster,
                  width: Math.min(raster.width, THUMBNAIL_WIDTH),
                  format: "webp",
                });
                src = optimized.src;
                width = Number(optimized.attributes.width) || undefined;
                height = Number(optimized.attributes.height) || undefined;
              } catch {
                src = raster.src;
              }
            } else {
              src = rawAssets[pathname] ?? "";
            }
          } catch {
            src = "";
          }
        } else if (import.meta.env.PROD && /^https?:\/\//i.test(src)) {
          const optimized = await resolveExternalThumbnail(src, base);
          src = optimized.src;
          width = optimized.width;
          height = optimized.height;
        }
        if (src) thumbnail = { src, alt: image.alt, width, height };
      }

      const data = note.data as { updated?: unknown; created?: unknown };
      const fsTimes = note.filePath ? getFileTimestamps(note.filePath) : { created: 0, updated: 0 };
      const updated = parseDateValue(data.updated) ?? fsTimes.updated;
      const created = parseDateValue(data.created) ?? fsTimes.created;
      const pinned = isPinnedNote(note);
      const status =
        import.meta.env.DEV && note.data.visibility === "private"
          ? "private"
          : import.meta.env.DEV && note.data.visibility === "unlisted"
            ? "unlisted"
            : pinned
              ? "pinned"
              : undefined;

      return {
        title: noteTitle(note),
        href: notePageUrl(note, base),
        pinned,
        status,
        video: preview?.video
          ? { src: preview.video, isFile: videoFile(preview.video) }
          : undefined,
        image: thumbnail,
        excerpt: !preview?.video && !thumbnail ? preview?.excerpt : undefined,
        updated,
        created,
        linked: graph.get(note.id)?.oneHop.length ?? 0,
      };
    }),
  );

  return Response.json(items);
}

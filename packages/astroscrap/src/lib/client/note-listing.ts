import { compareNotes, isNoteSort, type NoteSort, type SortableNote } from "../notes/sort";
import type { NoteCardStatus } from "../notes/visibility";

interface NoteListItem extends SortableNote {
  href: string;
  status?: NoteCardStatus;
  video?: { src: string; isFile: boolean };
  image?: { src: string; alt: string; width?: number; height?: number };
  excerpt?: string;
}

const STORAGE_KEY = "astroscrap-sort";

function observeSentinel(
  target: Element,
  onIntersect: () => void,
): IntersectionObserver | undefined {
  if (!("IntersectionObserver" in window)) return undefined;
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.unobserve(target);
      onIntersect();
    },
    { rootMargin: "400px" },
  );
  observer.observe(target);
  return observer;
}

function createCard(section: HTMLElement, item: NoteListItem): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "note-card";

  const link = document.createElement("a");
  link.href = item.href;
  link.setAttribute("data-astro-prefetch", "hover");

  const heading = document.createElement("div");
  heading.className = "card-heading";
  if (item.status) {
    const template = section.querySelector<HTMLTemplateElement>(
      `template[data-status-icon="${item.status}"]`,
    );
    if (template) heading.append(template.content.cloneNode(true));
  }
  const title = document.createElement("h2");
  title.textContent = item.title;
  heading.append(title);
  link.append(heading);

  if (item.video?.isFile) {
    const video = document.createElement("video");
    video.className = "note-thumbnail";
    video.src = item.video.src;
    video.preload = "metadata";
    video.muted = true;
    link.append(video);
  } else if (item.video || item.image) {
    const img = document.createElement("img");
    img.className = "note-thumbnail";
    img.src = item.video?.src ?? item.image!.src;
    img.alt = item.image?.alt ?? "";
    if (item.image?.width) img.width = item.image.width;
    if (item.image?.height) img.height = item.image.height;
    img.loading = "lazy";
    img.decoding = "async";
    link.append(img);
  } else if (item.excerpt) {
    const p = document.createElement("p");
    p.textContent = item.excerpt;
    link.append(p);
  }

  li.append(link);
  return li;
}

const section = document.querySelector<HTMLElement>("#notes");
const grid = section?.querySelector<HTMLUListElement>(".note-grid");

if (section && grid) {
  const next = section.querySelector<HTMLAnchorElement>(".next-notes a");
  const container = next?.parentElement;
  const status = container?.querySelector<HTMLElement>('[role="status"]');

  const staticObserver =
    next && container && status && "IntersectionObserver" in window
      ? (() => {
          next.hidden = true;
          return observeSentinel(container, async () => {
            status.hidden = false;
            try {
              const response = await fetch(next.href);
              if (!response.ok) throw new Error("Failed to load notes");
              const doc = new DOMParser().parseFromString(await response.text(), "text/html");
              const cards = doc.querySelectorAll("#notes .note-grid > li");
              if (!cards.length) throw new Error("No notes found");
              grid.append(...cards);
              const following = doc.querySelector<HTMLAnchorElement>("#notes .next-notes a");
              if (following) {
                next.href = following.href;
                status.hidden = true;
                staticObserver?.observe(container);
              } else {
                container.remove();
                staticObserver?.disconnect();
              }
            } catch {
              status.hidden = true;
              next.hidden = false;
              staticObserver?.disconnect();
            }
          });
        })()
      : undefined;

  const dropdown = section.querySelector<HTMLElement>("[data-sort-dropdown]");
  const button = section.querySelector<HTMLButtonElement>("#note-sort-button");
  const label = section.querySelector<HTMLElement>("[data-sort-label]");
  const menu = section.querySelector<HTMLUListElement>("#note-sort-menu");
  const sentinel = section.querySelector<HTMLElement>("[data-sort-sentinel]");
  const notesUrl = section.dataset.notesUrl;
  const options = [...(menu?.querySelectorAll<HTMLLIElement>("[data-sort-value]") ?? [])];

  if (dropdown && button && menu && sentinel && notesUrl && options.length) {
    const pageSize = Number(section.dataset.pageSize) || 60;
    let cachedNotes: Promise<NoteListItem[]> | undefined;
    let sortedItems: NoteListItem[] = [];
    let renderedCount = 0;
    let sortObserver: IntersectionObserver | undefined;

    const setSelection = (sort: NoteSort) => {
      for (const option of options) {
        const selected = option.dataset.sortValue === sort;
        option.setAttribute("aria-selected", String(selected));
        if (selected && label)
          label.textContent = option.querySelector("span")?.textContent ?? sort;
      }
    };

    const closeMenu = () => {
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
    };

    const openMenu = (edge?: "first" | "last") => {
      menu.hidden = false;
      button.setAttribute("aria-expanded", "true");
      const target =
        edge === "first"
          ? options[0]
          : edge === "last"
            ? options[options.length - 1]
            : (options.find((el) => el.getAttribute("aria-selected") === "true") ?? options[0]);
      target?.focus();
    };

    const appendNextBatch = () => {
      const batch = sortedItems.slice(renderedCount, renderedCount + pageSize);
      if (batch.length) {
        grid.append(...batch.map((item) => createCard(section, item)));
        renderedCount += batch.length;
      }
      sentinel.hidden = renderedCount >= sortedItems.length;
      if (!sentinel.hidden) sortObserver?.observe(sentinel);
      else sortObserver?.disconnect();
    };

    const applySort = async (sort: NoteSort, persist: boolean) => {
      if (persist) {
        const url = new URL(location.href);
        if (sort === "title") url.searchParams.delete("sort");
        else url.searchParams.set("sort", sort);
        history.replaceState(null, "", url);
        try {
          localStorage.setItem(STORAGE_KEY, sort);
        } catch {}
      }
      try {
        cachedNotes ??= fetch(notesUrl).then((res) => {
          if (!res.ok) throw new Error("Failed to load notes index");
          return res.json() as Promise<NoteListItem[]>;
        });
        const items = await cachedNotes;
        staticObserver?.disconnect();
        if (container) container.hidden = true;
        sortObserver?.disconnect();

        sortedItems = [...items].sort((a, b) => compareNotes(a, b, sort));
        renderedCount = 0;
        grid.replaceChildren();

        sortObserver = observeSentinel(sentinel, appendNextBatch);
        if (sortObserver) {
          appendNextBatch();
        } else {
          grid.append(...sortedItems.map((item) => createCard(section, item)));
          sentinel.hidden = true;
        }
      } catch {
        cachedNotes = undefined;
      }
    };

    const selectOption = (option: HTMLLIElement | undefined) => {
      const value = option?.dataset.sortValue;
      closeMenu();
      button.focus();
      if (isNoteSort(value)) {
        setSelection(value);
        void applySort(value, true);
      }
    };

    button.addEventListener("click", () => (menu.hidden ? openMenu() : closeMenu()));
    button.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        openMenu("first");
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        openMenu("last");
      }
    });
    menu.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        button.focus();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const current = options.indexOf(document.activeElement as HTMLLIElement);
        options[(current + delta + options.length) % options.length]?.focus();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectOption(document.activeElement as HTMLLIElement);
      }
    });
    for (const option of options) option.addEventListener("click", () => selectOption(option));
    document.addEventListener("pointerdown", (event) => {
      if (!dropdown.contains(event.target as Node)) closeMenu();
    });

    const urlSort = new URLSearchParams(location.search).get("sort");
    let savedSort: string | null = null;
    try {
      savedSort = localStorage.getItem(STORAGE_KEY);
    } catch {}
    const initialSort = isNoteSort(urlSort) ? urlSort : isNoteSort(savedSort) ? savedSort : "title";
    setSelection(initialSort);
    if (initialSort !== "title") void applySort(initialSort, false);
  }
}

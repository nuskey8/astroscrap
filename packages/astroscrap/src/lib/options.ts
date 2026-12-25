import { icons } from "lucide";
import * as brands from "simple-icons";

type LegacyHeaderItem =
  | { icon: keyof typeof icons; label: string; url: string }
  | { brand: keyof typeof brands; label: string; url: string }
  | { text: string; url?: string }
  | { component: string | URL }
  | { themeToggle: true };

export type HeaderItem =
  | Exclude<LegacyHeaderItem, { themeToggle: true }>
  | { type: "icon"; icon: keyof typeof icons; label: string; url: string }
  | { type: "brand"; brand: keyof typeof brands; label: string; url: string }
  | { type: "text"; text: string; url?: string }
  | { type: "component"; component: string | URL }
  | { type: "themeToggle" };

export interface ScrapOptions {
  baseDir?: string;
  title?: string | { text: string; component: string | URL };
  icon?: string;
  author?: string;
  lang?: string;
  search?: { placeholder?: string };
  sort?: boolean;
  header?: { items?: HeaderItem[] };
  styles?: string | URL;
  footer?: string | false | { component: string | URL };
}

export interface ResolvedScrapOptions {
  baseDir: string;
  title: string;
  icon?: string;
  titleComponent?: string | URL;
  author: string;
  lang: string;
  search: { placeholder: string };
  sort: boolean;
  headerItems: LegacyHeaderItem[];
  styles?: string | URL;
  footer?: ScrapOptions["footer"];
}

const INVALID_HEADER_ITEM = "Scrap: invalid header item.";

function isFileUrl(value: unknown): value is URL {
  return value instanceof URL && value.protocol === "file:";
}

function isComponentPath(value: unknown): value is string | URL {
  return (typeof value === "string" && value.trim() !== "") || isFileUrl(value);
}

function isLabel(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isHeaderUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    return ["http:", "https:", "mailto:"].includes(new URL(value, "https://example.com/").protocol);
  } catch {
    return false;
  }
}

function invalidHeaderItem(): never {
  throw new TypeError(INVALID_HEADER_ITEM);
}

function assertHeaderItem(item: unknown): asserts item is LegacyHeaderItem {
  if (!item || typeof item !== "object" || Array.isArray(item)) invalidHeaderItem();

  const value = item as Record<string, unknown>;
  const fields = ["icon", "brand", "text", "component"].filter((key) => key in value);
  if (fields.length !== 1) invalidHeaderItem();

  if ("icon" in value) {
    if (
      typeof value.icon !== "string" ||
      !Object.hasOwn(icons, value.icon) ||
      !isLabel(value.label) ||
      !isHeaderUrl(value.url)
    ) {
      invalidHeaderItem();
    }
    return;
  }

  if ("brand" in value) {
    if (
      typeof value.brand !== "string" ||
      !Object.hasOwn(brands, value.brand) ||
      !isLabel(value.label) ||
      !isHeaderUrl(value.url)
    ) {
      invalidHeaderItem();
    }
    return;
  }

  if ("text" in value) {
    if (!isLabel(value.text) || (value.url !== undefined && !isHeaderUrl(value.url))) {
      invalidHeaderItem();
    }
    return;
  }

  if (!("component" in value) || !isComponentPath(value.component)) invalidHeaderItem();
}

export function resolveOptions(options: ScrapOptions = {}): ResolvedScrapOptions {
  const baseDir = options.baseDir ?? "./scraps";
  if (typeof baseDir !== "string" || !baseDir.trim())
    throw new TypeError("Scrap: invalid baseDir.");
  const titleOption = options.title ?? "Astroscrap";
  const title = typeof titleOption === "string" ? titleOption : titleOption?.text;
  const titleComponent = typeof titleOption === "string" ? undefined : titleOption?.component;
  const author = options.author ?? "";
  const lang = options.lang ?? "en";
  const search = options.search ?? {};

  if (
    typeof title !== "string" ||
    !title.trim() ||
    (typeof titleOption !== "string" && !isComponentPath(titleComponent)) ||
    typeof author !== "string" ||
    typeof lang !== "string" ||
    !lang.trim() ||
    typeof search !== "object" ||
    Array.isArray(search) ||
    (search.placeholder !== undefined && typeof search.placeholder !== "string")
  ) {
    throw new TypeError("Scrap: invalid title, author, lang, or search.placeholder.");
  }

  const header = options.header ?? {};
  if (
    typeof header !== "object" ||
    Array.isArray(header) ||
    (header.items !== undefined && !Array.isArray(header.items))
  ) {
    throw new TypeError("Scrap: header.items must be an array.");
  }

  const headerItems = (header.items ?? []).map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) invalidHeaderItem();
    if (!("type" in item)) {
      assertHeaderItem(item);
      return item;
    }
    const { type, ...fields } = item;
    if (type === "themeToggle" && Object.keys(fields).length === 0)
      return { themeToggle: true } as const;
    if (!["icon", "brand", "text", "component"].includes(type) || !(type in fields)) {
      invalidHeaderItem();
    }
    assertHeaderItem(fields);
    return fields;
  });

  if (options.styles !== undefined && !isComponentPath(options.styles)) {
    throw new TypeError("Scrap: invalid styles path.");
  }
  if (options.icon !== undefined && (typeof options.icon !== "string" || !options.icon.trim())) {
    throw new TypeError("Scrap: invalid icon URL.");
  }

  const footer = options.footer;
  if (
    footer !== undefined &&
    footer !== false &&
    typeof footer !== "string" &&
    !(
      typeof footer === "object" &&
      footer !== null &&
      !Array.isArray(footer) &&
      isComponentPath(footer.component)
    )
  ) {
    throw new TypeError("Scrap: invalid footer.");
  }

  if (options.sort !== undefined && typeof options.sort !== "boolean") {
    throw new TypeError("Scrap: sort must be a boolean.");
  }

  return {
    baseDir,
    title,
    icon: options.icon,
    titleComponent,
    author,
    lang,
    search: { placeholder: search.placeholder ?? "Search notes..." },
    sort: options.sort ?? true,
    headerItems,
    styles: options.styles,
    footer,
  };
}

declare module "virtual:scrap-config" {
  import type { AstroComponentFactory } from "astro/runtime/server/index.js";
  import type { IconNode } from "lucide";

  export type HeaderItem =
    | { themeToggle: true }
    | { component: AstroComponentFactory }
    | { icon: IconNode; label: string; url: string }
    | { brand: string; label: string; url: string }
    | { text: string; url?: string };

  export const Title: AstroComponentFactory | null;
  export const Footer: AstroComponentFactory | null;
  export const HeaderItems: HeaderItem[];

  const site: {
    title: string;
    icon?: string;
    hasPublicFavicon: boolean;
    themeToggle: boolean;
    author: string;
    lang: string;
    search: { placeholder: string };
    sort: boolean;
    footer: string | false | null;
  };
  export default site;
}

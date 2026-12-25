import { icons } from "lucide";
import * as brands from "simple-icons";
import type { ResolvedScrapOptions } from "./options";
import { resolveProjectPath } from "./paths";

export const VIRTUAL_CONFIG_ID = "virtual:scrap-config";
export const RESOLVED_VIRTUAL_CONFIG_ID = `\0${VIRTUAL_CONFIG_ID}`;

export function renderVirtualConfig(
  options: ResolvedScrapOptions,
  root: URL,
  hasPublicFavicon = false,
): string {
  const imports: string[] = [];

  const title = options.titleComponent
    ? `import Title from ${JSON.stringify(resolveProjectPath(options.titleComponent, root))}; export { Title };`
    : "export const Title = null;";

  if (options.styles) {
    imports.push(`import ${JSON.stringify(resolveProjectPath(options.styles, root))};`);
  }

  const footer = options.footer;
  if (footer && typeof footer === "object") {
    imports.push(
      `import Footer from ${JSON.stringify(resolveProjectPath(footer.component, root))}; export { Footer };`,
    );
  } else {
    imports.push("export const Footer = null;");
  }

  const headerItems = options.headerItems.map((item, index) => {
    if ("component" in item) {
      imports.push(
        `import HeaderItem${index} from ${JSON.stringify(resolveProjectPath(item.component, root))};`,
      );
      return `{ component: HeaderItem${index} }`;
    }
    if ("icon" in item) {
      return JSON.stringify({ icon: icons[item.icon], label: item.label, url: item.url });
    }
    if ("brand" in item) {
      return JSON.stringify({ brand: brands[item.brand].path, label: item.label, url: item.url });
    }
    return JSON.stringify(item);
  });

  const site = {
    title: options.title,
    icon: options.icon,
    hasPublicFavicon,
    themeToggle: options.headerItems.some((item) => "themeToggle" in item),
    author: options.author,
    lang: options.lang,
    search: { placeholder: options.search.placeholder },
    sort: options.sort,
    footer: typeof footer === "string" || footer === false ? footer : null,
  };

  return `${title} ${imports.join(" ")} export const HeaderItems = [${headerItems.join(",")}]; export default ${JSON.stringify(site)}`;
}

export function createVirtualConfigPlugin(
  options: ResolvedScrapOptions,
  root: URL,
  hasPublicFavicon = false,
) {
  return {
    name: "scrap-config",
    resolveId(source: string) {
      return source === VIRTUAL_CONFIG_ID ? RESOLVED_VIRTUAL_CONFIG_ID : undefined;
    },
    load(source: string) {
      return source === RESOLVED_VIRTUAL_CONFIG_ID
        ? renderVirtualConfig(options, root, hasPublicFavicon)
        : undefined;
    },
  };
}

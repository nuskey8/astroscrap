import { render } from "pele";
import type { RemarkPlugin } from "@astrojs/markdown-remark";
import { visit } from "unist-util-visit";

export function renderMermaid(source: string, id: string): string | undefined {
  try {
    return render(source, {
      idPrefix: id,
      responsive: true,
      fontFamily:
        'Inter, "Helvetica Neue", Arial, "Hiragino Kaku Gothic ProN", "Hiragino Sans", Meiryo, sans-serif',
    }).svg;
  } catch {
    return undefined;
  }
}

const remarkMermaid: RemarkPlugin<[]> = () => (tree) => {
  let index = 0;
  visit(tree, "code", (node, position, parent) => {
    if (node.lang !== "mermaid" || position === undefined || !parent) return;
    const svg = renderMermaid(node.value, `mermaid-${index++}`);
    if (svg)
      parent.children[position] = { type: "html", value: `<div class="mermaid">${svg}</div>` };
  });
};

export default remarkMermaid;

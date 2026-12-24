const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const FIELD_PATTERN = /^(title|slug)\s*:\s*(.*)$/;

function parseYamlScalar(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return (
      trimmed
        .slice(1, -1)
        .replace(/\\(["\\])/g, "$1")
        .trim() || undefined
    );
  }

  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/''/g, "'").trim() || undefined;
  }

  const unquoted = trimmed.replace(/\s+#.*$/, "").trim();
  return unquoted || undefined;
}

export function parseNoteFrontmatter(source: string): { title?: string; slug?: string } {
  const match = FRONTMATTER_PATTERN.exec(source);
  if (!match) return {};

  const result: { title?: string; slug?: string } = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = FIELD_PATTERN.exec(line);
    if (!field) continue;
    const value = parseYamlScalar(field[2]);
    if (value !== undefined) {
      result[field[1] as "title" | "slug"] = value;
    }
  }
  return result;
}

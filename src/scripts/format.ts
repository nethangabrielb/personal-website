export const formats = {
  bold: "Bold", italic: "Italic", heading: "Heading", link: "Link",
  list: "List", quote: "Quote", code: "Inline code", block: "Code block",
  table: "Table", math: "Inline math", equation: "Equation",
} as const;

export type Format = keyof typeof formats;
interface Edit { text: string; start: number; end: number; from?: number; to?: number }

// Selection offsets are relative to the replacement, not the entire article.
export function format(value: string, from: number, to: number, action: Format): Edit {
  const before = value.slice(0, from);
  const after = value.slice(to);
  const selected = value.slice(from, to);
  const wrap = (left: string, content: string, right = left) => ({
    text: left + content + right, start: left.length, end: left.length + content.length,
  });
  const ticks = () => Math.max(0, ...Array.from(selected.matchAll(/`+/g), match => match[0].length)) + 1;

  if (action === "block" || action === "equation" || action === "table") {
    const prefix = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const suffix = !after || after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
    if (action === "table") {
      const heading = selected.trim().replaceAll("|", "\\|").replaceAll("\n", " ") || "Column";
      return wrap(`${prefix}| `, heading, ` | Value |\n| --- | ---: |\n| Item | 1 |${suffix}`);
    }
    const fence = action === "equation" ? "$$" : "`".repeat(Math.max(3, ticks()));
    const language = action === "block" ? "text" : "";
    return wrap(`${prefix}${fence}${language}\n`, selected || (action === "block" ? "code" : "E = mc^2"),
      `${selected.endsWith("\n") ? "" : "\n"}${fence}${suffix}`);
  }
  if (action === "link") return wrap(`[${selected || "link text"}](`, "https://", ")");
  if (action === "heading" || action === "list" || action === "quote") {
    const marker = { heading: "## ", list: "- ", quote: "> " }[action];
    const start = before.lastIndexOf("\n") + 1;
    const lines = (value.slice(start, to) || formats[action]).split("\n");
    const remove = lines.every(line => !line || line.startsWith(marker));
    const text = lines.map(line => !line ? "" : remove ? line.slice(marker.length) : marker + line).join("\n");
    return { text, from: start, start: remove ? 0 : marker.length, end: text.length };
  }
  const marker = action === "code" ? "`".repeat(ticks()) : { bold: "**", italic: "*", math: "$" }[action];
  const alreadyWrapped = before.endsWith(marker) && after.startsWith(marker);
  const boldOnly = action === "italic" && before.endsWith("**") && !before.endsWith("***");
  if (selected && alreadyWrapped && !boldOnly) {
    return { text: selected, start: 0, end: selected.length, from: from - marker.length, to: to + marker.length };
  }
  const pad = action === "code" && (selected.startsWith("`") || selected.endsWith("`")) ? " " : "";
  const example = action === "code" ? "code" : action === "math" ? "x^2" : "text";
  return wrap(marker + pad, selected || example, pad + marker);
}

export const formats = {
  bold: "Bold", italic: "Italic", heading: "Heading", link: "Link",
  list: "List", quote: "Quote", code: "Inline code", block: "Code block",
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
  const ticks = Math.max(0, ...Array.from(selected.matchAll(/`+/g), match => match[0].length)) + 1;

  if (action === "block") {
    const fence = "`".repeat(Math.max(3, ticks));
    const prefix = !before || before.endsWith("\n") ? "" : "\n\n";
    const suffix = !after || after.startsWith("\n") ? "" : "\n\n";
    return wrap(`${prefix}${fence}text\n`, selected || "code", `${selected.endsWith("\n") ? "" : "\n"}${fence}${suffix}`);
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
  const marker = action === "bold" ? "**" : action === "italic" ? "*" : "`".repeat(ticks);
  const alreadyWrapped = before.endsWith(marker) && after.startsWith(marker);
  const boldOnly = action === "italic" && before.endsWith("**") && !before.endsWith("***");
  if (selected && alreadyWrapped && !boldOnly) {
    return { text: selected, start: 0, end: selected.length, from: from - marker.length, to: to + marker.length };
  }
  const pad = action === "code" && (selected.startsWith("`") || selected.endsWith("`")) ? " " : "";
  return wrap(marker + pad, selected || (action === "code" ? "code" : "text"), pad + marker);
}

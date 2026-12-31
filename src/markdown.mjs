import { satteri } from "@astrojs/markdown-satteri";
import katex from "katex";

function equation(value, displayMode) {
  const html = katex.renderToString(value, {
    displayMode, throwOnError: false, trust: false, maxSize: 20, errorColor: "#4A5070",
  });
  return { type: "html", value: html };
}

export const markdown = {
  shikiConfig: { theme: "github-dark" },
  processor: satteri({
    features: { gfm: true, math: true, definitionList: true, subscript: true, superscript: true },
    mdastPlugins: [{
      name: "article-equations",
      options: { position: true },
      inlineMath(node, ctx) {
        const { start, end } = node.position;
        const display = ctx.source.startsWith("$$", start.offset);
        // A second price, as in "$5 and $10", isn't a closing math delimiter.
        if (!display && /^\d/.test(node.value) && /\d/.test(ctx.source[end.offset])) {
          return { type: "text", value: ctx.source.slice(start.offset, end.offset) };
        }

        const rendered = equation(node.value, display);
        // Astro derives the contents links from text nodes, ignoring raw HTML.
        // Keep the TeX label there without duplicating the accessible MathML.
        for (let parent = ctx.parent(node); parent; parent = ctx.parent(parent)) {
          if (parent.type !== "heading") continue;
          ctx.replaceNode(node, [
            rendered, { type: "html", value: "<span hidden>" },
            { type: "text", value: node.value }, { type: "html", value: "</span>" },
          ]);
          return;
        }
        return rendered;
      },
      math: node => equation(node.value, true),
      code(node) {
        if (node.lang === "math") return equation(node.value, true);
      },
    }],
    hastPlugins: [{
      name: "scrollable-tables",
      element: {
        filter: ["table"],
        visit(node, ctx) {
          ctx.wrapNode(node, { type: "element", tagName: "div", properties: { className: ["table-scroll"], tabIndex: 0 }, children: [] });
        },
      },
    }],
  }),
};

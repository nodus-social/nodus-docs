/**
 * Remark plugin that compiles fenced ```mermaid blocks into deterministic inline
 * SVG at build time using `scripts/diagrams/index.ts` (zero browser Mermaid JS).
 */

import { renderDiagram } from "../scripts/diagrams/index.ts";

function walk(node, filePath) {
  if (!node || !Array.isArray(node.children)) return;
  for (let i = 0; i < node.children.length; i += 1) {
    const child = node.children[i];
    if (child && child.type === "code" && child.lang === "mermaid") {
      const lines = ["```mermaid", ...String(child.value ?? "").split("\n"), "```"];
      const rendered = renderDiagram(lines);
      if (!rendered.ok) {
        const detail = rendered.issues.map((x) => `${x.code}@L${x.line}`).join(", ");
        throw new Error(`Mermaid diagram failed in ${filePath}: ${detail}`);
      }
      node.children[i] = {
        type: "html",
        value: `<div class="nodus-diagram">${rendered.svg}</div>`,
      };
    } else {
      walk(child, filePath);
    }
  }
}

export function remarkMermaidSvg() {
  return (tree, file) => {
    walk(tree, file?.path ?? "<markdown>");
  };
}

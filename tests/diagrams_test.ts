import { assertEquals } from "./assert.ts";
import { renderDiagram } from "../scripts/diagrams/index.ts";
import { layout } from "../scripts/diagrams/layout.ts";
import { parseDiagram } from "../scripts/diagrams/parse.ts";

async function collectMarkdown(dir: string, out: string[]): Promise<void> {
  for await (const entry of Deno.readDir(dir)) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory) {
      await collectMarkdown(full, out);
    } else if (entry.isFile && (entry.name.endsWith(".md") || entry.name.endsWith(".mdx"))) {
      out.push(full);
    }
  }
}

Deno.test("diagrams: compiles flowchart, sequenceDiagram, and stateDiagram-v2 deterministically", () => {
  const samples = [
    ["```mermaid", "flowchart LR", '  A["Start"] --> B["End"]', "```"],
    [
      "```mermaid",
      "sequenceDiagram",
      "  participant C as Client",
      "  participant S as Server",
      "  C->>S: ping",
      "  S-->>C: pong",
      "```",
    ],
    [
      "```mermaid",
      "stateDiagram-v2",
      "  [*] --> idle",
      "  idle --> running: start",
      "  running --> [*]",
      "```",
    ],
  ];

  for (const lines of samples) {
    const first = renderDiagram(lines);
    const second = renderDiagram(lines);
    assertEquals(first.ok, true);
    assertEquals(second.ok, true);
    if (first.ok && second.ok) {
      assertEquals(first.svg.includes("<svg"), true);
      assertEquals(first.svg, second.svg);
    }
  }
});

Deno.test("diagrams: all Mermaid blocks in src/content/docs compile cleanly", async () => {
  const files: string[] = [];
  await collectMarkdown("src/content/docs", files);
  files.sort();
  let count = 0;

  const fenceRe = /```mermaid\r?\n([\s\S]*?)```/g;
  for (const file of files) {
    const text = await Deno.readTextFile(file);
    for (const match of text.matchAll(fenceRe)) {
      count += 1;
      const body = (match[1] ?? "").split(/\r?\n/).filter((l, i, arr) =>
        !(i === arr.length - 1 && l === "")
      );
      const parsed = parseDiagram(body);
      assertEquals(parsed.ok, true, `failed to parse diagram in ${file}`);
      if (!parsed.ok) continue;

      const l = layout(parsed.diagram);
      assertEquals(l.width <= 1800, true, `${file} width=${l.width} > 1800`);
      assertEquals(l.height <= 1400, true, `${file} height=${l.height} > 1400`);

      const rendered = renderDiagram(["```mermaid", ...body, "```"]);
      assertEquals(rendered.ok, true, `failed to render SVG in ${file}`);
      if (rendered.ok) {
        for (const fsMatch of rendered.svg.matchAll(/font-size="(\d+)"/g)) {
          const fs = Number(fsMatch[1]);
          assertEquals(fs >= 13, true, `${file} font-size=${fs} < 13`);
        }
        const minWMatch = /min-width:(\d+)px/.exec(rendered.svg);
        assertEquals(minWMatch !== null, true, `${file} missing min-width floor`);
        if (minWMatch !== null) {
          const minW = Number(minWMatch[1]);
          const minRenderedFont = 13 * (minW / l.width);
          assertEquals(
            minRenderedFont >= 12,
            true,
            `${file} min rendered font=${minRenderedFont.toFixed(2)}px < 12px`,
          );
        }
      }
    }
  }

  assertEquals(count >= 5, true, `expected at least 5 Mermaid diagrams across MDX, got ${count}`);
});

Deno.test("diagrams: rejects unsupported diagram kinds with diagnostic code", () => {
  const res = renderDiagram(["```mermaid", "gantt", "  title Bad", "```"]);
  assertEquals(res.ok, false);
});

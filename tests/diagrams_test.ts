import { assertEquals } from "./assert.ts";
import { fenceBody, isMermaidFence, renderDiagram } from "../scripts/diagrams/index.ts";
import { layout, wrapLabel } from "../scripts/diagrams/layout.ts";
import { parseDiagram } from "../scripts/diagrams/parse.ts";
import { loadSite } from "../scripts/protocol/load.ts";
import { splitProse } from "../scripts/emit/prose.ts";
import { readProtocolSources } from "../scripts/util/fs.ts";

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

Deno.test("diagrams: parses colon inside quoted flowchart labels, strips quotes, wraps lines, and handles back-edges", () => {
  const src = [
    "```mermaid",
    "flowchart LR",
    '  W1["Week 1: core-types + sim-domain + bot_sim"] --> W2["Week 2: net-protocol + server-bin (SQLite)"]',
    '  W2 -->|"verify"| W1',
    "```",
  ];
  const parsed = parseDiagram(fenceBody(src));
  assertEquals(parsed.ok, true);
  if (!parsed.ok) return;
  assertEquals(parsed.diagram.nodes.length, 2);
  assertEquals(parsed.diagram.nodes[0]?.label, "Week 1: core-types + sim-domain + bot_sim");
  assertEquals(parsed.diagram.nodes[1]?.label, "Week 2: net-protocol + server-bin (SQLite)");
  assertEquals(parsed.diagram.edges[1]?.label, "verify");
  assertEquals(
    wrapLabel("Day-1 Frontier Reclamation Pool", 18),
    "Day-1 Frontier\nReclamation Pool",
  );

  const laid = layout(parsed.diagram);
  assertEquals(laid.strokes.filter((s) => s.head !== "none").length, 2);
});

Deno.test("diagrams: all specification diagrams satisfy geometric quality invariants", async () => {
  const sources = await readProtocolSources(".");
  const protocol = loadSite(sources);
  let count = 0;

  for (const doc of protocol.documents) {
    for (const sec of doc.sections) {
      for (const block of splitProse(sec.body)) {
        if (block.kind !== "literal" || !isMermaidFence(block.lines)) continue;
        count += 1;
        const parsed = parseDiagram(fenceBody(block.lines));
        assertEquals(parsed.ok, true, `failed to parse diagram in ${doc.file}#${sec.name}`);
        if (!parsed.ok) continue;

        const d = parsed.diagram;
        const l = layout(d);
        assertEquals(l.width <= 1800, true, `${doc.file}#${sec.name} width=${l.width} > 1800`);
        assertEquals(l.height <= 1400, true, `${doc.file}#${sec.name} height=${l.height} > 1400`);

        const expectedHeads = d.kind === "sequence"
          ? d.items.filter((x) => x.kind === "message").length
          : d.edges.length;
        assertEquals(
          l.strokes.filter((s) => s.head !== "none").length,
          expectedHeads,
          `arrowhead count mismatch in ${doc.file}#${sec.name}`,
        );

        for (const f of l.figures) {
          assertEquals(
            f.label.startsWith('"') || f.label.endsWith('"'),
            false,
            `literal quote in figure label "${f.label}" in ${doc.file}#${sec.name}`,
          );
          assertEquals(
            f.box.x >= 0 && f.box.y >= 0 && f.box.x + f.box.w <= l.width &&
              f.box.y + f.box.h <= l.height,
            true,
            `figure out of bounds in ${doc.file}#${sec.name}`,
          );
        }

        for (const s of l.strokes) {
          assertEquals(
            s.x1 >= 0 && s.x2 >= 0 && s.y1 >= 0 && s.y2 >= 0 &&
              s.x1 <= l.width && s.x2 <= l.width && s.y1 <= l.height && s.y2 <= l.height,
            true,
            `stroke out of bounds in ${doc.file}#${sec.name}`,
          );
          for (const f of l.figures) {
            const b = f.box;
            if (s.y1 === s.y2) {
              const lx = Math.min(s.x1, s.x2);
              const rx = Math.max(s.x1, s.x2);
              assertEquals(
                s.y1 > b.y + 2 && s.y1 < b.y + b.h - 2 && rx > b.x + 2 && lx < b.x + b.w - 2,
                false,
                `horizontal stroke crosses box in ${doc.file}#${sec.name}`,
              );
            } else if (s.x1 === s.x2) {
              const ty = Math.min(s.y1, s.y2);
              const by = Math.max(s.y1, s.y2);
              assertEquals(
                s.x1 > b.x + 2 && s.x1 < b.x + b.w - 2 && by > b.y + 2 && ty < b.y + b.h - 2,
                false,
                `vertical stroke crosses box in ${doc.file}#${sec.name}`,
              );
            }
          }
        }

        const capBoxes = l.captions.map((c) => {
          const w = c.text.length * 7;
          const x = c.anchor === "middle" ? c.x - w / 2 : c.anchor === "end" ? c.x - w : c.x;
          return { x, y: c.y - 11, w, h: 14, text: c.text };
        });
        for (let i = 0; i < capBoxes.length; i += 1) {
          const a = capBoxes[i]!;
          assertEquals(
            a.text.startsWith('"') || a.text.endsWith('"'),
            false,
            `literal quote in caption "${a.text}" in ${doc.file}#${sec.name}`,
          );
          assertEquals(
            a.x >= 0 && a.y >= 0 && a.x + a.w <= l.width && a.y + a.h <= l.height,
            true,
            `caption "${a.text}" out of bounds in ${doc.file}#${sec.name}`,
          );
          for (let j = i + 1; j < capBoxes.length; j += 1) {
            const b = capBoxes[j]!;
            assertEquals(
              a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
              false,
              `caption "${a.text}" overlaps "${b.text}" in ${doc.file}#${sec.name}`,
            );
          }
          for (const f of l.figures) {
            const b = f.box;
            assertEquals(
              a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
              false,
              `caption "${a.text}" overlaps box "${f.label}" in ${doc.file}#${sec.name}`,
            );
          }
        }
      }
    }
  }
  assertEquals(count >= 5, true, `expected at least 5 compiled diagrams, got ${count}`);
});

Deno.test("diagrams: rejects unsupported diagram kinds with diagnostic code", () => {
  const res = renderDiagram(["```mermaid", "gantt", "  title Bad", "```"]);
  assertEquals(res.ok, false);
  if (!res.ok) {
    assertEquals(res.issues[0]?.code, "diagram-unknown-kind");
  }
});

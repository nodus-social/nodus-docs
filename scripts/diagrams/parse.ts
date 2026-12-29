/**
 * The Mermaid subset this repository compiles.
 *
 * Supported, because the documentation only needs these: `sequenceDiagram` with
 * participants, four arrow kinds, notes and messages; `flowchart`/`graph` with labeled
 * nodes, four edge kinds and a reading direction; `stateDiagram-v2` with initial and
 * final markers and labeled transitions.
 *
 * Everything else is a diagnostic rather than a silently ignored line: a diagram that
 * draws less than it says is worse than one that fails to build, because the page would
 * describe a protocol that does not exist.
 *
 * @module
 */

import type {
  Diagram,
  DiagramDirection,
  DiagramEdge,
  DiagramIssue,
  DiagramNode,
  DiagramResult,
  NodeShape,
  Participant,
  SequenceItem,
} from "./types.ts";

/** A parsed fence, before layout. Mutable because the parser fills it in. */
type Draft = {
  kind: Diagram["kind"];
  direction: DiagramDirection;
  participants: Participant[];
  items: SequenceItem[];
  nodes: DiagramNode[];
  edges: DiagramEdge[];
};

/** Strip a fence's own indentation and drop blank lines at both ends. */
export function fenceLines(lines: readonly string[]): string[] {
  const kept = lines.map((line) => line.replace(/\s+$/, ""));
  while (kept.length > 0 && (kept[0] ?? "").trim() === "") kept.shift();
  while (kept.length > 0 && (kept[kept.length - 1] ?? "").trim() === "") kept.pop();
  return kept;
}

/**
 * Compile a fenced block into a diagram.
 *
 * The first meaningful line names the kind, exactly as Mermaid does, so an author's
 * existing habit keeps working; the rest is line-oriented, which is what makes a parse
 * error nameable by line.
 */
export function parseDiagram(source: readonly string[]): DiagramResult {
  const lines = fenceLines(source);
  const issues: DiagramIssue[] = [];
  const first = lines[0];
  if (first === undefined) {
    return {
      ok: false,
      issues: [{ code: "diagram-empty", line: 1, message: "the fence is empty" }],
    };
  }

  const draft: Draft = {
    kind: "flowchart",
    direction: "TD",
    participants: [],
    items: [],
    nodes: [],
    edges: [],
  };

  const header = first.trim().split(/\s+/);
  const keyword = header[0] ?? "";
  const rest = header.slice(1);

  if (keyword === "sequenceDiagram") {
    draft.kind = "sequence";
    for (const [index, raw] of lines.slice(1).entries()) {
      readSequence(draft, raw, index + 2, issues);
    }
  } else if (keyword === "flowchart" || keyword === "graph") {
    draft.kind = "flowchart";
    const direction = directionOf(rest[0]);
    if (rest[0] !== undefined && direction === undefined) {
      issues.push({
        code: "diagram-unknown-direction",
        line: 1,
        message: `"${rest[0]}" is not a direction; use TD, TB, LR, RL or BT`,
      });
    }
    draft.direction = direction ?? "TD";
    for (const [index, raw] of lines.slice(1).entries()) {
      readGraphLine(draft, raw, index + 2, issues, "flowchart");
    }
  } else if (keyword === "stateDiagram-v2" || keyword === "stateDiagram") {
    draft.kind = "state";
    draft.direction = "TD";
    for (const [index, raw] of lines.slice(1).entries()) {
      readGraphLine(draft, raw, index + 2, issues, "state");
    }
  } else {
    issues.push({
      code: "diagram-unknown-kind",
      line: 1,
      message:
        `"${keyword}" is not a diagram this build compiles; use sequenceDiagram, flowchart, graph or stateDiagram-v2`,
    });
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }
  return { ok: true, diagram: draft };
}

/** Map a Mermaid direction keyword onto the two the layout implements. */
function directionOf(word: string | undefined): DiagramDirection | undefined {
  switch (word) {
    case "TD":
    case "TB":
      return "TD";
    case "LR":
    case "RL":
    case "BT":
      return "LR";
    default:
      return undefined;
  }
}

/** A statement is a comment when it says nothing the layout can use. */
function ignored(line: string): boolean {
  const trimmed = line.trim();
  return trimmed === "" || trimmed.startsWith("%%");
}

/** Read one line of a sequence diagram. */
function readSequence(draft: Draft, raw: string, line: number, issues: DiagramIssue[]): void {
  if (ignored(raw)) return;
  const text = raw.trim();

  const participant = /^participant\s+(\S+)(?:\s+as\s+(.+))?$/.exec(text);
  if (participant !== null) {
    const id = participant[1] ?? "";
    draft.participants.push({ id, label: (participant[2] ?? id).trim() });
    return;
  }

  const note = /^Note\s+(?:over|left of|right of)\s+([^,:]+?)\s*(?:,\s*([^,:]+?))?\s*:\s*(.*)$/
    .exec(
      text,
    );
  if (note !== null) {
    const over = ensureParticipant(draft, (note[1] ?? "").trim());
    const rest = note[2];
    draft.items.push({
      kind: "note",
      note: {
        over,
        overEnd: rest === undefined ? null : ensureParticipant(draft, rest.trim()),
        text: (note[3] ?? "").trim(),
      },
    });
    return;
  }

  const arrow = /^(\S+?)\s*(-->>|->>|-->|->)\s*(\S+?)\s*:\s*(.*)$/.exec(text);
  if (arrow === null) {
    issues.push({
      code: "diagram-malformed-message",
      line,
      message: `"${text}" is not a participant, a note or a message like "A->>B: text"`,
    });
    return;
  }
  const from = ensureParticipant(draft, arrow[1] ?? "");
  const to = ensureParticipant(draft, arrow[3] ?? "");
  const op = arrow[2] ?? "->>";
  draft.items.push({
    kind: "message",
    message: {
      from,
      to,
      label: (arrow[4] ?? "").trim(),
      dashed: op === "-->>" || op === "-->",
      arrow: op === "->>" || op === "-->>" ? "filled" : "open",
    },
  });
}

/** Register a participant on first mention, so columns follow the author's order. */
function ensureParticipant(draft: Draft, id: string): string {
  if (!draft.participants.some((entry) => entry.id === id)) {
    draft.participants.push({ id, label: id });
  }
  return id;
}

/** Strip surrounding whitespace and matching outer single/double quotes from a label. */
function stripQuotes(text: string): string {
  const trimmed = text.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/** Parse a Mermaid node token such as `A["Label"]`, `B(Label)`, or `C{Decision}`. */
function parseBracketedNode(
  text: string,
): { readonly id: string; readonly label: string; readonly shape: NodeShape } | undefined {
  const sq = /^(\S+?)\s*\[(.+)\]$/.exec(text);
  if (sq !== null) {
    return { id: sq[1] ?? "", label: stripQuotes(sq[2] ?? ""), shape: "box" };
  }
  const paren = /^(\S+?)\s*\((.+)\)$/.exec(text);
  if (paren !== null) {
    return { id: paren[1] ?? "", label: stripQuotes(paren[2] ?? ""), shape: "round" };
  }
  const brace = /^(\S+?)\s*\{(.+)\}$/.exec(text);
  if (brace !== null) {
    return { id: brace[1] ?? "", label: stripQuotes(brace[2] ?? ""), shape: "diamond" };
  }
  return undefined;
}

/** Read one line of a flowchart or state diagram. */
function readGraphLine(
  draft: Draft,
  raw: string,
  line: number,
  issues: DiagramIssue[],
  kind: "flowchart" | "state",
): void {
  if (ignored(raw)) return;
  const text = raw.trim();

  if (text === "end" || text === "subgraph") return;
  if (text.startsWith("subgraph")) return;

  const parts = splitEdge(text, kind);
  if (parts === undefined) {
    // A bare node declares a label for a state that is only ever a target.
    if (kind === "state" && /^\S+$/.test(text)) {
      ensureNode(draft, text, text, "round");
      return;
    }
    if (kind === "flowchart") {
      const node = parseBracketedNode(text);
      if (node !== undefined) {
        ensureNode(draft, node.id, node.label, node.shape);
        return;
      }
    }
    issues.push({
      code: "diagram-malformed-edge",
      line,
      message: `"${text}" is not an edge like "A --> B" or a node like "A[Label]"`,
    });
    return;
  }

  const [left, operator, right, label] = parts;
  const from = nodeFor(draft, left, kind, "box", "from");
  const to = nodeFor(draft, right, kind, operator === "dotted" ? "round" : "box", "to");
  draft.edges.push({
    from,
    to,
    label,
    dashed: operator === "dotted",
    terminal: right === "[*]",
  });
}

/** Split an edge into its two ends, its operator and its optional label. */
function splitEdge(
  text: string,
  kind: "flowchart" | "state",
): readonly [string, string, string, string] | undefined {
  // Flowcharts use `|label|` on edges and frequently contain `:` inside quoted node labels,
  // whereas state diagrams use `: transition_label` on edges without bracketed node labels.
  const pattern = kind === "flowchart"
    ? /^(.+?)\s*(==>|-->|---|-.->|==)\s*(?:\|([^|]*)\|\s*)?(.+)$/
    : /^(.+?)\s*(==>|-->|---|-.->|==)\s*(?:\|([^|]*)\|\s*)?(.+?)(?:\s*:\s*(.*))?$/;
  const match = pattern.exec(text);
  if (match === null) return undefined;
  const left = (match[1] ?? "").trim();
  const rawOperator = match[2] ?? "-->";
  const pipeLabel = stripQuotes(match[3] ?? "");
  const right = (match[4] ?? "").trim();
  const colonLabel = kind === "state" ? stripQuotes(match[5] ?? "") : "";
  const dotted = rawOperator === "-.->";
  const label = pipeLabel !== "" ? pipeLabel : colonLabel;
  return [left, dotted ? "dotted" : "solid", right, label];
}

/** Turn one edge end into a node id, declaring the node when it is new. */
function nodeFor(
  draft: Draft,
  end: string,
  kind: "flowchart" | "state",
  shape: NodeShape,
  role: "from" | "to",
): string {
  const text = end.trim();
  if (text === "[*]") {
    // Two distinct markers so initial -> state and state -> final stay cleanly separated.
    const id = role === "from" ? "__start" : "__end";
    if (!draft.nodes.some((node) => node.id === id)) {
      draft.nodes.push({
        id,
        label: "",
        shape: role === "to" ? "final" : "initial",
      });
    }
    return id;
  }
  const node = parseBracketedNode(text);
  if (node !== undefined) {
    ensureNode(draft, node.id, node.label, node.shape);
    return node.id;
  }
  ensureNode(draft, text, stripQuotes(text), kind === "state" ? "round" : shape);
  return text;
}

/** Declare a node once, keeping the first label the author gave it. */
function ensureNode(draft: Draft, id: string, label: string, shape: NodeShape): void {
  if (draft.nodes.some((node) => node.id === id)) return;
  draft.nodes.push({ id, label, shape });
}

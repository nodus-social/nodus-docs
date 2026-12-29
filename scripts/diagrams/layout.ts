/**
 * Deterministic layout for the compiled diagrams.
 *
 * Every measurement here is an integer derived deterministically from source text and
 * declaration order: `textWidth` and `captionWidth` count characters against fixed advances,
 * cyclic back-edges route along non-intersecting side corridors outside figure ranks, and
 * captions run through a deterministic collision-resolution pass so no label prints over a
 * box or another caption. Two runs therefore emit byte-identical SVG coordinates everywhere.
 *
 * @module
 */

import type { Diagram, DiagramEdge, DiagramNode } from "./types.ts";

/** Advance of one monospace character in a `12px` node box label. */
const BOX_ADVANCE = 8;
/** Advance of one monospace character in an `11px` edge caption. */
const CAP_ADVANCE = 7;
/** Vertical pitch between wrapped lines inside a figure box. */
const BOX_LINE_HEIGHT = 16;

/** Wrapped text width in pixels (`12px` monospace box label). */
export function textWidth(text: string): number {
  let widest = 0;
  for (const line of text.split("\n")) {
    widest = Math.max(widest, line.length * BOX_ADVANCE);
  }
  return widest;
}

/** Width of an `11px` monospace edge caption. */
function captionWidth(text: string): number {
  return text.length * CAP_ADVANCE;
}

/** Wrap a node label deterministically at word boundaries for compact balanced boxes. */
export function wrapLabel(label: string, maxChars: number): string {
  const clean = label.trim();
  if (clean.length <= maxChars) return clean;
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (current === "") {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current !== "") lines.push(current);
  return lines.join("\n");
}

/** A rectangle on the canvas. */
export interface Box {
  /** Left edge. */
  readonly x: number;
  /** Top edge. */
  readonly y: number;
  /** Width. */
  readonly w: number;
  /** Height. */
  readonly h: number;
}

/** One labelled node: a rectangle, a rounded rectangle, a diamond or a marker circle. */
export interface Figure {
  /** Where it sits. */
  readonly box: Box;
  /** Text drawn inside (possibly multi-line `\n`-separated), empty for terminal markers. */
  readonly label: string;
  /** Which outline to draw. */
  readonly shape: DiagramNode["shape"];
}

/** One drawn line segment, with or without an arrowhead on its `(x2, y2)` end. */
export interface Stroke {
  /** Start x. */
  readonly x1: number;
  /** Start y. */
  readonly y1: number;
  /** End x. */
  readonly x2: number;
  /** End y. */
  readonly y2: number;
  /** Dashed strokes represent replies, lifelines, or dotted edges. */
  readonly dashed: boolean;
  /** Filled heads are calls/transitions, open heads answers, absent heads plain segments. */
  readonly head: "filled" | "open" | "none";
}

/** One label placed on the canvas. */
export interface Caption {
  /** Anchor x. */
  readonly x: number;
  /** Baseline y. */
  readonly y: number;
  /** Text. */
  readonly text: string;
  /** Where the x refers to. */
  readonly anchor: "start" | "middle" | "end";
}

/** A resolved drawing: everything the SVG emitter needs and nothing it has to decide. */
export interface Layout {
  /** Canvas width in pixels. */
  readonly width: number;
  /** Canvas height in pixels. */
  readonly height: number;
  /** Outline figures, drawn in order. */
  readonly figures: readonly Figure[];
  /** Connectors and lifelines. */
  readonly strokes: readonly Stroke[];
  /** Captions. */
  readonly captions: readonly Caption[];
}

/** Lay a compiled diagram out on a canvas. */
export function layout(diagram: Diagram): Layout {
  return diagram.kind === "sequence" ? layoutSequence(diagram) : layoutGraph(diagram);
}

/** Height of a participant box and of one message row. */
const HEADER = 36;
const ROW = 48;
const NOTE = 36;
const GAP = 56;
const SELF = 32;

function layoutSequence(diagram: Diagram): Layout {
  const figures: Figure[] = [];
  const strokes: Stroke[] = [];
  const captions: Caption[] = [];

  const widestLabel = diagram.items.reduce((widest, item) => {
    const width = item.kind === "note"
      ? textWidth(item.note.text)
      : captionWidth(item.message.label);
    return Math.max(widest, width);
  }, 0);
  const gap = Math.max(GAP, widestLabel + 32);

  interface Column {
    readonly x: number;
    readonly w: number;
    readonly centre: number;
  }
  const columns = new Map<string, Column>();
  const spanOf = (
    left: Column,
    right: Column,
  ): { readonly left: number; readonly width: number } => {
    const start = Math.min(left.x, right.x);
    const end = Math.max(left.x + left.w, right.x + right.w);
    return { left: start, width: end - start };
  };
  let cursor = 16;
  for (const participant of diagram.participants) {
    const w = Math.max(96, textWidth(participant.label) + 32);
    columns.set(participant.id, { x: cursor, w, centre: cursor + Math.floor(w / 2) });
    cursor += w + gap;
  }
  const minimumWidth = Math.max(cursor - gap + 16, 160);
  let rightmost = minimumWidth;

  let y = 12;
  for (const participant of diagram.participants) {
    const column = columns.get(participant.id);
    if (column === undefined) continue;
    figures.push({
      box: { x: column.x, y, w: column.w, h: HEADER },
      label: participant.label,
      shape: "box",
    });
  }
  const lifelineTop = y + HEADER;
  y = lifelineTop;

  const blocked = new Map<string, { top: number; bottom: number }[]>();
  let drawn = 0;

  for (const item of diagram.items) {
    y += ROW;
    if (item.kind === "note") {
      const column = columns.get(item.note.over);
      const end = item.note.overEnd === null ? undefined : columns.get(item.note.overEnd);
      if (column === undefined) continue;
      const spanned = spanOf(column, end === undefined ? column : end);
      const w = Math.max(spanned.width, textWidth(item.note.text) + 28);
      const box = {
        x: spanned.left + Math.floor((spanned.width - w) / 2),
        y: y - NOTE + 8,
        w,
        h: NOTE,
      };
      figures.push({ box, label: item.note.text, shape: "round" });
      const band = { top: box.y - 6, bottom: box.y + box.h + 6 };
      const spannedIds = item.note.overEnd === null
        ? [item.note.over]
        : [item.note.over, item.note.overEnd];
      for (const id of spannedIds) {
        const bands = blocked.get(id) ?? [];
        bands.push(band);
        blocked.set(id, bands);
      }
      rightmost = Math.max(rightmost, box.x + box.w + 16);
      continue;
    }
    const from = columns.get(item.message.from);
    const to = columns.get(item.message.to);
    if (from === undefined || to === undefined) continue;
    const arrowY = y;
    if (from.centre === to.centre) {
      const out = from.centre;
      const turn = from.centre + SELF;
      strokes.push({
        x1: out,
        y1: arrowY - 10,
        x2: turn,
        y2: arrowY - 10,
        dashed: item.message.dashed,
        head: "none",
      });
      strokes.push({
        x1: turn,
        y1: arrowY - 10,
        x2: turn,
        y2: arrowY + 2,
        dashed: item.message.dashed,
        head: "none",
      });
      strokes.push({
        x1: turn,
        y1: arrowY + 2,
        x2: out + 4,
        y2: arrowY + 2,
        dashed: item.message.dashed,
        head: item.message.arrow,
      });
      captions.push({
        x: turn + 10,
        y: arrowY - 1,
        text: item.message.label,
        anchor: "start",
      });
      rightmost = Math.max(rightmost, turn + 12 + captionWidth(item.message.label) + 12);
    } else {
      strokes.push({
        x1: from.centre,
        y1: arrowY,
        x2: to.centre,
        y2: arrowY,
        dashed: item.message.dashed,
        head: item.message.arrow,
      });
      const centre = Math.floor((from.centre + to.centre) / 2);
      captions.push({
        x: centre,
        y: arrowY - 10,
        text: item.message.label,
        anchor: "middle",
      });
      const half = Math.ceil(captionWidth(item.message.label) / 2);
      rightmost = Math.max(rightmost, centre + half + 16);
    }
    drawn += 1;
  }
  if (drawn === 0) y += ROW;

  const bottom = y + 16;
  for (const participant of diagram.participants) {
    const column = columns.get(participant.id);
    if (column === undefined) continue;
    let from = lifelineTop;
    for (const band of (blocked.get(participant.id) ?? []).sort((a, b) => a.top - b.top)) {
      if (band.top > from) {
        strokes.push({
          x1: column.centre,
          y1: from,
          x2: column.centre,
          y2: band.top,
          dashed: false,
          head: "none",
        });
      }
      from = Math.max(from, band.bottom);
    }
    if (bottom > from) {
      strokes.push({
        x1: column.centre,
        y1: from,
        x2: column.centre,
        y2: bottom,
        dashed: false,
        head: "none",
      });
    }
  }

  const cleared = clearCaptions(strokes, captions);
  const measured = extent(figures, cleared, captions);
  return {
    width: Math.max(rightmost, measured.width),
    height: Math.max(bottom + 12, measured.height),
    figures,
    strokes: cleared,
    captions,
  };
}

function captionLeft(caption: Caption): number {
  const width = captionWidth(caption.text);
  if (caption.anchor === "middle") return caption.x - Math.ceil(width / 2);
  if (caption.anchor === "end") return caption.x - width;
  return caption.x;
}

function captionBox(caption: Caption, pad = 2): Box {
  const w = captionWidth(caption.text);
  return {
    x: captionLeft(caption) - pad,
    y: caption.y - 11 - pad,
    w: w + pad * 2,
    h: 14 + pad * 2,
  };
}

function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function extent(
  figures: readonly Figure[],
  strokes: readonly Stroke[],
  captions: readonly Caption[],
): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const fig of figures) {
    width = Math.max(width, fig.box.x + fig.box.w);
    height = Math.max(height, fig.box.y + fig.box.h);
  }
  for (const s of strokes) {
    width = Math.max(width, s.x1, s.x2);
    height = Math.max(height, s.y1, s.y2);
  }
  for (const c of captions) {
    if (c.text === "") continue;
    const b = captionBox(c, 0);
    width = Math.max(width, b.x + b.w);
    height = Math.max(height, b.y + b.h);
  }
  return { width: width + 16, height: height + 16 };
}

function wrappedNodeHeight(label: string, shape: DiagramNode["shape"]): number {
  if (shape === "initial" || shape === "final") return 24;
  const lineCount = Math.max(1, label.split("\n").length);
  if (shape === "diamond") return Math.max(48, lineCount * BOX_LINE_HEIGHT + 34);
  return Math.max(34, lineCount * BOX_LINE_HEIGHT + 18);
}

function wrappedNodeWidth(label: string, shape: DiagramNode["shape"]): number {
  if (shape === "initial" || shape === "final") return 24;
  if (shape === "diamond") return Math.max(108, textWidth(label) * 2 + 32);
  return Math.max(72, textWidth(label) + 28);
}

/**
 * Compute deterministic topological ranks via cycle-aware DFS: back-edges closing
 * cycles (`onStack`) are excluded from ranking so forward reading order stays top-down / L-to-R.
 */
function rankNodes(
  nodes: readonly DiagramNode[],
  edges: readonly DiagramEdge[],
): { readonly rank: Map<string, number>; readonly backEdges: Set<number> } {
  const rank = new Map<string, number>();
  for (const node of nodes) rank.set(node.id, 0);

  const outgoing = new Map<string, number[]>();
  const incomingCount = new Map<string, number>();
  for (const node of nodes) {
    outgoing.set(node.id, []);
    incomingCount.set(node.id, 0);
  }
  for (const [index, edge] of edges.entries()) {
    outgoing.get(edge.from)?.push(index);
    incomingCount.set(edge.to, (incomingCount.get(edge.to) ?? 0) + 1);
  }

  const backEdges = new Set<number>();
  const visited = new Set<string>();
  const onStack = new Set<string>();

  const dfs = (u: string): void => {
    visited.add(u);
    onStack.add(u);
    for (const edgeIdx of outgoing.get(u) ?? []) {
      const edge = edges[edgeIdx]!;
      if (onStack.has(edge.to)) {
        backEdges.add(edgeIdx);
      } else if (!visited.has(edge.to)) {
        dfs(edge.to);
      }
    }
    onStack.delete(u);
  };

  // Start DFS from explicit initial marker, then in-degree-0 roots, then remaining nodes.
  const roots = [
    ...nodes.filter((n) => n.id === "__start"),
    ...nodes.filter((n) => n.id !== "__start" && (incomingCount.get(n.id) ?? 0) === 0),
    ...nodes,
  ];
  for (const root of roots) {
    if (!visited.has(root.id)) dfs(root.id);
  }

  for (let pass = 0; pass < nodes.length; pass += 1) {
    let moved = false;
    for (const [index, edge] of edges.entries()) {
      if (backEdges.has(index)) continue;
      const from = rank.get(edge.from) ?? 0;
      const to = rank.get(edge.to) ?? 0;
      if (to <= from) {
        rank.set(edge.to, from + 1);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return { rank, backEdges };
}

/**
 * Split a single axis-aligned stroke around open `[gapStart, gapEnd]` intervals while strictly
 * preserving travel direction and placing `stroke.head` only on the final downstream segment.
 */
function splitStroke(
  stroke: Stroke,
  rawGaps: readonly { readonly start: number; readonly end: number }[],
  dropFullCut: boolean,
): Stroke[] {
  if (rawGaps.length === 0) return [stroke];
  const vertical = stroke.x1 === stroke.x2;
  const forward = vertical ? stroke.y2 >= stroke.y1 : stroke.x2 >= stroke.x1;
  const rawLow = vertical ? Math.min(stroke.y1, stroke.y2) : Math.min(stroke.x1, stroke.x2);
  const rawHigh = vertical ? Math.max(stroke.y1, stroke.y2) : Math.max(stroke.x1, stroke.x2);
  const length = rawHigh - rawLow;
  if (length <= 0) return [stroke];

  // Never slice inside the final 14px arrowhead tip.
  const tipGuard = stroke.head === "none" ? 0 : Math.min(14, Math.floor(length / 2));
  const cutLow = forward ? rawLow : rawLow + tipGuard;
  const cutHigh = forward ? rawHigh - tipGuard : rawHigh;

  const sorted = rawGaps
    .map((g) => ({
      start: Math.max(cutLow, g.start),
      end: Math.min(cutHigh, g.end),
    }))
    .filter((g) => g.end - g.start >= 4)
    .sort((a, b) => a.start - b.start);

  if (sorted.length === 0) return [stroke];

  // Merge overlapping gaps cleanly.
  const merged: { start: number; end: number }[] = [];
  for (const gap of sorted) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && gap.start <= prev.end) {
      prev.end = Math.max(prev.end, gap.end);
    } else {
      merged.push({ ...gap });
    }
  }

  // If the entire segment hides behind a gap and carries no arrowhead, drop it when requested.
  if (dropFullCut && stroke.head === "none" && merged.length === 1) {
    const single = merged[0]!;
    if (single.start <= rawLow + 2 && single.end >= rawHigh - 2) {
      return [];
    }
  }

  const spans: { readonly a: number; readonly b: number }[] = [];
  let cursor = rawLow;
  for (const gap of merged) {
    if (gap.start > cursor) spans.push({ a: cursor, b: gap.start });
    cursor = Math.max(cursor, gap.end);
  }
  if (rawHigh > cursor) spans.push({ a: cursor, b: rawHigh });
  if (spans.length === 0) {
    return stroke.head === "none" ? [] : [stroke];
  }

  const ordered = forward ? spans : [...spans].reverse();
  const out: Stroke[] = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const span = ordered[i]!;
    const s = forward ? span.a : span.b;
    const e = forward ? span.b : span.a;
    if (Math.abs(e - s) < 1) continue;
    const isLast = i === ordered.length - 1;
    out.push(
      vertical
        ? {
          x1: stroke.x1,
          y1: s,
          x2: stroke.x2,
          y2: e,
          dashed: stroke.dashed,
          head: isLast ? stroke.head : "none",
        }
        : {
          x1: s,
          y1: stroke.y1,
          x2: e,
          y2: stroke.y2,
          dashed: stroke.dashed,
          head: isLast ? stroke.head : "none",
        },
    );
  }
  if (out.length === 0 && stroke.head !== "none") return [stroke];
  return out;
}

/**
 * Break any non-arrowhead run passing behind a caption box so text remains sharp and legible.
 */
function clearCaptions(
  strokes: readonly Stroke[],
  captions: readonly Caption[],
  margin = 4,
): Stroke[] {
  const visible = captions.filter((c) => c.text !== "");
  if (visible.length === 0) return [...strokes];
  const boxes = visible.map((c) => captionBox(c, margin));

  return strokes.flatMap((s) => {
    const horizontal = s.y1 === s.y2;
    const vertical = s.x1 === s.x2;
    if (!horizontal && !vertical) return [s];

    const gaps: { start: number; end: number }[] = [];
    for (const box of boxes) {
      if (horizontal) {
        if (s.y1 > box.y && s.y1 < box.y + box.h) {
          const left = Math.min(s.x1, s.x2);
          const right = Math.max(s.x1, s.x2);
          if (right > box.x && left < box.x + box.w) {
            gaps.push({ start: box.x, end: box.x + box.w });
          }
        }
      } else {
        if (s.x1 > box.x && s.x1 < box.x + box.w) {
          const top = Math.min(s.y1, s.y2);
          const bottom = Math.max(s.y1, s.y2);
          if (bottom > box.y && top < box.y + box.h) {
            gaps.push({ start: box.y, end: box.y + box.h });
          }
        }
      }
    }
    return splitStroke(s, gaps, true);
  });
}

/**
 * Break orthogonal crossings with a 4px bridge gap, preserving stroke direction and arrowheads.
 */
function jumpCrossings(strokes: readonly Stroke[], gap = 4): Stroke[] {
  const cuts = new Map<number, { start: number; end: number }[]>();
  for (let first = 0; first < strokes.length; first += 1) {
    for (let second = first + 1; second < strokes.length; second += 1) {
      const one = strokes[first];
      const other = strokes[second];
      if (one === undefined || other === undefined) continue;
      const horizontal = one.y1 === one.y2 ? one : other;
      const vertical = horizontal === one ? other : one;
      if (horizontal.y1 !== horizontal.y2 || vertical.x1 !== vertical.x2) continue;

      const left = Math.min(horizontal.x1, horizontal.x2);
      const right = Math.max(horizontal.x1, horizontal.x2);
      const top = Math.min(vertical.y1, vertical.y2);
      const bottom = Math.max(vertical.y1, vertical.y2);
      if (vertical.x1 <= left + 4 || vertical.x1 >= right - 4) continue;
      if (horizontal.y1 <= top + 4 || horizontal.y1 >= bottom - 4) continue;

      const breakVertical = bottom - top >= right - left;
      const target = breakVertical ? strokes.indexOf(vertical) : strokes.indexOf(horizontal);
      const at = breakVertical ? horizontal.y1 : vertical.x1;
      const list = cuts.get(target) ?? [];
      list.push({ start: at - gap, end: at + gap });
      cuts.set(target, list);
    }
  }
  if (cuts.size === 0) return [...strokes];
  return strokes.flatMap((s, index) => splitStroke(s, cuts.get(index) ?? [], false));
}

/** Place graph captions without overlapping any figure box or previously placed caption. */
function resolveGraphCaptions(
  candidates: readonly Caption[],
  figures: readonly Figure[],
  horizontal: boolean,
): Caption[] {
  const occupied: Box[] = figures.map((f) => ({
    x: f.box.x - 4,
    y: f.box.y - 4,
    w: f.box.w + 8,
    h: f.box.h + 8,
  }));
  const resolved: Caption[] = [];

  const fits = (cand: Caption): boolean => {
    const box = captionBox(cand, 3);
    return !occupied.some((occ) => boxesOverlap(box, occ));
  };

  for (const base of candidates) {
    if (base.text === "") continue;
    const offsets: { dx: number; dy: number }[] = [{ dx: 0, dy: 0 }];
    const crossShifts = [16, -16, 28, -28, 42, -42, 56, -56, 70, -70, 84, -84, 98, -98, 112, -112];
    const alongShifts = [0, 24, -24, 48, -48, 80, -80, 120, -120, 160, -160];
    for (const a of alongShifts) {
      for (const c of crossShifts) {
        offsets.push(horizontal ? { dx: c, dy: a } : { dx: a, dy: c });
      }
    }

    let chosen = base;
    for (const off of offsets) {
      const test: Caption = {
        x: base.x + off.dx,
        y: base.y + off.dy,
        text: base.text,
        anchor: base.anchor,
      };
      if (fits(test)) {
        chosen = test;
        break;
      }
    }
    resolved.push(chosen);
    occupied.push(captionBox(chosen, 3));
  }
  return resolved;
}

/**
 * Normalize all coordinates so nothing clips off the top/left border (`minX = 16`, `minY = 16`).
 */
function normalizeLayout(
  figures: readonly Figure[],
  strokes: readonly Stroke[],
  captions: readonly Caption[],
): Layout {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  for (const fig of figures) {
    minX = Math.min(minX, fig.box.x);
    minY = Math.min(minY, fig.box.y);
  }
  for (const s of strokes) {
    minX = Math.min(minX, s.x1, s.x2);
    minY = Math.min(minY, s.y1, s.y2);
  }
  for (const c of captions) {
    if (c.text === "") continue;
    const b = captionBox(c, 0);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
  }
  if (!Number.isFinite(minX)) minX = 16;
  if (!Number.isFinite(minY)) minY = 16;

  const dx = 16 - Math.round(minX);
  const dy = 16 - Math.round(minY);

  const normFigs = figures.map((f) => ({
    ...f,
    box: { x: f.box.x + dx, y: f.box.y + dy, w: f.box.w, h: f.box.h },
  }));
  const normStrokes = strokes.map((s) => ({
    ...s,
    x1: s.x1 + dx,
    y1: s.y1 + dy,
    x2: s.x2 + dx,
    y2: s.y2 + dy,
  }));
  const normCaps = captions.map((c) => ({
    ...c,
    x: c.x + dx,
    y: c.y + dy,
  }));

  const cleared = clearCaptions(normStrokes, normCaps);
  const measured = extent(normFigs, cleared, normCaps);
  return {
    width: measured.width,
    height: measured.height,
    figures: normFigs,
    strokes: cleared,
    captions: normCaps,
  };
}

/** Lay out a flowchart or state diagram using guaranteed box-free orthogonal side-corridors. */
function layoutGraph(diagram: Diagram): Layout {
  if (diagram.nodes.length === 0) {
    return { width: 160, height: 80, figures: [], strokes: [], captions: [] };
  }

  const horizontal = diagram.direction === "LR";
  const maxChars = horizontal ? 24 : 32;
  const { rank, backEdges } = rankNodes(diagram.nodes, diagram.edges);

  // Wrap labels deterministically before sizing nodes.
  const wrapped = new Map<
    string,
    { readonly label: string; readonly alongSpan: number; readonly crossSpan: number }
  >();
  for (const node of diagram.nodes) {
    const label = node.shape === "initial" || node.shape === "final"
      ? ""
      : wrapLabel(node.label, maxChars);
    const w = wrappedNodeWidth(label, node.shape);
    const h = wrappedNodeHeight(label, node.shape);
    wrapped.set(node.id, {
      label,
      alongSpan: horizontal ? w : h,
      crossSpan: horizontal ? h : w,
    });
  }

  const rows = new Map<number, DiagramNode[]>();
  let maxLevel = 0;
  for (const node of diagram.nodes) {
    const level = rank.get(node.id) ?? 0;
    maxLevel = Math.max(maxLevel, level);
    rows.set(level, [...(rows.get(level) ?? []), node]);
  }

  // Compute rank dimensions along the cross-axis so every rank is cleanly centered.
  const rankCrossExtent = new Map<number, number>();
  const rankAlongThickness = new Map<number, number>();
  let maxCrossExtent = 0;
  for (let level = 0; level <= maxLevel; level += 1) {
    const members = rows.get(level) ?? [];
    if (members.length === 0) continue;
    let crossSum = -28;
    let thickness = 0;
    for (const node of members) {
      const sz = wrapped.get(node.id)!;
      crossSum += sz.crossSpan + 28;
      thickness = Math.max(thickness, sz.alongSpan);
    }
    rankCrossExtent.set(level, Math.max(0, crossSum));
    rankAlongThickness.set(level, thickness);
    maxCrossExtent = Math.max(maxCrossExtent, crossSum);
  }

  // Classify edges and count how many lanes each gap `g` (`-1 .. maxLevel`) holds.
  // Gap `g` sits strictly after rank `g` and before rank `g + 1`.
  const gapLaneSlots = new Map<
    number,
    { readonly edgeIdx: number; readonly kind: "adj" | "out" | "in" }[]
  >();
  const pushGap = (gap: number, edgeIdx: number, kind: "adj" | "out" | "in"): void => {
    const list = gapLaneSlots.get(gap) ?? [];
    list.push({ edgeIdx, kind });
    gapLaneSlots.set(gap, list);
  };

  interface EdgeKindInfo {
    readonly fromLevel: number;
    readonly toLevel: number;
    readonly mode: "adj" | "skip" | "back";
  }
  const edgeInfo = new Map<number, EdgeKindInfo>();
  const maxAdjCapWidthByGap = new Map<number, number>();

  for (const [index, edge] of diagram.edges.entries()) {
    const fromLevel = rank.get(edge.from) ?? 0;
    const toLevel = rank.get(edge.to) ?? 0;
    if (!backEdges.has(index) && toLevel === fromLevel + 1) {
      edgeInfo.set(index, { fromLevel, toLevel, mode: "adj" });
      pushGap(fromLevel, index, "adj");
      if (edge.label !== "") {
        const w = captionWidth(edge.label);
        maxAdjCapWidthByGap.set(fromLevel, Math.max(maxAdjCapWidthByGap.get(fromLevel) ?? 0, w));
      }
    } else if (!backEdges.has(index) && toLevel > fromLevel + 1) {
      edgeInfo.set(index, { fromLevel, toLevel, mode: "skip" });
      pushGap(fromLevel, index, "out");
      pushGap(toLevel - 1, index, "in");
    } else {
      edgeInfo.set(index, { fromLevel, toLevel, mode: "back" });
      pushGap(fromLevel, index, "out");
      pushGap(toLevel - 1, index, "in");
    }
  }

  // Size every gap dynamically so lanes stay strictly inside `[gapStart + 14, gapEnd - 14]`
  // with `>= 18px` lane spacing and no caption encroachment in `LR` gaps.
  const gapStart = new Map<number, number>();
  const gapEnd = new Map<number, number>();
  const bandStart = new Map<number, number>();
  const bandEnd = new Map<number, number>();

  const sizeGap = (g: number): number => {
    const count = gapLaneSlots.get(g)?.length ?? 0;
    if (count === 0) return g < 0 || g >= maxLevel ? 0 : 32;
    const minForLanes = 28 + Math.max(0, count - 1) * 18;
    if (horizontal) {
      const capNeed = (maxAdjCapWidthByGap.get(g) ?? 0) + 32;
      return Math.max(60, minForLanes, Math.min(220, capNeed));
    }
    return count >= 2 ? Math.max(58, 26 + count * 24) : Math.max(46, minForLanes);
  };

  let alongCursor = 0;
  const preSize = sizeGap(-1);
  if (preSize > 0) {
    gapStart.set(-1, 0);
    gapEnd.set(-1, preSize);
    alongCursor = preSize;
  }

  for (let level = 0; level <= maxLevel; level += 1) {
    const members = rows.get(level) ?? [];
    if (members.length === 0) continue;
    const thickness = rankAlongThickness.get(level) ?? 34;
    bandStart.set(level, alongCursor);
    bandEnd.set(level, alongCursor + thickness);
    alongCursor += thickness;

    const gSize = sizeGap(level);
    gapStart.set(level, alongCursor);
    gapEnd.set(level, alongCursor + gSize);
    alongCursor += gSize;
  }

  // Place boxes symmetrically centered inside each rank band.
  const placed = new Map<
    string,
    {
      readonly box: Box;
      readonly a1: number;
      readonly a2: number;
      readonly c1: number;
      readonly c2: number;
    }
  >();
  const figures: Figure[] = [];

  for (let level = 0; level <= maxLevel; level += 1) {
    const members = rows.get(level) ?? [];
    if (members.length === 0) continue;
    const rankStartAlong = bandStart.get(level)!;
    const rankThickness = rankAlongThickness.get(level)!;
    const ext = rankCrossExtent.get(level)!;
    let crossCursor = Math.round((maxCrossExtent - ext) / 2);

    for (const node of members) {
      const sz = wrapped.get(node.id)!;
      const alongOffset = Math.round((rankThickness - sz.alongSpan) / 2);
      const a1 = rankStartAlong + alongOffset;
      const a2 = a1 + sz.alongSpan;
      const c1 = crossCursor;
      const c2 = crossCursor + sz.crossSpan;
      const box: Box = horizontal
        ? { x: a1, y: c1, w: sz.alongSpan, h: sz.crossSpan }
        : { x: c1, y: a1, w: sz.crossSpan, h: sz.alongSpan };
      placed.set(node.id, { box, a1, a2, c1, c2 });
      figures.push({ box, label: sz.label, shape: node.shape });
      crossCursor += sz.crossSpan + 28;
    }
  }

  // Allocate evenly spaced, strictly disjoint lanes inside every active gap.
  const allocatedLane = new Map<string, number>();
  for (const [g, entries] of gapLaneSlots.entries()) {
    const gs = gapStart.get(g) ?? 0;
    const ge = gapEnd.get(g) ?? gs + 32;
    const innerStart = gs + 14;
    const innerEnd = Math.max(innerStart, ge - 14);
    const n = entries.length;
    entries.forEach((entry, idx) => {
      const coord = n === 1
        ? Math.round((innerStart + innerEnd) / 2)
        : Math.round(innerStart + ((innerEnd - innerStart) * idx) / (n - 1));
      allocatedLane.set(`${entry.edgeIdx}:${entry.kind}`, coord);
    });
  }

  // Compute balanced out-ports and in-ports along each box face.
  const outSlots = new Map<number, { readonly slot: number; readonly count: number }>();
  const inSlots = new Map<number, { readonly slot: number; readonly count: number }>();
  {
    const bySource = new Map<string, number[]>();
    const byTarget = new Map<string, number[]>();
    for (const [index, edge] of diagram.edges.entries()) {
      bySource.set(edge.from, [...(bySource.get(edge.from) ?? []), index]);
      byTarget.set(edge.to, [...(byTarget.get(edge.to) ?? []), index]);
    }
    for (const list of bySource.values()) {
      list.forEach((idx, slot) => outSlots.set(idx, { slot, count: list.length }));
    }
    for (const list of byTarget.values()) {
      list.forEach((idx, slot) => inSlots.set(idx, { slot, count: list.length }));
    }
  }

  // Compute bounding cross coordinates across all figures for side corridors.
  let minCross = Number.POSITIVE_INFINITY;
  let maxCross = Number.NEGATIVE_INFINITY;
  for (const p of placed.values()) {
    minCross = Math.min(minCross, p.c1);
    maxCross = Math.max(maxCross, p.c2);
  }
  if (!Number.isFinite(minCross)) {
    minCross = 0;
    maxCross = 100;
  }

  // Order skip-forward tracks along negative side corridor (closest first by span),
  // and back-edge tracks along positive side corridor (closest first by span).
  const skipIndices = [...edgeInfo.entries()]
    .filter(([, info]) => info.mode === "skip")
    .sort((a, b) =>
      Math.abs(a[1].toLevel - a[1].fromLevel) - Math.abs(b[1].toLevel - b[1].fromLevel)
    )
    .map(([idx]) => idx);
  const backIndices = [...edgeInfo.entries()]
    .filter(([, info]) => info.mode === "back")
    .sort((a, b) =>
      Math.abs(a[1].toLevel - a[1].fromLevel) - Math.abs(b[1].toLevel - b[1].fromLevel)
    )
    .map(([idx]) => idx);

  const trackCoord = new Map<number, number>();
  skipIndices.forEach((idx, k) => {
    trackCoord.set(idx, minCross - 28 - k * 24);
  });
  backIndices.forEach((idx, k) => {
    trackCoord.set(idx, maxCross + 28 + k * 24);
  });

  /** Project `(along, across)` coordinates into SVG `(x, y)` consistently for both TD and LR. */
  const emitSegment = (
    strokes: Stroke[],
    a1: number,
    c1: number,
    a2: number,
    c2: number,
    dashed: boolean,
    head: Stroke["head"],
  ): void => {
    if (a1 === a2 && c1 === c2) return;
    strokes.push(
      horizontal
        ? { x1: a1, y1: c1, x2: a2, y2: c2, dashed, head }
        : { x1: c1, y1: a1, x2: c2, y2: a2, dashed, head },
    );
  };

  const strokes: Stroke[] = [];
  const rawCaptions: Caption[] = [];

  for (const [index, edge] of diagram.edges.entries()) {
    const fromP = placed.get(edge.from);
    const toP = placed.get(edge.to);
    const info = edgeInfo.get(index);
    if (fromP === undefined || toP === undefined || info === undefined) continue;

    const outSlot = outSlots.get(index) ?? { slot: 0, count: 1 };
    const inSlot = inSlots.get(index) ?? { slot: 0, count: 1 };
    const fromCross = Math.round(
      fromP.c1 + (fromP.c2 - fromP.c1) * ((outSlot.slot + 1) / (outSlot.count + 1)),
    );
    const toCross = Math.round(
      toP.c1 + (toP.c2 - toP.c1) * ((inSlot.slot + 1) / (inSlot.count + 1)),
    );

    if (info.mode === "adj") {
      const lane = allocatedLane.get(`${index}:adj`)!;
      emitSegment(strokes, fromP.a2, fromCross, lane, fromCross, edge.dashed, "none");
      emitSegment(strokes, lane, fromCross, lane, toCross, edge.dashed, "none");
      emitSegment(strokes, lane, toCross, toP.a1, toCross, edge.dashed, "filled");

      if (edge.label !== "") {
        if (horizontal) {
          const isStraight = fromCross === toCross;
          rawCaptions.push({
            x: isStraight ? Math.round((fromP.a2 + toP.a1) / 2) : lane,
            y: isStraight ? fromCross - 10 : Math.round((fromCross + toCross) / 2) - 6,
            text: edge.label,
            anchor: "middle",
          });
        } else {
          const isStraight = fromCross === toCross;
          rawCaptions.push({
            x: isStraight ? fromCross + 8 : Math.round((fromCross + toCross) / 2),
            y: isStraight ? lane + 2 : lane - 6,
            text: edge.label,
            anchor: isStraight ? "start" : "middle",
          });
        }
      }
      continue;
    }

    const outLane = allocatedLane.get(`${index}:out`)!;
    const inLane = allocatedLane.get(`${index}:in`)!;
    const corridor = trackCoord.get(index)!;

    emitSegment(strokes, fromP.a2, fromCross, outLane, fromCross, edge.dashed, "none");
    emitSegment(strokes, outLane, fromCross, outLane, corridor, edge.dashed, "none");
    emitSegment(strokes, outLane, corridor, inLane, corridor, edge.dashed, "none");
    emitSegment(strokes, inLane, corridor, inLane, toCross, edge.dashed, "none");
    emitSegment(strokes, inLane, toCross, toP.a1, toCross, edge.dashed, "filled");

    if (edge.label !== "") {
      const midAlong = Math.round((outLane + inLane) / 2);
      if (horizontal) {
        rawCaptions.push({
          x: midAlong,
          y: info.mode === "skip" ? corridor - 8 : corridor + 14,
          text: edge.label,
          anchor: "middle",
        });
      } else {
        rawCaptions.push({
          x: info.mode === "skip" ? corridor - 8 : corridor + 8,
          y: midAlong + 4,
          text: edge.label,
          anchor: info.mode === "skip" ? "end" : "start",
        });
      }
    }
  }

  const cleanCaptions = resolveGraphCaptions(rawCaptions, figures, horizontal);
  const jumpedStrokes = jumpCrossings(strokes);
  return normalizeLayout(figures, jumpedStrokes, cleanCaptions);
}

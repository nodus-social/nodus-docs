/**
 * Fenced diagrams: the entry point the documentation emitter calls.
 *
 * A diagram is authored where the sentence that needs it is, as an indented literal block
 * introduced by ```` ```mermaid ````. This module decides whether a literal block is one,
 * compiles it, and hands back either SVG or the reasons it could not be drawn - which the
 * emitter prints rather than hiding, because a diagram that silently disappears leaves a
 * page describing something no longer shown.
 *
 * @module
 */

import { layout } from "./layout.ts";
import { parseDiagram } from "./parse.ts";
import { renderSvg } from "./svg.ts";
import type { DiagramIssue } from "./types.ts";

/** The fence that marks a literal block as a diagram. */
const FENCE = "```mermaid";

/** Whether a literal block's first line opens a diagram fence. */
export function isMermaidFence(lines: readonly string[]): boolean {
  const first = lines[0]?.trim() ?? "";
  return first === FENCE || first.startsWith(`${FENCE} `);
}

/**
 * The source inside a fence, without the opening line or the closing ```.
 *
 * A block whose closing fence is missing is still compiled: the block boundary in the
 * XML already ended it, and refusing the whole page over a stray backtick would punish
 * the reader for the author's typo.
 */
export function fenceBody(lines: readonly string[]): string[] {
  const body = lines.slice(1);
  while (body.length > 0 && (body[body.length - 1] ?? "").trim() === "```") {
    body.pop();
  }
  return body;
}

/** A compiled fence, or the lines that stopped it. */
export type DiagramRender =
  | { readonly ok: true; readonly svg: string }
  | { readonly ok: false; readonly issues: readonly DiagramIssue[] };

/**
 * Compile one fenced block into inline SVG.
 *
 * Parse before layout, and layout before emission, so a diagnostic can name the author's
 * line rather than a coordinate - the two later stages cannot fail, which is what keeps
 * the error surface small enough to be honest about.
 */
export function renderDiagram(lines: readonly string[]): DiagramRender {
  const parsed = parseDiagram(fenceBody(lines));
  if (!parsed.ok) {
    return { ok: false, issues: parsed.issues };
  }
  return { ok: true, svg: renderSvg(layout(parsed.diagram)) };
}

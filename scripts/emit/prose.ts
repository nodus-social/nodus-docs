/**
 * Prose rendering: turning authored `<description>` and `<section>` text into
 * something a browser and a `.proto` reader can both print truthfully.
 *
 * The XML is authored by hand and hard-wrapped, so a paragraph arrives with line
 * breaks that mean nothing — they are where the author's editor ran out of room. A
 * *literal* block is different: a state machine, an aligned table, a sample. Those are
 * written indented, the way reStructuredText marks them, and their line breaks and
 * column alignment are the content.
 *
 * One function decides which is which, so the HTML page and the protobuf comment of the
 * same sentence cannot disagree about it.
 *
 * @module
 */

/** A block of authored prose. */
export interface ProseBlock {
  /**
   * `paragraph` is reflowed, `literal` keeps its line breaks and alignment, and the two
   * list kinds keep their items apart so the page can number them instead of printing
   * the markers as preformatted text.
   */
  readonly kind: "paragraph" | "literal" | "ordered_list" | "unordered_list";
  /** Lines of the block, already dedented and without trailing whitespace. */
  readonly lines: readonly string[];
}

/** Indentation of two or more columns marks a block as literal. */
const INDENTED = /^\s{2,}/;

/** A fence opens a literal block whatever the author's indentation was. */
const FENCE = /^\s*```/;

/** `1. ` or `1) ` opens an ordered item. */
const ORDERED_ITEM = /^\s*\d+[.)]\s+/;

/** `- ` or `* ` opens an unordered item. */
const BULLET_ITEM = /^\s*[-*]\s+/;

/** Width the protobuf comments are wrapped to, in characters of text. */
export const COMMENT_WIDTH = 74;

/**
 * Split authored prose into blocks.
 *
 * Blank lines separate blocks. A block that opens a fence or is indented is literal; a
 * block that opens a numbered or bulleted item is a list, and later lines without a
 * marker continue the item above them; everything else is a paragraph and its line
 * breaks are dropped.
 */
export function splitProse(text: string): ProseBlock[] {
  // `trim()` would eat the indentation of the first line, which is exactly the
  // thing that marks a block as literal — blank lines are dropped instead.
  const lines = text.split("\n").map((line) => line.replace(/\s+$/, ""));
  while (lines.length > 0 && (lines[0] ?? "").trim() === "") {
    lines.shift();
  }
  while (lines.length > 0 && (lines[lines.length - 1] ?? "").trim() === "") {
    lines.pop();
  }
  const blocks: ProseBlock[] = [];
  let chunk: string[] = [];
  const flush = (): void => {
    if (chunk.length === 0) {
      return;
    }
    const head = chunk[0] ?? "";
    if (FENCE.test(head)) {
      blocks.push({ kind: "literal", lines: dedent(chunk) });
    } else if (ORDERED_ITEM.test(head) || BULLET_ITEM.test(head)) {
      blocks.push({
        kind: ORDERED_ITEM.test(head) ? "ordered_list" : "unordered_list",
        lines: items(chunk),
      });
    } else if (chunk.some((line) => INDENTED.test(line))) {
      blocks.push({ kind: "literal", lines: dedent(chunk) });
    } else {
      blocks.push({ kind: "paragraph", lines: [reflow(chunk)] });
    }
    chunk = [];
  };
  for (const line of lines) {
    if (line.trim() === "") {
      flush();
      continue;
    }
    chunk.push(line);
  }
  flush();
  return blocks;
}

/** Split a list block into item texts, joining each item's continuation lines. */
function items(lines: readonly string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const marker = ORDERED_ITEM.exec(line) ?? BULLET_ITEM.exec(line);
    if (marker !== null) {
      out.push(line.slice(marker[0].length).trim());
      continue;
    }
    const last = out.length - 1;
    if (last < 0) {
      out.push(line.trim());
      continue;
    }
    out[last] = `${out[last] ?? ""} ${line.trim()}`.trim();
  }
  return out;
}

/** Remove the indentation the author used to mark a literal block. */
function dedent(lines: readonly string[]): string[] {
  const indents: number[] = [];
  for (const line of lines) {
    if (line.trim() !== "") {
      indents.push(line.length - line.trimStart().length);
    }
  }
  const common = indents.length === 0 ? 0 : Math.min(...indents);
  return lines.map((line) => line.slice(common));
}

/** Join hard-wrapped lines into one line of text. */
function reflow(lines: readonly string[]): string {
  return lines.map((line) => line.trim()).join(" ").replace(/\s+/g, " ");
}

/** Wrap one paragraph into lines no longer than `width`, breaking on spaces. */
export function wrapProse(text: string, width: number = COMMENT_WIDTH): string[] {
  const words = text.split(" ").filter((word) => word !== "");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (current === "") {
      current = word;
      continue;
    }
    if (current.length + 1 + word.length <= width) {
      current = `${current} ${word}`;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current !== "") {
    lines.push(current);
  }
  return lines;
}

/** The delimiters of the one emphatic span the dialect has. */
const BOLD = /\*\*/g;

/**
 * Strip the `**` delimiters of an emphatic span, keeping the text between them.
 *
 * A page renders the span as `<strong>`; a `.proto` comment has no rich text, so the
 * comment is written with the delimiters removed rather than with them printed
 * literally. `backticked` names stay as they are, because a `.proto` reader cites them.
 */
export function stripBold(text: string): string {
  return text.replace(BOLD, "");
}

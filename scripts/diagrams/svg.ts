/**
 * SVG emission for a laid-out diagram.
 *
 * The output is plain SVG with no scripts, no ids and no `<style>` block: shapes carry
 * their own attributes and text inherits `currentColor`, so the page's theme decides the
 * colour and the same fence renders identically on two machines. That is also why the
 * numbers are all integers - a coordinate that depended on font measurement would make
 * every diagram diff on every machine that built the site.
 *
 * @module
 */

import type { Box, Caption, Figure, Layout, Stroke } from "./layout.ts";

/** Minimum font sizes in SVG pixels (and responsive rendered floor). */
export const BOX_FONT_PX = 14;
export const CAPTION_FONT_PX = 13;
export const MIN_RENDERED_FONT_PX = 12;

/** Font stack the drawings assume; the advance table in `layout.ts` matches it. */
const FONT = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

/** Escape text for use in SVG content and attribute values. */
function escapeText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Render one figure: a rectangle, a diamond, or one of the two terminal markers. */
function figure(figure: Figure): string {
  const { box, label, shape } = figure;
  const cx = Math.round(box.x + box.w / 2);
  const cy = Math.round(box.y + box.h / 2);
  let text = "";
  if (label !== "") {
    const lines = label.split("\n");
    const lineHeight = 18;
    const firstY = cy - ((lines.length - 1) * lineHeight) / 2;
    const spans = lines
      .map((line, i) =>
        `<tspan x="${String(cx)}" y="${String(Math.round(firstY + i * lineHeight))}" ` +
        `dominant-baseline="central">${escapeText(line)}</tspan>`
      )
      .join("");
    text = `\n<text x="${String(cx)}" y="${String(cy)}" text-anchor="middle" ` +
      `font-family="${FONT}" font-size="${
        String(BOX_FONT_PX)
      }" fill="currentColor">${spans}</text>`;
  }

  switch (shape) {
    case "diamond": {
      const points = [
        `${String(cx)},${String(box.y)}`,
        `${String(box.x + box.w)},${String(cy)}`,
        `${String(cx)},${String(box.y + box.h)}`,
        `${String(box.x)},${String(cy)}`,
      ].join(" ");
      return `<polygon points="${points}" fill="none" stroke="currentColor" stroke-width="1.5"/>${text}`;
    }
    case "round":
      return `<rect x="${String(box.x)}" y="${String(box.y)}" width="${String(box.w)}" ` +
        `height="${String(box.h)}" rx="6" ry="6" fill="none" stroke="currentColor" ` +
        `stroke-width="1.5"/>${text}`;
    case "initial":
      return `<circle cx="${String(cx)}" cy="${String(cy)}" r="6" fill="currentColor"/>`;
    case "final":
      return `<circle cx="${String(cx)}" cy="${String(cy)}" r="9" fill="none" ` +
        `stroke="currentColor" stroke-width="1.5"/>` +
        `<circle cx="${String(cx)}" cy="${String(cy)}" r="5" fill="currentColor"/>`;
    default:
      return `<rect x="${String(box.x)}" y="${String(box.y)}" width="${String(box.w)}" ` +
        `height="${String(box.h)}" fill="none" stroke="currentColor" stroke-width="1.5"/>${text}`;
  }
}

/** The head of an arrow, as a polygon whose apex sits on the line's end. */
function head(stroke: Stroke): string {
  if (stroke.head === "none") return "";
  const dx = stroke.x2 - stroke.x1;
  const dy = stroke.y2 - stroke.y1;
  const length = Math.hypot(dx, dy);
  if (length === 0) return "";
  const ux = dx / length;
  const uy = dy / length;
  const size = stroke.head === "filled" ? 9 : 8;
  const spread = 4;
  const baseX = stroke.x2 - ux * size;
  const baseY = stroke.y2 - uy * size;
  // Perpendicular of the unit vector gives the two back corners.
  const leftX = baseX - uy * spread;
  const leftY = baseY + ux * spread;
  const rightX = baseX + uy * spread;
  const rightY = baseY - ux * spread;
  const points = [
    `${String(Math.round(stroke.x2))},${String(Math.round(stroke.y2))}`,
    `${String(Math.round(leftX))},${String(Math.round(leftY))}`,
    `${String(Math.round(rightX))},${String(Math.round(rightY))}`,
  ].join(" ");
  const fill = stroke.head === "filled" ? "currentColor" : "none";
  const strokeAttr = stroke.head === "filled" ? "none" : "currentColor";
  return `<polygon points="${points}" fill="${fill}" stroke="${strokeAttr}" stroke-width="1.5"/>`;
}

/** One connector, with its dash pattern and head. */
function stroke(stroke: Stroke): string {
  const dash = stroke.dashed ? ` stroke-dasharray="4 4"` : "";
  const line = `<line x1="${String(stroke.x1)}" y1="${String(stroke.y1)}" ` +
    `x2="${String(stroke.x2)}" y2="${String(stroke.y2)}" stroke="currentColor" ` +
    `stroke-width="1.5"${dash}/>`;
  return `${line}\n${head(stroke)}`;
}

/** One caption, placed by its anchor. */
function caption(caption: Caption): string {
  return `<text x="${String(caption.x)}" y="${String(caption.y)}" ` +
    `text-anchor="${caption.anchor}" font-family="${FONT}" font-size="${
      String(CAPTION_FONT_PX)
    }" ` +
    `fill="currentColor">${escapeText(caption.text)}</text>`;
}

/** Render a laid-out diagram as one inline SVG element. */
export function renderSvg(layout: Layout): string {
  const body = [
    ...layout.figures.map(figure),
    ...layout.strokes.map(stroke),
    ...layout.captions.map(caption),
  ].join("\n");
  const minWidth = Math.ceil(layout.width * (MIN_RENDERED_FONT_PX / CAPTION_FONT_PX));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(layout.width)} ` +
    `${String(layout.height)}" width="${String(layout.width)}" height="${String(layout.height)}" ` +
    `style="width:100%;max-width:${String(layout.width)}px;min-width:${
      String(minWidth)
    }px;height:auto;" ` +
    `role="img" class="my-2 block h-auto">\n${body}\n</svg>`;
}

/** Width reserved for a box, exported so a caller can reason about the canvas. */
export type { Box };

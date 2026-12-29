/**
 * Preact-based HTML vocabulary for the Nodus documentation site.
 *
 * Script-free semantic HTML + Tailwind v4 utility layout with a top-level
 * 4-book navigation bar and collapsible per-book sidebar.
 *
 * @module
 */

import { Fragment } from "preact";
import type { ComponentChildren } from "preact";
import { render } from "preact-render-to-string";
import { isMermaidFence, renderDiagram } from "../diagrams/index.ts";
import { splitProse } from "./prose.ts";

export interface NavEntry {
  readonly label: string;
  readonly href: string;
  readonly current: boolean;
  readonly depth?: number;
  readonly children?: readonly NavEntry[];
}

export interface NavGroup {
  readonly label: string;
  readonly href: string;
  readonly current: boolean;
  readonly entries: readonly NavEntry[];
}

export interface TrailStep {
  readonly label: string;
  readonly href: string;
}

export interface PagerStep {
  readonly direction: "previous" | "next";
  readonly label: string;
  readonly href: string;
}

export interface TopNavTab {
  readonly label: string;
  readonly href: string;
  readonly current: boolean;
}

export interface Page {
  readonly title: string;
  readonly heading: string;
  readonly subtitle: string;
  readonly topNav: readonly TopNavTab[];
  readonly trail: readonly TrailStep[];
  readonly navigation: readonly NavGroup[];
  readonly pager: readonly PagerStep[];
  readonly body: string;
  readonly stylesheet: string;
}

export interface Column {
  readonly title: string;
  readonly titleHtml?: string;
  readonly className?: string;
}

export interface Cell {
  readonly html: string;
  readonly span?: number;
}

export type Row = readonly (string | Cell)[];

export function InlineCode({ text }: { text: string }) {
  return <>{renderEmphasis(text, 0)}</>;
}

function renderEmphasis(text: string, baseKey: number): ComponentChildren {
  const parts = text.split("**");
  if (parts.length === 1) {
    return renderCode(parts[0] ?? "", baseKey);
  }
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1
          ? <strong key={`${baseKey}-s${i}`}>{renderCode(part, i)}</strong>
          : renderCode(part, i)
      )}
    </>
  );
}

function renderCode(text: string, baseKey: number): ComponentChildren {
  const segments = text.split("`");
  if (segments.length === 1) {
    return text;
  }
  return (
    <>
      {segments.map((segment, index) =>
        index % 2 === 1 ? <code key={`${baseKey}-c${index}`}>{segment}</code> : segment
      )}
    </>
  );
}

export function inlineCode(text: string): string {
  return render(<InlineCode text={text} />);
}

export function ParagraphBlock({ text }: { text: string }) {
  const blocks = splitProse(text);
  return (
    <>
      {blocks.map((block, i) => {
        if (block.kind === "paragraph") {
          return (
            <p key={i}>
              <InlineCode text={block.lines[0] ?? ""} />
            </p>
          );
        }
        if (block.kind === "ordered_list" || block.kind === "unordered_list") {
          const entries = block.lines.map((line, index) => (
            <li key={index}>
              <InlineCode text={line} />
            </li>
          ));
          return block.kind === "ordered_list"
            ? <ol key={i}>{entries}</ol>
            : <ul key={i}>{entries}</ul>;
        }
        if (isMermaidFence(block.lines)) {
          const rendered = renderDiagram(block.lines);
          if (rendered.ok) {
            return (
              <div
                key={i}
                class="my-4 overflow-x-auto rounded-md border border-line bg-panel p-4 text-ink"
                dangerouslySetInnerHTML={{ __html: rendered.svg }}
              />
            );
          }
          const reasons = rendered.issues
            .map((issue) => `${issue.code} at line ${String(issue.line)}`)
            .join(", ");
          return (
            <Fragment key={i}>
              <pre>{block.lines.join("\n")}</pre>
              <p class="text-sm italic text-muted">this diagram did not compile: {reasons}</p>
            </Fragment>
          );
        }
        return (
          <pre key={i}>
            <InlineCode text={block.lines.join("\n")} />
          </pre>
        );
      })}
    </>
  );
}

export function paragraphs(text: string): string {
  return render(<ParagraphBlock text={text} />);
}

/**
 * Link declared Nodus symbols, invariant IDs, sections, and members inside `<code>`.
 */
export function linkCode(
  html: string,
  resolve: (token: string) => string | undefined,
): string {
  const parts: string[] = [];
  let index = 0;
  while (index < html.length) {
    const open = html.indexOf("<code>", index);
    const close = open === -1 ? -1 : html.indexOf("</code>", open + 6);
    if (open === -1 || close === -1) {
      parts.push(html.slice(index));
      break;
    }
    const token = html.slice(open + 6, close);
    const linkable = !insideAnchor(html, open) &&
      (/^INV-[A-Z]+-\d{2}$/.test(token) ||
        /^\d{2}-[a-z0-9-]+(?:#[a-z0-9_-]+|:[a-z][a-z0-9_]*)$/.test(token) ||
        /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)?$/.test(token));
    const target = linkable ? resolve(token) : undefined;
    if (target === undefined) {
      parts.push(html.slice(index, close + 7));
    } else {
      parts.push(
        html.slice(index, open),
        render(
          <a class="text-accent hover:underline" href={target}>
            <code>{token}</code>
          </a>,
        ),
      );
    }
    index = close + 7;
  }
  return parts.join("");
}

function insideAnchor(html: string, position: number): boolean {
  const before = html.slice(0, position);
  return before.lastIndexOf("<a ") > before.lastIndexOf("</a>");
}

export function anchor(...parts: string[]): string {
  return parts
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function Table({
  columns,
  rows,
  emptyText,
}: {
  columns: readonly Column[];
  rows: readonly Row[];
  emptyText: string;
}) {
  if (rows.length === 0) {
    return <p class="italic text-muted">{emptyText}</p>;
  }
  return (
    <div class="overflow-x-auto">
      <table>
        <thead>
          <tr>
            {columns.map((column, index) => {
              if (column.titleHtml !== undefined) {
                return (
                  <th
                    key={column.title || index}
                    class={column.className}
                    dangerouslySetInnerHTML={{ __html: column.titleHtml }}
                  />
                );
              }
              return (
                <th key={column.title || index} class={column.className}>
                  {column.title}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) => {
                const className = columns[index]?.className;
                const span = typeof cell === "string" ? undefined : cell.span;
                const html = typeof cell === "string" ? cell : cell.html;
                const colSpan = span !== undefined && span >= 2 ? span : undefined;
                return (
                  <td
                    key={index}
                    class={className}
                    colspan={colSpan}
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function table(columns: readonly Column[], rows: readonly Row[], emptyText: string): string {
  return render(<Table columns={columns} rows={rows} emptyText={emptyText} />);
}

export function Badge({ text }: { text: string }) {
  return (
    <span class="ml-1.5 inline-block rounded-full border border-line bg-panel px-2.5 py-0.5 align-middle text-[0.75rem] font-semibold text-muted">
      {text}
    </span>
  );
}

export function badge(text: string): string {
  return render(<Badge text={text} />);
}

const CARET =
  "inline-flex size-3 shrink-0 items-center justify-center text-muted transition-transform duration-150 group-open/chapter:rotate-90";
const SIDE_CARET =
  "inline-flex size-3 shrink-0 items-center justify-center text-muted transition-transform duration-150 group-open/side:rotate-90";

function CaretArrow() {
  return (
    <svg
      viewBox="0 0 12 12"
      class="size-3"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m4 2.5 4 3.5-4 3.5" />
    </svg>
  );
}

const ROW = "block rounded px-1.5 py-0.5 hover:bg-canvas";
const ROW_IDLE = `${ROW} text-ink`;
const ROW_CURRENT = `${ROW} bg-canvas font-medium text-ink`;
const PAD = ["", " pl-4", " pl-8"] as const;

function pad(depth: number | undefined): string {
  const index = Math.max(0, Math.min(depth ?? 0, PAD.length - 1));
  return PAD[index] ?? "";
}

export function NavRowLink({
  label,
  href,
  current,
  depth = 0,
}: {
  label: string;
  href: string;
  current: boolean;
  depth?: number;
}) {
  return (
    <a
      class={`${current ? ROW_CURRENT : ROW_IDLE}${pad(depth)}`}
      aria-current={current ? "page" : undefined}
      href={href}
    >
      {label}
    </a>
  );
}

export function ChapterSummary({
  label,
  href,
  current,
  depth,
  caret,
}: {
  label: string;
  href: string;
  current: boolean;
  depth: number;
  caret: string;
}) {
  return (
    <summary class="flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
      <span class={caret}>
        <CaretArrow />
      </span>
      <NavRowLink label={label} href={href} current={current} depth={depth} />
    </summary>
  );
}

function hasCurrent(entry: NavEntry): boolean {
  return entry.current || (entry.children?.some(hasCurrent) ?? false);
}

export function NavEntryItem({ entry }: { entry: NavEntry }) {
  const depth = entry.depth ?? 1;
  if (entry.children === undefined || entry.children.length === 0) {
    return (
      <li>
        <NavRowLink label={entry.label} href={entry.href} current={entry.current} depth={depth} />
      </li>
    );
  }
  const open = hasCurrent(entry);
  return (
    <li>
      <details class="group/side" open={open || undefined}>
        <ChapterSummary
          label={entry.label}
          href={entry.href}
          current={entry.current}
          depth={depth}
          caret={SIDE_CARET}
        />
        <ul class="mt-0.5 ml-1.5 flex list-none flex-col gap-0.5 border-l border-line pl-2.5">
          {entry.children.map((child) => <NavEntryItem key={child.href} entry={child} />)}
        </ul>
      </details>
    </li>
  );
}

export function Sidebar({ navigation }: { navigation: readonly NavGroup[] }) {
  return (
    <>
      {navigation.map((group) => {
        if (group.entries.length === 0) {
          return (
            <div key={group.label}>
              <NavRowLink label={group.label} href={group.href} current={group.current} />
            </div>
          );
        }
        const open = group.current || group.entries.some(hasCurrent);
        return (
          <div key={group.label}>
            <details class="group/chapter" open={open || undefined}>
              <ChapterSummary
                label={group.label}
                href={group.href}
                current={group.current}
                depth={0}
                caret={CARET}
              />
              <ul class="mt-1 ml-1.5 flex list-none flex-col gap-0.5 border-l border-line pl-2.5">
                {group.entries.map((entry) => <NavEntryItem key={entry.href} entry={entry} />)}
              </ul>
            </details>
          </div>
        );
      })}
    </>
  );
}

export function Breadcrumb({ trail }: { trail: readonly TrailStep[] }) {
  if (trail.length === 0) {
    return null;
  }
  return (
    <nav class="mb-3 text-[0.85rem] text-muted">
      {trail.map((step, index) => (
        <Fragment key={step.href}>
          {index > 0 && " › "}
          {index === trail.length - 1
            ? <span aria-current="page">{step.label}</span>
            : (
              <a class="hover:text-ink" href={step.href}>
                {step.label}
              </a>
            )}
        </Fragment>
      ))}
    </nav>
  );
}

export function Pager({ steps }: { steps: readonly PagerStep[] }) {
  if (steps.length === 0) {
    return null;
  }
  return (
    <nav class="mt-12 flex justify-between gap-4 border-t border-line pt-4 text-[0.9rem]">
      {steps.map((step) => {
        const arrow = step.direction === "previous" ? "← " : "";
        const tail = step.direction === "next" ? " →" : "";
        const place = step.direction === "next" ? " ml-auto" : "";
        return (
          <a key={step.href} class={`text-accent${place}`} href={step.href}>
            {arrow}
            {step.label}
            {tail}
          </a>
        );
      })}
    </nav>
  );
}

export function PageLayout({ document }: { document: Page }) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{document.title}</title>
        <link rel="stylesheet" href={document.stylesheet} />
      </head>
      <body>
        <header class="sticky top-0 z-10 border-b border-line bg-panel">
          <div class="flex flex-wrap items-center justify-between gap-4 px-5 py-3">
            <a
              class="font-semibold tracking-tight text-ink hover:no-underline"
              href={document.topNav[0]?.href ?? "index.html"}
            >
              Nodus Docs
            </a>
            <nav class="flex flex-wrap gap-1.5 text-[0.86rem]" aria-label="Documentation books">
              {document.topNav.map((tab) => (
                <a
                  key={tab.href}
                  href={tab.href}
                  aria-current={tab.current ? "page" : undefined}
                  class={tab.current
                    ? "rounded-md bg-accent-soft px-2.5 py-1 font-semibold text-accent"
                    : "rounded-md px-2.5 py-1 text-muted hover:bg-canvas hover:text-ink"}
                >
                  {tab.label}
                </a>
              ))}
            </nav>
          </div>
        </header>
        <div class="grid min-h-screen grid-cols-[clamp(14rem,17vw,20rem)_minmax(0,1fr)] items-start max-[52rem]:grid-cols-1">
          <aside class="sticky top-[3.3rem] h-[calc(100vh-3.3rem)] overflow-y-auto border-r border-line bg-panel px-4 pt-5 pb-8 max-[52rem]:static max-[52rem]:h-auto max-[52rem]:border-r-0 max-[52rem]:border-b">
            <nav class="flex flex-col gap-3 text-[0.88rem]" aria-label="Section navigation">
              <Sidebar navigation={document.navigation} />
            </nav>
          </aside>
          <main class="min-w-0 px-[clamp(1.5rem,2.5vw,3.5rem)] pt-8 pb-16">
            <Breadcrumb trail={document.trail} />
            <h1 class="mb-1 text-[2rem] font-semibold tracking-tight">{document.heading}</h1>
            <p class="mb-6 max-w-[84ch] text-muted">{document.subtitle}</p>
            <div dangerouslySetInnerHTML={{ __html: document.body }} />
            <Pager steps={document.pager} />
            <footer class="mt-10 border-t border-line pt-6 text-[0.85rem] text-muted">
              <p>
                Generated from the XML documentation under <code>documentation/</code>{" "}
                by the Nodus docs compiler. Do not edit this HTML directly: edit the XML and run
                {" "}
                <code>deno task build</code>.
              </p>
            </footer>
          </main>
        </div>
      </body>
    </html>
  );
}

export function page(document: Page): string {
  return `<!DOCTYPE html>\n${render(<PageLayout document={document} />)}\n`;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

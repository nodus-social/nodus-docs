/**
 * HTML body renderers for contract references, narrative guides, state machines,
 * formulas, tables, exchanges, and invariants.
 *
 * @module
 */

import type {
  CallDecl,
  DataField,
  DocDocument,
  EnumDecl,
  ExchangeDecl,
  InterfaceDecl,
  MessageDecl,
  StateMachineDecl,
} from "../protocol/ir.ts";
import { badge, escapeHtml, inlineCode, paragraphs, type Row, table } from "./html.tsx";
import { callAnchor, declarationAnchor, invariantAnchor } from "./site.ts";

function formatFieldType(field: DataField): string {
  if (field.type === "ref") {
    return `<code>${escapeHtml(field.ref ?? "unknown")}</code>`;
  }
  if (field.type === "array") {
    const inner = field.element ?? "json";
    return `<code>array&lt;${escapeHtml(inner)}&gt;</code>`;
  }
  return `<code>${escapeHtml(field.type)}</code>`;
}

function renderEnum(en: EnumDecl): string {
  const rows: Row[] = en.entries.map((entry) => [
    `<code>${escapeHtml(entry.name)}</code>`,
    String(entry.value),
    inlineCode(entry.summary),
  ]);
  return [
    `<h2 id="${declarationAnchor(en.name)}">enum <code>${escapeHtml(en.name)}</code>${
      en.crate ? badge(en.crate) : ""
    }</h2>`,
    en.doc.summary ? `<p>${inlineCode(en.doc.summary)}</p>` : "",
    table(
      [{ title: "Variant" }, { title: "Value" }, { title: "Meaning" }],
      rows,
      "No entries.",
    ),
  ].join("\n");
}

function renderMessage(msg: MessageDecl): string {
  const rows: Row[] = msg.fields.map((field) => [
    `<code>${escapeHtml(field.name)}</code>${field.optional ? badge("optional") : ""}`,
    formatFieldType(field),
    inlineCode(field.summary),
  ]);
  return [
    `<h2 id="${declarationAnchor(msg.name)}">${escapeHtml(msg.kind)} <code>${
      escapeHtml(msg.name)
    }</code>${msg.crate ? badge(msg.crate) : ""}</h2>`,
    msg.doc.summary ? `<p>${inlineCode(msg.doc.summary)}</p>` : "",
    table(
      [{ title: "Field" }, { title: "Type" }, { title: "Description" }],
      rows,
      "No fields.",
    ),
  ].join("\n");
}

function renderCall(ifaceName: string, call: CallDecl): string {
  const route = call.method && call.path
    ? ` <span class="text-sm text-muted"><code>${escapeHtml(call.method)} ${
      escapeHtml(call.path)
    }</code></span>`
    : "";
  const rows: Row[] = call.args.map((arg) => [
    `<code>${escapeHtml(arg.name)}</code>${arg.optional ? badge("optional") : ""}`,
    formatFieldType(arg),
    inlineCode(arg.summary),
  ]);
  const returnsLine = call.returns
    ? `<p><strong>Returns:</strong> <code>${escapeHtml(call.returns)}</code>${
      call.errors ? ` · <strong>Errors:</strong> <code>${escapeHtml(call.errors)}</code>` : ""
    }</p>`
    : "";
  return [
    `<h3 id="${callAnchor(ifaceName, call.name)}">${escapeHtml(call.kind)} <code>${
      escapeHtml(call.name)
    }</code>${route}</h3>`,
    call.doc.summary ? `<p>${inlineCode(call.doc.summary)}</p>` : "",
    returnsLine,
    rows.length > 0
      ? table([{ title: "Parameter" }, { title: "Type" }, { title: "Description" }], rows, "")
      : "",
  ].join("\n");
}

function renderInterface(iface: InterfaceDecl): string {
  return [
    `<h2 id="${declarationAnchor(iface.name)}">interface <code>${escapeHtml(iface.name)}</code>${
      badge(iface.kind)
    }${iface.crate ? badge(iface.crate) : ""}</h2>`,
    iface.doc.summary ? `<p>${inlineCode(iface.doc.summary)}</p>` : "",
    ...iface.requests.map((r) => renderCall(iface.name, r)),
    ...iface.events.map((e) => renderCall(iface.name, e)),
  ].join("\n");
}

function renderExchange(ex: ExchangeDecl): string {
  const answers = ex.answer.map((a) => `<code>${escapeHtml(a)}</code>`).join(", ");
  return [
    `<h3 id="${declarationAnchor(ex.name)}">exchange <code>${escapeHtml(ex.name)}</code>${
      ex.idempotent ? badge("idempotent") : ""
    }${ex.ordering ? badge(ex.ordering) : ""}</h3>`,
    `<p><strong>Request:</strong> <code>${
      escapeHtml(ex.request)
    }</code> → <strong>Answer:</strong> ${answers}</p>`,
    ex.doc.summary ? `<p>${inlineCode(ex.doc.summary)}</p>` : "",
    ex.doc.body.trim() !== "" ? paragraphs(ex.doc.body) : "",
  ].join("\n");
}

function renderStateMachine(sm: StateMachineDecl): string {
  const stateRows: Row[] = sm.states.map((s) => [
    `<code>${escapeHtml(s.name)}</code>${s.initial ? badge("initial") : ""}${
      s.terminal ? badge("terminal") : ""
    }`,
    inlineCode(s.summary),
  ]);
  const trRows: Row[] = sm.transitions.map((t) => [
    `<code>${escapeHtml(t.from)}</code>`,
    `<code>${escapeHtml(t.event)}</code>`,
    `<code>${escapeHtml(t.to)}</code>`,
    t.guard ? `<code>${escapeHtml(t.guard)}</code>` : "—",
  ]);
  return [
    `<h2 id="${declarationAnchor(sm.name)}">State Machine: <code>${
      escapeHtml(sm.name)
    }</code></h2>`,
    sm.doc.summary ? `<p>${inlineCode(sm.doc.summary)}</p>` : "",
    table([{ title: "State" }, { title: "Meaning" }], stateRows, "No states."),
    table(
      [{ title: "From" }, { title: "Event" }, { title: "To" }, { title: "Guard" }],
      trRows,
      "No transitions.",
    ),
  ].join("\n");
}

/** Renders a pure `part="protocol"` wire contract document. */
export function renderContractBody(doc: DocDocument): string {
  const parts: string[] = [
    `<p class="text-sm text-muted">Pure wire contract (<code>part="protocol"</code>) — behavioural rules and retry policies live under <code>Exchange Rules</code>.</p>`,
    ...doc.enums.map(renderEnum),
    ...doc.messages.map(renderMessage),
    ...doc.interfaces.map(renderInterface),
  ];
  return parts.join("\n");
}

/** Renders a narrative guide, backend/frontend module, or relation document. */
export function renderGuideBody(doc: DocDocument): string {
  const parts: string[] = [];
  if (doc.doc.body.trim() !== "") {
    parts.push(paragraphs(doc.doc.body));
  }
  for (const sec of doc.sections) {
    parts.push(`<h2 id="${escapeHtml(sec.name)}">${escapeHtml(sec.title)}</h2>`);
    parts.push(paragraphs(sec.body));
  }
  for (const tbl of doc.tables) {
    parts.push(`<h2 id="${declarationAnchor(tbl.name)}">${escapeHtml(tbl.title)}</h2>`);
    const cols = tbl.columns.map((title) => ({ title }));
    const rows: Row[] = tbl.rows.map((row) => row.map((cell) => inlineCode(cell)));
    parts.push(table(cols, rows, "No rows."));
  }
  for (const ex of doc.exchanges) {
    parts.push(renderExchange(ex));
  }
  for (const sm of doc.stateMachines) {
    parts.push(renderStateMachine(sm));
  }
  for (const formula of doc.formulas) {
    parts.push(`<h2 id="${declarationAnchor(formula.name)}">${escapeHtml(formula.name)}</h2>`);
    if (formula.doc.summary) parts.push(`<p>${inlineCode(formula.doc.summary)}</p>`);
    parts.push(`<pre>${escapeHtml(formula.expression.trim())}</pre>`);
  }
  if (doc.invariants.length > 0) {
    parts.push(`<h2>Invariants</h2>`);
    for (const inv of doc.invariants) {
      parts.push(
        `<div id="${
          invariantAnchor(inv.id)
        }" class="my-3 rounded-md border border-line bg-panel px-4 py-3">` +
          `<p><strong><code>${escapeHtml(inv.id)}</code></strong>${
            badge(inv.severity.toUpperCase())
          } — ${escapeHtml(inv.title)}</p>` +
          `<p class="mt-1 text-[0.94rem]">${inlineCode(inv.statement)}</p></div>`,
      );
    }
  }
  return parts.join("\n");
}

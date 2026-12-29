/**
 * Strict validator for Nodus compilable documentation.
 *
 * Enforces:
 *   1. Contract purity (`part="protocol"` contains only `<enum>`, `<message>`, `<interface>`).
 *   2. Relation purity (`<exchange>` only appears in `part="relation"` and names valid calls).
 *   3. Unique symbols, sections, and invariant IDs.
 *   4. Cross-reference integrity for `type="ref"` and `type="array" element="..."`.
 *   5. Valid state machines (exactly one initial state, valid transition targets).
 *   6. Deterministic Mermaid diagram compilation for every fenced ```mermaid block.
 *   7. 100% `INV-*` verification coverage inside `documentation/protocols/verification.xml`.
 *
 * @module
 */

import { isMermaidFence, renderDiagram } from "../diagrams/index.ts";
import { splitProse } from "../emit/prose.ts";
import {
  type Diagnostic,
  type DocDocument,
  type DocSiteModel,
  isScalarType,
  type SourceRef,
} from "./ir.ts";

const INV_ID = /^INV-[A-Z]+-\d{2}$/;

interface CallEntry {
  readonly docFile: string;
  readonly kind: "request" | "event";
}

/** Validates the entire documentation model and returns all diagnostics. */
export function validateSite(site: DocSiteModel): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const symbols = new Map<string, { kind: string; doc: DocDocument; loc: SourceRef }>();
  const calls = new Map<string, CallEntry>();
  const invariants = new Map<string, { doc: DocDocument; loc: SourceRef }>();

  const registerSymbol = (name: string, kind: string, doc: DocDocument, loc: SourceRef): void => {
    const existing = symbols.get(name);
    if (existing !== undefined) {
      diagnostics.push({
        severity: "error",
        code: "duplicate-symbol",
        message: `symbol "${name}" already declared in ${existing.doc.file} (${existing.loc.line})`,
        location: loc,
      });
      return;
    }
    symbols.set(name, { kind, doc, loc });
  };

  for (const doc of site.documents) {
    // 1. Contract-vs-rules separation
    if (doc.part === "protocol") {
      for (const sec of doc.sections) {
        diagnostics.push({
          severity: "error",
          code: "section-on-a-contract",
          message:
            `contract document ${doc.file} must not declare prose <section name="${sec.name}">`,
          location: sec.location,
        });
      }
      for (const ex of doc.exchanges) {
        diagnostics.push({
          severity: "error",
          code: "rule-on-a-contract",
          message: `contract document ${doc.file} must not declare <exchange name="${ex.name}">`,
          location: ex.location,
        });
      }
      for (const sm of doc.stateMachines) {
        diagnostics.push({
          severity: "error",
          code: "rule-on-a-contract",
          message:
            `contract document ${doc.file} must not declare <state-machine name="${sm.name}">`,
          location: sm.location,
        });
      }
      for (const f of doc.formulas) {
        diagnostics.push({
          severity: "error",
          code: "rule-on-a-contract",
          message: `contract document ${doc.file} must not declare <formula name="${f.name}">`,
          location: f.location,
        });
      }
      for (const inv of doc.invariants) {
        diagnostics.push({
          severity: "error",
          code: "rule-on-a-contract",
          message: `contract document ${doc.file} must not declare <invariant id="${inv.id}">`,
          location: inv.location,
        });
      }
    } else if (doc.part !== "relation") {
      for (const ex of doc.exchanges) {
        diagnostics.push({
          severity: "error",
          code: "exchange-outside-relation",
          message:
            `<exchange name="${ex.name}"> must live in a part="relation" file under protocols/relations/`,
          location: ex.location,
        });
      }
    }

    // 2. Check duplicate sections and register symbols
    const seenSections = new Set<string>();
    for (const sec of doc.sections) {
      if (seenSections.has(sec.name)) {
        diagnostics.push({
          severity: "error",
          code: "duplicate-section",
          message: `duplicate section "${sec.name}" in ${doc.file}`,
          location: sec.location,
        });
      }
      seenSections.add(sec.name);
      checkMermaidBlocks(sec.body, sec.location, diagnostics);
    }
    checkMermaidBlocks(doc.doc.body, { file: doc.file, line: 1, column: 1 }, diagnostics);

    for (const en of doc.enums) {
      registerSymbol(en.name, "enum", doc, en.location);
    }
    for (const msg of doc.messages) {
      registerSymbol(msg.name, "message", doc, msg.location);
    }
    for (const iface of doc.interfaces) {
      registerSymbol(iface.name, "interface", doc, iface.location);
      for (const req of iface.requests) {
        calls.set(`${iface.name}.${req.name}`, { docFile: doc.file, kind: "request" });
      }
      for (const ev of iface.events) {
        calls.set(`${iface.name}.${ev.name}`, { docFile: doc.file, kind: "event" });
      }
    }
    for (const inv of doc.invariants) {
      if (!INV_ID.test(inv.id)) {
        diagnostics.push({
          severity: "error",
          code: "bad-invariant-id",
          message: `invariant "${inv.id}" must match INV-<DOMAIN>-<NN>`,
          location: inv.location,
        });
      }
      if (invariants.has(inv.id)) {
        diagnostics.push({
          severity: "error",
          code: "duplicate-invariant",
          message: `duplicate invariant "${inv.id}"`,
          location: inv.location,
        });
      } else {
        invariants.set(inv.id, { doc, loc: inv.location });
      }
    }

    // 3. Validate state machines
    for (const sm of doc.stateMachines) {
      const stateNames = new Set(sm.states.map((s) => s.name));
      const initials = sm.states.filter((s) => s.initial);
      if (initials.length !== 1) {
        diagnostics.push({
          severity: "error",
          code: "invalid-state-machine",
          message:
            `state machine "${sm.name}" must have exactly 1 initial state (found ${initials.length})`,
          location: sm.location,
        });
      }
      for (const tr of sm.transitions) {
        if (!stateNames.has(tr.from)) {
          diagnostics.push({
            severity: "error",
            code: "unknown-state",
            message: `transition references unknown state "${tr.from}" in "${sm.name}"`,
            location: tr.location,
          });
        }
        if (!stateNames.has(tr.to)) {
          diagnostics.push({
            severity: "error",
            code: "unknown-state",
            message: `transition references unknown state "${tr.to}" in "${sm.name}"`,
            location: tr.location,
          });
        }
      }
    }
  }

  // 4. Cross-reference checks for message/call types & relation exchanges
  for (const doc of site.documents) {
    for (const msg of doc.messages) {
      for (const field of msg.fields) {
        checkFieldRef(field.type, field.ref, field.element, field.location, symbols, diagnostics);
      }
    }
    for (const iface of doc.interfaces) {
      for (const call of [...iface.requests, ...iface.events]) {
        for (const arg of call.args) {
          checkFieldRef(arg.type, arg.ref, arg.element, arg.location, symbols, diagnostics);
        }
        if (
          call.returns !== undefined && !isScalarType(call.returns) && !symbols.has(call.returns)
        ) {
          diagnostics.push({
            severity: "error",
            code: "unresolved-ref",
            message: `call "${iface.name}.${call.name}" returns unknown type "${call.returns}"`,
            location: call.location,
          });
        }
        if (call.errors !== undefined && !symbols.has(call.errors)) {
          diagnostics.push({
            severity: "error",
            code: "unresolved-ref",
            message: `call "${iface.name}.${call.name}" names unknown error type "${call.errors}"`,
            location: call.location,
          });
        }
      }
    }
    for (const ex of doc.exchanges) {
      if (!calls.has(ex.request)) {
        diagnostics.push({
          severity: "error",
          code: "unresolved-exchange-call",
          message: `exchange "${ex.name}" references unknown request "${ex.request}"`,
          location: ex.location,
        });
      }
      for (const ans of ex.answer) {
        if (!calls.has(ans) && !symbols.has(ans)) {
          diagnostics.push({
            severity: "error",
            code: "unresolved-exchange-call",
            message: `exchange "${ex.name}" references unknown answer "${ans}"`,
            location: ex.location,
          });
        }
      }
    }
  }

  // 5. 100% invariant coverage in documentation/protocols/verification.xml
  const verificationDoc = site.documents.find((d) =>
    d.file === "documentation/protocols/verification.xml"
  );
  if (verificationDoc !== undefined) {
    const verificationText = [
      verificationDoc.doc.body,
      ...verificationDoc.sections.map((s) => s.body),
      ...verificationDoc.tables.flatMap((t) => t.rows.flat()),
    ].join("\n");
    for (const [id, entry] of invariants) {
      if (!verificationText.includes(id)) {
        diagnostics.push({
          severity: "error",
          code: "uncovered-invariant",
          message:
            `invariant "${id}" declared in ${entry.doc.file} is not cited in documentation/protocols/verification.xml`,
          location: entry.loc,
        });
      }
    }
  }

  return diagnostics;
}

function checkFieldRef(
  type: string,
  refName: string | undefined,
  element: string | undefined,
  location: SourceRef,
  symbols: ReadonlyMap<string, unknown>,
  diagnostics: Diagnostic[],
): void {
  if (type === "ref") {
    if (refName === undefined || !symbols.has(refName)) {
      diagnostics.push({
        severity: "error",
        code: "unresolved-ref",
        message: `field ref "${refName ?? ""}" does not match any declared enum or message`,
        location,
      });
    }
  } else if (type === "array") {
    if (element !== undefined && !isScalarType(element) && !symbols.has(element)) {
      diagnostics.push({
        severity: "error",
        code: "unresolved-ref",
        message: `array element type "${element}" does not match any scalar, enum, or message`,
        location,
      });
    }
  }
}

function checkMermaidBlocks(text: string, location: SourceRef, diagnostics: Diagnostic[]): void {
  for (const block of splitProse(text)) {
    if (block.kind === "literal" && isMermaidFence(block.lines)) {
      const rendered = renderDiagram(block.lines);
      if (!rendered.ok) {
        const detail = rendered.issues.map((i) => `${i.code}@L${i.line}`).join(", ");
        diagnostics.push({
          severity: "error",
          code: "invalid-mermaid",
          message: `mermaid diagram failed to compile (${detail})`,
          location,
        });
      }
    }
  }
}

/**
 * Strict validator for Nodus XML protocol contracts, exchange relations, and invariants.
 *
 * @module
 */

import { type Diagnostic, isScalarType, type SourceRef, type SpecModel } from "./ir.ts";

const INV_ID = /^INV-[A-Z]+-\d{2}$/;

export function validateSpec(model: SpecModel): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const symbols = new Set<string>();
  const calls = new Set<string>();
  const invIds = new Set<string>();

  const register = (name: string, loc: SourceRef): void => {
    if (symbols.has(name)) {
      diagnostics.push({
        severity: "error",
        code: "duplicate-symbol",
        message: `duplicate symbol "${name}"`,
        location: loc,
      });
    } else {
      symbols.add(name);
    }
  };

  for (const doc of model.documents) {
    if (doc.part === "protocol") {
      for (const sec of doc.sections) {
        diagnostics.push({
          severity: "error",
          code: "section-on-a-contract",
          message: `contract ${doc.file} must not declare <section name="${sec.name}">`,
          location: sec.location,
        });
      }
      for (const ex of doc.exchanges) {
        diagnostics.push({
          severity: "error",
          code: "rule-on-a-contract",
          message: `contract ${doc.file} must not declare <exchange name="${ex.name}">`,
          location: ex.location,
        });
      }
      for (const inv of doc.invariants) {
        diagnostics.push({
          severity: "error",
          code: "rule-on-a-contract",
          message: `contract ${doc.file} must not declare <invariant id="${inv.id}">`,
          location: inv.location,
        });
      }
    } else if (doc.part !== "relation") {
      for (const ex of doc.exchanges) {
        diagnostics.push({
          severity: "error",
          code: "exchange-outside-relation",
          message: `<exchange name="${ex.name}"> must live in a part="relation" file`,
          location: ex.location,
        });
      }
    }

    for (const en of doc.enums) register(en.name, en.location);
    for (const msg of doc.messages) register(msg.name, msg.location);
    for (const iface of doc.interfaces) {
      register(iface.name, iface.location);
      for (const req of iface.requests) calls.add(`${iface.name}.${req.name}`);
      for (const ev of iface.events) calls.add(`${iface.name}.${ev.name}`);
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
      if (invIds.has(inv.id)) {
        diagnostics.push({
          severity: "error",
          code: "duplicate-invariant",
          message: `duplicate invariant "${inv.id}"`,
          location: inv.location,
        });
      } else {
        invIds.add(inv.id);
      }
      if (inv.verify.trim() === "") {
        diagnostics.push({
          severity: "error",
          code: "uncovered-invariant",
          message: `invariant "${inv.id}" is missing its verify="..." enforcement reference`,
          location: inv.location,
        });
      }
    }
  }

  for (const doc of model.documents) {
    for (const msg of doc.messages) {
      for (const field of msg.fields) {
        checkType(field.type, field.ref, field.element, field.location, symbols, diagnostics);
      }
    }
    for (const iface of doc.interfaces) {
      for (const call of [...iface.requests, ...iface.events]) {
        for (const arg of call.args) {
          checkType(arg.type, arg.ref, arg.element, arg.location, symbols, diagnostics);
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
            message: `call "${iface.name}.${call.name}" references unknown error "${call.errors}"`,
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

  return diagnostics;
}

function checkType(
  type: string,
  refName: string | undefined,
  element: string | undefined,
  location: SourceRef,
  symbols: ReadonlySet<string>,
  diagnostics: Diagnostic[],
): void {
  if (type === "ref" && (refName === undefined || !symbols.has(refName))) {
    diagnostics.push({
      severity: "error",
      code: "unresolved-ref",
      message: `unresolved ref "${refName ?? ""}"`,
      location,
    });
  } else if (
    type === "array" && element !== undefined && !isScalarType(element) && !symbols.has(element)
  ) {
    diagnostics.push({
      severity: "error",
      code: "unresolved-ref",
      message: `unresolved array element "${element}"`,
      location,
    });
  }
}

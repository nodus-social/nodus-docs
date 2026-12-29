/**
 * Emits:
 *   1. Deterministic `spec/generated/protocol.json` (wired into Rust tests in `server-sdk`
 *      and `nodus-backend`).
 *   2. Starlight Markdown reference pages under `src/content/docs/protocols/reference/*.md`.
 *
 * @module
 */

import type { DataField, SpecDocument, SpecModel } from "./ir.ts";

export interface EmittedArtifact {
  readonly path: string;
  readonly content: string;
}

function yamlStr(value: string): string {
  return JSON.stringify(value);
}

function mdCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ").trim();
}

function fieldType(field: DataField): string {
  if (field.type === "ref") return `\`${field.ref ?? "unknown"}\``;
  if (field.type === "array") return `\`array<${field.element ?? "json"}>\``;
  return `\`${field.type}\``;
}

/** Deterministic `protocol.json` schema consumed by Rust conformance tests. */
export function emitProtocolJson(model: SpecModel): string {
  const payload = {
    protocol: model.protocol,
    contracts: model.contracts.map((c) => ({
      name: c.name,
      tree: c.tree,
      enums: c.enums.map((e) => ({
        name: e.name,
        crate: e.crate,
        summary: e.summary,
        entries: e.entries.map((entry) => ({
          name: entry.name,
          value: entry.value,
          summary: entry.summary,
        })),
      })),
      messages: c.messages.map((m) => ({
        name: m.name,
        crate: m.crate,
        summary: m.summary,
        fields: m.fields.map((f) => ({
          name: f.name,
          type: f.type,
          ...(f.ref !== undefined ? { ref: f.ref } : {}),
          ...(f.element !== undefined ? { element: f.element } : {}),
          optional: f.optional,
          summary: f.summary,
        })),
      })),
      interfaces: c.interfaces.map((iface) => ({
        name: iface.name,
        kind: iface.kind,
        crate: iface.crate,
        version: iface.version,
        summary: iface.summary,
        requests: iface.requests.map((r) => ({
          name: r.name,
          ...(r.method !== undefined ? { method: r.method } : {}),
          ...(r.path !== undefined ? { path: r.path } : {}),
          ...(r.returns !== undefined ? { returns: r.returns } : {}),
          ...(r.errors !== undefined ? { errors: r.errors } : {}),
          summary: r.summary,
          args: r.args.map((a) => ({
            name: a.name,
            type: a.type,
            ...(a.ref !== undefined ? { ref: a.ref } : {}),
            ...(a.element !== undefined ? { element: a.element } : {}),
            optional: a.optional,
            summary: a.summary,
          })),
        })),
        events: iface.events.map((ev) => ({
          name: ev.name,
          summary: ev.summary,
          args: ev.args.map((a) => ({
            name: a.name,
            type: a.type,
            ...(a.ref !== undefined ? { ref: a.ref } : {}),
            ...(a.element !== undefined ? { element: a.element } : {}),
            optional: a.optional,
            summary: a.summary,
          })),
        })),
      })),
    })),
    relations: model.relations.map((r) => ({
      name: r.name,
      exchanges: r.exchanges.map((ex) => ({
        name: ex.name,
        request: ex.request,
        answer: ex.answer,
        ...(ex.ordering !== undefined ? { ordering: ex.ordering } : {}),
        idempotent: ex.idempotent,
        summary: ex.summary,
      })),
    })),
    invariants: [...model.invariants]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((inv) => ({
        id: inv.id,
        book: inv.book,
        severity: inv.severity,
        title: inv.title,
        verify: inv.verify,
        statement: inv.statement,
      })),
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}

function renderContractMd(doc: SpecDocument): string {
  const lines: string[] = [
    "---",
    `title: ${yamlStr(doc.title)}`,
    `description: ${yamlStr(doc.summary)}`,
    "---",
    "",
    `<!-- GENERATED FROM ${doc.file} — DO NOT EDIT DIRECTLY -->`,
    "",
    `> Pure wire contract (\`part="protocol"\`) generated from \`${doc.file}\`. Verified against \`server-sdk/crates/sync-protocol\` via \`protocol.json\`.`,
    "",
  ];

  for (const en of doc.enums) {
    lines.push(`## enum \`${en.name}\``, "");
    if (en.summary) lines.push(en.summary, "");
    lines.push("| Variant | Value | Meaning |", "| --- | --- | --- |");
    for (const entry of en.entries) {
      lines.push(`| \`${entry.name}\` | ${entry.value} | ${mdCell(entry.summary)} |`);
    }
    lines.push("");
  }

  for (const msg of doc.messages) {
    lines.push(`## struct \`${msg.name}\``, "");
    if (msg.summary) lines.push(msg.summary, "");
    lines.push("| Field | Type | Optional | Description |", "| --- | --- | --- | --- |");
    for (const f of msg.fields) {
      lines.push(
        `| \`${f.name}\` | ${fieldType(f)} | ${f.optional ? "yes" : "no"} | ${mdCell(f.summary)} |`,
      );
    }
    lines.push("");
  }

  for (const iface of doc.interfaces) {
    lines.push(`## interface \`${iface.name}\` (\`${iface.kind}\`)`, "");
    if (iface.summary) lines.push(iface.summary, "");
    for (const req of iface.requests) {
      const route = req.method && req.path ? ` — \`${req.method} ${req.path}\`` : "";
      lines.push(`### \`${req.name}\`${route}`, "");
      if (req.summary) lines.push(req.summary, "");
      if (req.args.length > 0) {
        lines.push("| Parameter | Type | Optional | Description |", "| --- | --- | --- | --- |");
        for (const a of req.args) {
          lines.push(
            `| \`${a.name}\` | ${fieldType(a)} | ${a.optional ? "yes" : "no"} | ${
              mdCell(a.summary)
            } |`,
          );
        }
        lines.push("");
      }
    }
    for (const ev of iface.events) {
      lines.push(`### event \`${ev.name}\``, "");
      if (ev.summary) lines.push(ev.summary, "");
      if (ev.args.length > 0) {
        lines.push("| Field | Type | Description |", "| --- | --- | --- |");
        for (const a of ev.args) {
          lines.push(`| \`${a.name}\` | ${fieldType(a)} | ${mdCell(a.summary)} |`);
        }
        lines.push("");
      }
    }
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function renderRelationMd(doc: SpecDocument): string {
  const lines: string[] = [
    "---",
    `title: ${yamlStr(doc.title)}`,
    `description: ${yamlStr(doc.summary)}`,
    "---",
    "",
    `<!-- GENERATED FROM ${doc.file} — DO NOT EDIT DIRECTLY -->`,
    "",
  ];
  for (const sec of doc.sections) {
    lines.push(`## ${sec.title}`, "", sec.body.trim(), "");
  }
  lines.push("## Exchanges", "");
  for (const ex of doc.exchanges) {
    const answers = ex.answer.map((a) => `\`${a}\``).join(", ");
    const flags = [
      ex.idempotent ? "idempotent" : "non-idempotent",
      ex.ordering ? `ordering: ${ex.ordering}` : "",
    ].filter((s) => s !== "").join(", ");
    lines.push(`### \`${ex.name}\``, "");
    lines.push(`- **Request:** \`${ex.request}\` → **Answer:** ${answers} (${flags})`);
    if (ex.summary) lines.push(`- ${ex.summary}`);
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function renderInvariantsMd(model: SpecModel): string {
  const lines: string[] = [
    "---",
    'title: "Invariant Verification Matrix"',
    'description: "Canonical registry of verified INV-* rules across all four Nodus books."',
    "---",
    "",
    "<!-- GENERATED FROM spec/invariants.xml — DO NOT EDIT DIRECTLY -->",
    "",
    "Every invariant declared in `spec/invariants.xml` carries an explicit verification method enforced by `deno task spec:check`.",
    "",
    "| ID | Book | Severity | Title | Verification / Enforcement |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const inv of [...model.invariants].sort((a, b) => a.id.localeCompare(b.id))) {
    lines.push(
      `| \`${inv.id}\` | ${mdCell(inv.book)} | ${inv.severity.toUpperCase()} | ${
        mdCell(inv.title)
      } | ${mdCell(inv.verify)} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

export function emitAllArtifacts(model: SpecModel): EmittedArtifact[] {
  const out: EmittedArtifact[] = [
    { path: "spec/generated/protocol.json", content: emitProtocolJson(model) },
    {
      path: "src/content/docs/protocols/reference/invariants.md",
      content: renderInvariantsMd(model),
    },
  ];
  for (const c of model.contracts) {
    out.push({
      path: `src/content/docs/protocols/reference/${c.slug}.md`,
      content: renderContractMd(c),
    });
  }
  for (const r of model.relations) {
    out.push({
      path: `src/content/docs/protocols/reference/${r.slug}.md`,
      content: renderRelationMd(r),
    });
  }
  return out;
}

/**
 * Loads XML spec files under `spec/` into `SpecModel`.
 *
 * @module
 */

import {
  type CallDecl,
  type DataField,
  type EnumDecl,
  type ExchangeDecl,
  type FieldType,
  type InterfaceDecl,
  type InvariantDecl,
  isScalarType,
  type MessageDecl,
  type SectionSummary,
  type SourceRef,
  type SpecDocument,
  type SpecModel,
  type SpecPart,
} from "./ir.ts";
import { parseXml, type XmlElement, XmlError } from "./xml.ts";

export interface SourceFile {
  readonly file: string;
  readonly text: string;
}

function ref(el: XmlElement): SourceRef {
  return { file: el.location.file, line: el.location.line, column: el.location.column };
}

function attr(el: XmlElement, name: string): string | undefined {
  const v = el.attributes.get(name);
  return v !== undefined && v !== "" ? v : undefined;
}

function reqAttr(el: XmlElement, name: string): string {
  const v = attr(el, name);
  if (v === undefined) {
    throw new XmlError(`<${el.name}> missing required attribute "${name}"`, el.location);
  }
  return v;
}

function intAttr(el: XmlElement, name: string, fallback: number): number {
  const raw = attr(el, name);
  if (raw === undefined) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) {
    throw new XmlError(`<${el.name}> attribute "${name}" must be integer`, el.location);
  }
  return n;
}

function descInfo(el: XmlElement): { summary: string; sections: SectionSummary[] } {
  const desc = el.children.find((c) => c.name === "description");
  if (desc === undefined) return { summary: "", sections: [] };
  const sections = desc.children
    .filter((c) => c.name === "section")
    .map((s) => ({
      name: reqAttr(s, "name"),
      title: attr(s, "title") ?? reqAttr(s, "name"),
      body: s.text,
      location: ref(s),
    }));
  return { summary: attr(desc, "summary") ?? "", sections };
}

function parseField(el: XmlElement): DataField {
  const rawType = reqAttr(el, "type");
  let type: FieldType;
  if (rawType === "ref" || rawType === "array" || isScalarType(rawType)) {
    type = rawType;
  } else {
    throw new XmlError(`unknown field type "${rawType}"`, el.location);
  }
  const refName = attr(el, "ref");
  const element = attr(el, "element");
  return {
    name: reqAttr(el, "name"),
    type,
    ...(refName !== undefined ? { ref: refName } : {}),
    ...(element !== undefined ? { element } : {}),
    optional: attr(el, "optional") === "true",
    summary: attr(el, "summary") ?? "",
    location: ref(el),
  };
}

function parseEnum(el: XmlElement): EnumDecl {
  const { summary } = descInfo(el);
  return {
    name: reqAttr(el, "name"),
    crate: attr(el, "crate") ?? "",
    summary,
    entries: el.children
      .filter((c) => c.name === "entry")
      .map((entry, idx) => ({
        name: reqAttr(entry, "name"),
        value: intAttr(entry, "value", idx),
        summary: attr(entry, "summary") ?? "",
        location: ref(entry),
      })),
    location: ref(el),
  };
}

function parseMessage(el: XmlElement): MessageDecl {
  const { summary } = descInfo(el);
  return {
    name: reqAttr(el, "name"),
    crate: attr(el, "crate") ?? "",
    summary,
    fields: el.children.filter((c) => c.name === "field").map(parseField),
    location: ref(el),
  };
}

function parseCall(el: XmlElement, kind: "request" | "event"): CallDecl {
  const method = attr(el, "method");
  const path = attr(el, "path");
  const returns = attr(el, "returns");
  const errors = attr(el, "errors");
  return {
    kind,
    name: reqAttr(el, "name"),
    ...(method !== undefined ? { method } : {}),
    ...(path !== undefined ? { path } : {}),
    ...(returns !== undefined ? { returns } : {}),
    ...(errors !== undefined ? { errors } : {}),
    summary: attr(el, "summary") ?? "",
    args: el.children.filter((c) => c.name === "arg").map(parseField),
    location: ref(el),
  };
}

function parseInterface(el: XmlElement): InterfaceDecl {
  const { summary } = descInfo(el);
  const rawKind = attr(el, "kind") ?? "http";
  const kind = rawKind === "stream" || rawKind === "trait" ? rawKind : "http";
  return {
    name: reqAttr(el, "name"),
    kind,
    crate: attr(el, "crate") ?? "",
    version: intAttr(el, "version", 1),
    summary,
    requests: el.children.filter((c) => c.name === "request").map((c) => parseCall(c, "request")),
    events: el.children.filter((c) => c.name === "event").map((c) => parseCall(c, "event")),
    location: ref(el),
  };
}

function parseExchange(el: XmlElement): ExchangeDecl {
  const { summary } = descInfo(el);
  const ordering = attr(el, "ordering");
  return {
    name: reqAttr(el, "name"),
    request: reqAttr(el, "request"),
    answer: (attr(el, "answer") ?? "").split(/\s+/).filter((s) => s !== ""),
    ...(ordering !== undefined ? { ordering } : {}),
    idempotent: attr(el, "idempotent") === "true",
    summary,
    location: ref(el),
  };
}

function parseInvariant(el: XmlElement): InvariantDecl {
  const rawSev = attr(el, "severity") ?? "must";
  return {
    id: reqAttr(el, "id"),
    book: attr(el, "book") ?? "General",
    severity: rawSev === "should" ? "should" : "must",
    title: attr(el, "title") ?? reqAttr(el, "id"),
    verify: attr(el, "verify") ?? "",
    statement: el.text.trim(),
    location: ref(el),
  };
}

function parseDocument(source: SourceFile): SpecDocument {
  const root = parseXml(source.text, source.file);
  if (root.name !== "protocol" && root.name !== "doc") {
    throw new XmlError(`expected <protocol> or <doc>, got <${root.name}>`, root.location);
  }
  const partRaw = attr(root, "part") ?? "protocol";
  if (partRaw !== "protocol" && partRaw !== "relation" && partRaw !== "design") {
    throw new XmlError(`invalid part="${partRaw}"`, root.location);
  }
  const part: SpecPart = partRaw;
  const fileName = source.file.split("/").pop() ?? source.file;
  const slug = fileName.replace(/\.xml$/i, "").replace(/_/g, "-");
  const tree = slug === "shared-types" ? "shared" : "nodus-sync";

  const { summary, sections } = descInfo(root);
  const enums: EnumDecl[] = [];
  const messages: MessageDecl[] = [];
  const interfaces: InterfaceDecl[] = [];
  const exchanges: ExchangeDecl[] = [];
  const invariants: InvariantDecl[] = [];

  for (const child of root.children) {
    switch (child.name) {
      case "description":
      case "import":
        break;
      case "enum":
        enums.push(parseEnum(child));
        break;
      case "message":
        messages.push(parseMessage(child));
        break;
      case "interface":
        interfaces.push(parseInterface(child));
        break;
      case "exchange":
        exchanges.push(parseExchange(child));
        break;
      case "invariant":
        invariants.push(parseInvariant(child));
        break;
      default:
        throw new XmlError(`unknown element <${child.name}>`, child.location);
    }
  }

  return {
    file: source.file,
    name: reqAttr(root, "name"),
    title: attr(root, "title") ?? slug,
    slug,
    part,
    tree,
    summary,
    sections,
    enums,
    messages,
    interfaces,
    exchanges,
    invariants,
  };
}

export function loadSpec(sources: readonly SourceFile[]): SpecModel {
  const documents = [...sources]
    .sort((a, b) => a.file.localeCompare(b.file))
    .map(parseDocument);
  return {
    protocol: "nodus.sync.v1",
    documents,
    contracts: documents.filter((d) => d.part === "protocol"),
    relations: documents.filter((d) => d.part === "relation"),
    invariants: documents.flatMap((d) => d.invariants),
  };
}

/**
 * XML loader turning authored files under `documentation/` into `DocSiteModel`.
 *
 * Directory structure determines book and strict authoring rules:
 *   - `documentation/hosting/*.xml`               -> Book 1 (Hosting, part="design")
 *   - `documentation/protocols/*.xml`             -> Book 2 (Protocols guides, part="design")
 *   - `documentation/protocols/contracts/*.xml`   -> Book 2 (Pure wire contracts, part="protocol")
 *   - `documentation/protocols/relations/*.xml`   -> Book 2 (Exchange rules, part="relation")
 *   - `documentation/backend/*.xml`               -> Book 3 (Backend, part="design" | "logic")
 *   - `documentation/frontend-sdk/*.xml`          -> Book 4 (Frontend & SDK, part="design" | "logic")
 *
 * @module
 */

import {
  type BookId,
  type CallDecl,
  type CallKind,
  type ContractTree,
  type DataField,
  type DocDocument,
  type DocSiteModel,
  type Documentation,
  type DocumentFamily,
  type EnumDecl,
  type EnumEntry,
  type ExchangeDecl,
  type FieldType,
  type FormulaDecl,
  type ImportDecl,
  type InterfaceDecl,
  type InterfaceKind,
  type InvariantDecl,
  type InvariantSeverity,
  isScalarType,
  type MessageDecl,
  type MessageKind,
  type NarrativeSection,
  type ProtocolPart,
  type SourceRef,
  type StateDecl,
  type StateMachineDecl,
  type TableSpecDecl,
  type TransitionDecl,
} from "./ir.ts";
import { parseXml, type XmlElement, XmlError } from "./xml.ts";

export interface SourceFile {
  readonly file: string;
  readonly text: string;
}

function ref(_file: string, el: XmlElement): SourceRef {
  return { file: el.location.file, line: el.location.line, column: el.location.column };
}

function humanize(slug: string): string {
  return slug
    .replace(/\.xml$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function attr(el: XmlElement, name: string): string | undefined {
  const val = el.attributes.get(name);
  return val !== undefined && val !== "" ? val : undefined;
}

function requiredAttr(el: XmlElement, name: string, _file: string): string {
  const val = attr(el, name);
  if (val === undefined) {
    throw new XmlError(
      `<${el.name}> missing required attribute "${name}"`,
      el.location,
    );
  }
  return val;
}

function intAttr(el: XmlElement, name: string, fallback: number, _file: string): number {
  const raw = attr(el, name);
  if (raw === undefined) return fallback;
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num)) {
    throw new XmlError(
      `<${el.name}> attribute "${name}" must be an integer, got "${raw}"`,
      el.location,
    );
  }
  return num;
}

function classifyPath(
  file: string,
): { book: BookId; family: DocumentFamily; feature: string; tree: ContractTree } {
  const rel = file.replace(/^documentation\//, "");
  const parts = rel.split("/");
  const fileName = parts[parts.length - 1] ?? rel;
  const feature = fileName.replace(/\.xml$/i, "");

  if (parts[0] === "hosting") {
    return { book: "hosting", family: "hosting", feature, tree: "shared" };
  }
  if (parts[0] === "protocols") {
    if (parts[1] === "contracts") {
      const tree: ContractTree = feature === "shared_types" ? "shared" : "nodus-sync";
      return { book: "protocols", family: "contract", feature, tree };
    }
    if (parts[1] === "relations") {
      return { book: "protocols", family: "relation", feature, tree: "nodus-sync" };
    }
    return { book: "protocols", family: "protocols_guide", feature, tree: "shared" };
  }
  if (parts[0] === "backend") {
    return { book: "backend", family: "backend", feature, tree: "shared" };
  }
  if (parts[0] === "frontend-sdk") {
    return { book: "frontend_sdk", family: "frontend_sdk", feature, tree: "shared" };
  }
  throw new XmlError(
    `document "${file}" is outside the four Nodus doc books (hosting/, protocols/, backend/, frontend-sdk/)`,
    { file, line: 1, column: 1 },
  );
}

function parseDocBlock(
  el: XmlElement,
  file: string,
): { doc: Documentation; sections: NarrativeSection[] } {
  const desc = el.children.find((c) => c.name === "description");
  if (desc === undefined) {
    return { doc: { summary: "", body: "" }, sections: [] };
  }
  const summary = attr(desc, "summary") ?? "";
  const sections: NarrativeSection[] = [];
  for (const child of desc.children) {
    if (child.name === "section") {
      sections.push({
        name: requiredAttr(child, "name", file),
        title: attr(child, "title") ?? humanize(requiredAttr(child, "name", file)),
        body: child.text,
        location: ref(file, child),
      });
    }
  }
  return { doc: { summary, body: desc.text }, sections };
}

function parseField(el: XmlElement, file: string): DataField {
  const rawType = requiredAttr(el, "type", file);
  let type: FieldType;
  if (rawType === "ref" || rawType === "array" || isScalarType(rawType)) {
    type = rawType;
  } else {
    throw new XmlError(`unknown field type "${rawType}"`, el.location);
  }
  const refName = attr(el, "ref");
  const element = attr(el, "element");
  return {
    name: requiredAttr(el, "name", file),
    type,
    ...(refName !== undefined ? { ref: refName } : {}),
    ...(element !== undefined ? { element } : {}),
    optional: attr(el, "optional") === "true",
    summary: attr(el, "summary") ?? "",
    location: ref(file, el),
  };
}

function parseEnum(el: XmlElement, file: string): EnumDecl {
  const { doc } = parseDocBlock(el, file);
  const entries: EnumEntry[] = el.children
    .filter((c) => c.name === "entry")
    .map((entry, idx) => ({
      name: requiredAttr(entry, "name", file),
      value: intAttr(entry, "value", idx, file),
      summary: attr(entry, "summary") ?? "",
      location: ref(file, entry),
    }));
  return {
    name: requiredAttr(el, "name", file),
    crate: attr(el, "crate") ?? "",
    since: intAttr(el, "since", 1, file),
    doc,
    entries,
    location: ref(file, el),
  };
}

function parseMessage(el: XmlElement, file: string): MessageDecl {
  const { doc } = parseDocBlock(el, file);
  const rawKind = attr(el, "kind") ?? "struct";
  const kind: MessageKind = (
      rawKind === "request" || rawKind === "response" || rawKind === "event" || rawKind === "config"
    )
    ? rawKind
    : "struct";
  const fields = el.children.filter((c) => c.name === "field").map((f) => parseField(f, file));
  return {
    name: requiredAttr(el, "name", file),
    kind,
    crate: attr(el, "crate") ?? "",
    since: intAttr(el, "since", 1, file),
    doc,
    fields,
    location: ref(file, el),
  };
}

function parseCall(el: XmlElement, kind: CallKind, file: string): CallDecl {
  const method = attr(el, "method");
  const path = attr(el, "path");
  const returns = attr(el, "returns");
  const errors = attr(el, "errors");
  const args = el.children.filter((c) => c.name === "arg").map((a) => parseField(a, file));
  return {
    kind,
    name: requiredAttr(el, "name", file),
    ...(method !== undefined ? { method } : {}),
    ...(path !== undefined ? { path } : {}),
    since: intAttr(el, "since", 1, file),
    ...(returns !== undefined ? { returns } : {}),
    ...(errors !== undefined ? { errors } : {}),
    doc: { summary: attr(el, "summary") ?? "", body: el.text },
    args,
    location: ref(file, el),
  };
}

function parseInterface(el: XmlElement, file: string): InterfaceDecl {
  const { doc } = parseDocBlock(el, file);
  const rawKind = attr(el, "kind") ?? "http";
  const kind: InterfaceKind = rawKind === "stream" || rawKind === "trait" ? rawKind : "http";
  const requests = el.children
    .filter((c) => c.name === "request")
    .map((c) => parseCall(c, "request", file));
  const events = el.children
    .filter((c) => c.name === "event")
    .map((c) => parseCall(c, "event", file));
  return {
    name: requiredAttr(el, "name", file),
    kind,
    crate: attr(el, "crate") ?? "",
    version: intAttr(el, "version", 1, file),
    doc,
    requests,
    events,
    location: ref(file, el),
  };
}

function parseExchange(el: XmlElement, file: string): ExchangeDecl {
  const { doc } = parseDocBlock(el, file);
  const ordering = attr(el, "ordering");
  const answerRaw = attr(el, "answer") ?? "";
  return {
    name: requiredAttr(el, "name", file),
    request: requiredAttr(el, "request", file),
    answer: answerRaw.split(/\s+/).filter((s) => s !== ""),
    ...(ordering !== undefined ? { ordering } : {}),
    idempotent: attr(el, "idempotent") === "true",
    doc,
    location: ref(file, el),
  };
}

function parseStateMachine(el: XmlElement, file: string): StateMachineDecl {
  const { doc } = parseDocBlock(el, file);
  const states: StateDecl[] = el.children
    .filter((c) => c.name === "state")
    .map((s) => ({
      name: requiredAttr(s, "name", file),
      initial: attr(s, "initial") === "true",
      terminal: attr(s, "terminal") === "true",
      summary: attr(s, "summary") ?? "",
      location: ref(file, s),
    }));
  const transitions: TransitionDecl[] = el.children
    .filter((c) => c.name === "transition")
    .map((t) => {
      const guard = attr(t, "guard");
      return {
        from: requiredAttr(t, "from", file),
        to: requiredAttr(t, "to", file),
        event: requiredAttr(t, "event", file),
        ...(guard !== undefined ? { guard } : {}),
        location: ref(file, t),
      };
    });
  return {
    name: requiredAttr(el, "name", file),
    doc,
    states,
    transitions,
    location: ref(file, el),
  };
}

function parseFormula(el: XmlElement, file: string): FormulaDecl {
  const { doc } = parseDocBlock(el, file);
  const expr = el.children.find((c) => c.name === "expression");
  return {
    name: requiredAttr(el, "name", file),
    doc,
    expression: expr?.text ?? el.text,
    location: ref(file, el),
  };
}

function parseInvariant(el: XmlElement, file: string): InvariantDecl {
  const rawSev = attr(el, "severity") ?? "must";
  const severity: InvariantSeverity = rawSev === "should" ? "should" : "must";
  return {
    id: requiredAttr(el, "id", file),
    title: attr(el, "title") ?? requiredAttr(el, "id", file),
    severity,
    statement: el.text.trim() !== "" ? el.text.trim() : (attr(el, "statement") ?? ""),
    location: ref(file, el),
  };
}

function parseTable(el: XmlElement, file: string): TableSpecDecl {
  const colsEl = el.children.find((c) => c.name === "columns");
  const columns = colsEl
    ? colsEl.children
      .filter((c) => c.name === "col")
      .map((c) => requiredAttr(c, "title", file))
    : [];
  const rows = el.children
    .filter((c) => c.name === "row")
    .map((r) => r.children.filter((c) => c.name === "cell").map((c) => c.text.trim()));
  return {
    name: requiredAttr(el, "name", file),
    title: attr(el, "title") ?? humanize(requiredAttr(el, "name", file)),
    columns,
    rows,
    location: ref(file, el),
  };
}

function parseDocument(source: SourceFile): DocDocument {
  const root = parseXml(source.text, source.file);
  if (root.name !== "doc" && root.name !== "protocol") {
    throw new XmlError(
      `expected root element <doc> or <protocol>, got <${root.name}>`,
      root.location,
    );
  }
  const { book, family, feature, tree } = classifyPath(source.file);
  const partRaw = attr(root, "part") ??
    (family === "contract" ? "protocol" : family === "relation" ? "relation" : "design");
  if (
    partRaw !== "protocol" && partRaw !== "design" && partRaw !== "relation" && partRaw !== "logic"
  ) {
    throw new XmlError(`invalid part="${partRaw}"`, root.location);
  }
  const part: ProtocolPart = partRaw;
  const name = requiredAttr(root, "name", source.file);
  const title = attr(root, "title") ?? humanize(feature);
  const version = intAttr(root, "version", 1, source.file);

  const { doc, sections } = parseDocBlock(root, source.file);
  const imports: ImportDecl[] = [];
  const enums: EnumDecl[] = [];
  const messages: MessageDecl[] = [];
  const interfaces: InterfaceDecl[] = [];
  const exchanges: ExchangeDecl[] = [];
  const stateMachines: StateMachineDecl[] = [];
  const formulas: FormulaDecl[] = [];
  const invariants: InvariantDecl[] = [];
  const tables: TableSpecDecl[] = [];

  for (const child of root.children) {
    switch (child.name) {
      case "description":
        break;
      case "import": {
        const rawTree = requiredAttr(child, "tree", source.file);
        const importedTree: ContractTree = rawTree === "nodus-sync" ? "nodus-sync" : "shared";
        imports.push({
          tree: importedTree,
          alias: attr(child, "alias") ?? importedTree,
          location: ref(source.file, child),
        });
        break;
      }
      case "enum":
        enums.push(parseEnum(child, source.file));
        break;
      case "message":
        messages.push(parseMessage(child, source.file));
        break;
      case "interface":
        interfaces.push(parseInterface(child, source.file));
        break;
      case "exchange":
        exchanges.push(parseExchange(child, source.file));
        break;
      case "state-machine":
        stateMachines.push(parseStateMachine(child, source.file));
        break;
      case "formula":
        formulas.push(parseFormula(child, source.file));
        break;
      case "invariant":
        invariants.push(parseInvariant(child, source.file));
        break;
      case "table-spec":
        tables.push(parseTable(child, source.file));
        break;
      default:
        throw new XmlError(
          `unknown element <${child.name}> in <${root.name}>`,
          child.location,
        );
    }
  }

  return {
    file: source.file,
    name,
    title,
    book,
    family,
    part,
    tree,
    feature,
    version,
    doc,
    imports,
    sections,
    enums,
    messages,
    interfaces,
    exchanges,
    stateMachines,
    formulas,
    invariants,
    tables,
  };
}

/** Loads all XML source files into a validated-ready `DocSiteModel`. */
export function loadSite(sources: readonly SourceFile[]): DocSiteModel {
  const documents = sources.map(parseDocument);
  const contracts = documents.filter((d) => d.family === "contract");
  const relations = documents.filter((d) => d.family === "relation");
  return { documents, contracts, relations };
}

/**
 * Minimal intermediate representation for the Nodus XML protocol spec compiler.
 *
 * Only machine-checked artifacts live in XML (`spec/contracts/*.xml`,
 * `spec/relations/*.xml`, `spec/invariants.xml`). Narrative docs live in
 * Starlight Markdown/MDX under `src/content/docs/`.
 *
 * @module
 */

export type SpecPart = "protocol" | "relation" | "design";

export interface SourceRef {
  readonly file: string;
  readonly line: number;
  readonly column: number;
}

export interface Diagnostic {
  readonly severity: "error" | "warning";
  readonly code: string;
  readonly message: string;
  readonly location: SourceRef;
}

export const SCALAR_TYPES = [
  "int",
  "uint",
  "int64",
  "uint64",
  "float",
  "double",
  "bool",
  "string",
  "bytes",
  "timestamp",
  "json",
] as const;

export type ScalarType = (typeof SCALAR_TYPES)[number];

export function isScalarType(name: string): name is ScalarType {
  return (SCALAR_TYPES as readonly string[]).includes(name);
}

export type FieldType = ScalarType | "ref" | "array";

export interface EnumEntry {
  readonly name: string;
  readonly value: number;
  readonly summary: string;
  readonly location: SourceRef;
}

export interface EnumDecl {
  readonly name: string;
  readonly crate: string;
  readonly summary: string;
  readonly entries: readonly EnumEntry[];
  readonly location: SourceRef;
}

export interface DataField {
  readonly name: string;
  readonly type: FieldType;
  readonly ref?: string;
  readonly element?: string;
  readonly optional: boolean;
  readonly summary: string;
  readonly location: SourceRef;
}

export interface MessageDecl {
  readonly name: string;
  readonly crate: string;
  readonly summary: string;
  readonly fields: readonly DataField[];
  readonly location: SourceRef;
}

export interface CallDecl {
  readonly kind: "request" | "event";
  readonly name: string;
  readonly method?: string;
  readonly path?: string;
  readonly returns?: string;
  readonly errors?: string;
  readonly summary: string;
  readonly args: readonly DataField[];
  readonly location: SourceRef;
}

export interface InterfaceDecl {
  readonly name: string;
  readonly kind: "http" | "stream" | "trait";
  readonly crate: string;
  readonly version: number;
  readonly summary: string;
  readonly requests: readonly CallDecl[];
  readonly events: readonly CallDecl[];
  readonly location: SourceRef;
}

export interface ExchangeDecl {
  readonly name: string;
  readonly request: string;
  readonly answer: readonly string[];
  readonly ordering?: string;
  readonly idempotent: boolean;
  readonly summary: string;
  readonly location: SourceRef;
}

export interface InvariantDecl {
  readonly id: string;
  readonly book: string;
  readonly severity: "must" | "should";
  readonly title: string;
  readonly verify: string;
  readonly statement: string;
  readonly location: SourceRef;
}

export interface SectionSummary {
  readonly name: string;
  readonly title: string;
  readonly body: string;
  readonly location: SourceRef;
}

export interface SpecDocument {
  readonly file: string;
  readonly name: string;
  readonly title: string;
  readonly slug: string;
  readonly part: SpecPart;
  readonly tree: string;
  readonly summary: string;
  readonly sections: readonly SectionSummary[];
  readonly enums: readonly EnumDecl[];
  readonly messages: readonly MessageDecl[];
  readonly interfaces: readonly InterfaceDecl[];
  readonly exchanges: readonly ExchangeDecl[];
  readonly invariants: readonly InvariantDecl[];
}

export interface SpecModel {
  readonly protocol: "nodus.sync.v1";
  readonly documents: readonly SpecDocument[];
  readonly contracts: readonly SpecDocument[];
  readonly relations: readonly SpecDocument[];
  readonly invariants: readonly InvariantDecl[];
}

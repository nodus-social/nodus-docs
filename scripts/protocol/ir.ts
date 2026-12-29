/**
 * Intermediate representation for the Nodus compilable documentation site.
 *
 * Four independent documentation books share one strict XML schema, deterministic
 * Mermaid->SVG compiler, cross-reference linker, and invariant verification matrix:
 *   1. `hosting`      — Server hosting, AIO, multi-role Docker, Caddy HTTP/3, operations
 *   2. `protocols`    — ActivityPub baseline, Misskey hybrid federation, Nodus Sync v1
 *                       (including pure `part="protocol"` wire contracts & `part="relation"` rules)
 *   3. `backend`      — `nodus-backend`, `server-sdk`, `recommender`, storage & services
 *   4. `frontend_sdk` — Provided HTTP/SSE/WS APIs, `nodus-sdk`, and `nodus-web`
 *
 * @module
 */

export type BookId = "hosting" | "protocols" | "backend" | "frontend_sdk";

export const BOOK_IDS: readonly BookId[] = [
  "hosting",
  "protocols",
  "backend",
  "frontend_sdk",
];

export const BOOK_META: Readonly<
  Record<
    BookId,
    {
      readonly slug: string;
      readonly label: string;
      readonly title: string;
      readonly summary: string;
    }
  >
> = {
  hosting: {
    slug: "hosting",
    label: "1. Hosting",
    title: "Server Hosting & Operations",
    summary:
      "Deploy and operate Nodus using Nodus AIO, multi-role Docker Compose, or the umbrella binary with HTTP/3 edge routing.",
  },
  protocols: {
    slug: "protocols",
    label: "2. Protocols",
    title: "Protocols & Federation",
    summary:
      "ActivityPub baseline, Misskey hybrid federation, and the Nodus Sync Protocol v1 (nodus.sync.v1) specification, contracts, and exchanges.",
  },
  backend: {
    slug: "backend",
    label: "3. Backend",
    title: "Backend Development",
    summary:
      "Engineering guides for nodus-backend (Rust 2021), nodus-server-sdk (Rust 2024), storage migrations, services, backfill, and nodus-recommender.",
  },
  frontend_sdk: {
    slug: "frontend-sdk",
    label: "4. Frontend & SDK",
    title: "Frontend, Provided APIs & Nodus SDK",
    summary:
      "HTTP/SSE/WS API surfaces, the matrix-rust-sdk-inspired nodus-sdk client state machine, and the nodus-web Leptos SSR/CSR frontend.",
  },
};

export type ContractTree = "shared" | "nodus-sync";

export const CONTRACT_TREES: readonly ContractTree[] = ["shared", "nodus-sync"];

export type ProtocolPart = "protocol" | "design" | "relation" | "logic";

export type DocumentFamily =
  | "hosting"
  | "protocols_guide"
  | "contract"
  | "relation"
  | "backend"
  | "frontend_sdk";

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

export interface ImportDecl {
  readonly tree: ContractTree;
  readonly alias: string;
  readonly location: SourceRef;
}

export interface NarrativeSection {
  readonly name: string;
  readonly title: string;
  readonly body: string;
  readonly location: SourceRef;
}

export interface Documentation {
  readonly summary: string;
  readonly body: string;
}

export interface EnumEntry {
  readonly name: string;
  readonly value: number;
  readonly summary: string;
  readonly location: SourceRef;
}

export interface EnumDecl {
  readonly name: string;
  readonly crate: string;
  readonly since: number;
  readonly doc: Documentation;
  readonly entries: readonly EnumEntry[];
  readonly location: SourceRef;
}

export type MessageKind = "struct" | "request" | "response" | "event" | "config";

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
  readonly kind: MessageKind;
  readonly crate: string;
  readonly since: number;
  readonly doc: Documentation;
  readonly fields: readonly DataField[];
  readonly location: SourceRef;
}

export type InterfaceKind = "http" | "stream" | "trait";
export type CallKind = "request" | "event";

export interface CallDecl {
  readonly kind: CallKind;
  readonly name: string;
  readonly method?: string;
  readonly path?: string;
  readonly since: number;
  readonly returns?: string;
  readonly errors?: string;
  readonly doc: Documentation;
  readonly args: readonly DataField[];
  readonly location: SourceRef;
}

export interface InterfaceDecl {
  readonly name: string;
  readonly kind: InterfaceKind;
  readonly crate: string;
  readonly version: number;
  readonly doc: Documentation;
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
  readonly doc: Documentation;
  readonly location: SourceRef;
}

export interface StateDecl {
  readonly name: string;
  readonly initial: boolean;
  readonly terminal: boolean;
  readonly summary: string;
  readonly location: SourceRef;
}

export interface TransitionDecl {
  readonly from: string;
  readonly to: string;
  readonly event: string;
  readonly guard?: string;
  readonly location: SourceRef;
}

export interface StateMachineDecl {
  readonly name: string;
  readonly doc: Documentation;
  readonly states: readonly StateDecl[];
  readonly transitions: readonly TransitionDecl[];
  readonly location: SourceRef;
}

export interface FormulaDecl {
  readonly name: string;
  readonly doc: Documentation;
  readonly expression: string;
  readonly location: SourceRef;
}

export type InvariantSeverity = "must" | "should";

export interface InvariantDecl {
  readonly id: string;
  readonly title: string;
  readonly severity: InvariantSeverity;
  readonly statement: string;
  readonly location: SourceRef;
}

export interface TableSpecDecl {
  readonly name: string;
  readonly title: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly location: SourceRef;
}

export interface DocDocument {
  readonly file: string;
  readonly name: string;
  readonly title: string;
  readonly book: BookId;
  readonly family: DocumentFamily;
  readonly part: ProtocolPart;
  readonly tree: ContractTree;
  readonly feature: string;
  readonly version: number;
  readonly doc: Documentation;
  readonly imports: readonly ImportDecl[];
  readonly sections: readonly NarrativeSection[];
  readonly enums: readonly EnumDecl[];
  readonly messages: readonly MessageDecl[];
  readonly interfaces: readonly InterfaceDecl[];
  readonly exchanges: readonly ExchangeDecl[];
  readonly stateMachines: readonly StateMachineDecl[];
  readonly formulas: readonly FormulaDecl[];
  readonly invariants: readonly InvariantDecl[];
  readonly tables: readonly TableSpecDecl[];
}

export interface DocSiteModel {
  readonly documents: readonly DocDocument[];
  readonly contracts: readonly DocDocument[];
  readonly relations: readonly DocDocument[];
}

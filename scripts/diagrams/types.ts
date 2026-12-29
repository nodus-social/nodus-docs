/**
 * The diagram intermediate representation.
 *
 * A diagram in the documentation is authored as a fenced `mermaid` block inside a
 * section's prose, because that is where the sentence that needs it already lives. It is
 * not handed to a Mermaid implementation at build time: the encoding it produces is not
 * canonical and its measurements come from the host's fonts, so the same XML would emit
 * different bytes on two machines and `deno task check` would never settle.
 *
 * So the source is compiled here instead: parsed into this IR, laid out with fixed
 * metrics, and emitted as SVG by `svg.ts`. Every coordinate is an integer derived from
 * declaration order, which is what makes the output byte-identical for identical input.
 *
 * @module
 */

/** Which diagram a fence declares. */
export type DiagramKind = "sequence" | "flowchart" | "state";

/** Reading direction of a node graph; a sequence diagram ignores it. */
export type DiagramDirection = "TD" | "LR";

/** One lifeline column of a sequence diagram, in order of first mention. */
export interface Participant {
  /** Short name used in the source and by messages. */
  readonly id: string;
  /** Text drawn in the participant's box. */
  readonly label: string;
}

/** One arrow of a sequence diagram. */
export interface Message {
  /** Participant the arrow leaves. */
  readonly from: string;
  /** Participant the arrow arrives at. */
  readonly to: string;
  /** Text above the arrow. */
  readonly label: string;
  /** Dashed arrows are used for replies. */
  readonly dashed: boolean;
  /** A filled head is a synchronous call, an open head an answer. */
  readonly arrow: "filled" | "open";
}

/** One note attached to a participant. */
export interface Note {
  /** Participant the note is drawn over. */
  readonly over: string;
  /** Second participant, when the note spans the gap between two columns. */
  readonly overEnd: string | null;
  /** Note text. */
  readonly text: string;
}

/** Shape of a node in a graph diagram. */
export type NodeShape = "box" | "round" | "diamond" | "initial" | "final";

/** One state or flowchart node. */
export interface DiagramNode {
  /** Identifier used by edges. */
  readonly id: string;
  /** Text drawn in the node. */
  readonly label: string;
  /** Box, rounded box, decision diamond, or one of the two terminal markers. */
  readonly shape: NodeShape;
}

/** One edge between two nodes. */
export interface DiagramEdge {
  /** Source node id. */
  readonly from: string;
  /** Target node id. */
  readonly to: string;
  /** Optional label drawn beside the edge. */
  readonly label: string;
  /** Dashed edges are drawn dotted, as Mermaid's `-.->` asks. */
  readonly dashed: boolean;
  /** `[*]` targets mean "leaves the diagram", which is what a terminal marker says. */
  readonly terminal: boolean;
}

/** One step of a sequence diagram: an arrow or a note, in authored order. */
export type SequenceItem =
  | { readonly kind: "message"; readonly message: Message }
  | { readonly kind: "note"; readonly note: Note };

/** A compiled diagram. */
export interface Diagram {
  /** Which kind of picture this is. */
  readonly kind: DiagramKind;
  /** Reading direction for the node kinds. */
  readonly direction: DiagramDirection;
  /** Sequence columns, empty for node kinds. */
  readonly participants: readonly Participant[];
  /** Sequence arrows and notes in authored order, empty for node kinds. */
  readonly items: readonly SequenceItem[];
  /** Graph nodes, empty for sequence diagrams. */
  readonly nodes: readonly DiagramNode[];
  /** Graph edges. */
  readonly edges: readonly DiagramEdge[];
}

/** A diagnostic raised while compiling a diagram. */
export interface DiagramIssue {
  /** Stable machine-readable code, asserted by tests instead of the wording. */
  readonly code: string;
  /** Line of the fenced block, counting from one, that provoked it. */
  readonly line: number;
  /** What is wrong, for a reader. */
  readonly message: string;
}

/** A compiled diagram, or the reasons it could not be compiled. */
export type DiagramResult =
  | { readonly ok: true; readonly diagram: Diagram }
  | { readonly ok: false; readonly issues: readonly DiagramIssue[] };

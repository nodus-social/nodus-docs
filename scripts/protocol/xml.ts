/**
 * A deliberately small XML reader for protocol documents.
 *
 * The protocol dialect is authored by hand and reviewed in pull requests, so it
 * uses only the slice of XML a human actually types: elements, attributes,
 * character data, CDATA sections, comments, processing instructions and the five
 * predefined entities. Anything outside that slice (DTDs with entity
 * declarations, namespaces, external entities) is rejected rather than guessed
 * at, because a protocol source file that parses differently in two tools is
 * worse than one that refuses to parse.
 *
 * @module
 */

/** Where a node was found, for diagnostics that point at an authoring mistake. */
export interface XmlLocation {
  /** Path of the source document, as given to {@link parseXml}. */
  file: string;
  /** 1-based line of the node's opening tag. */
  line: number;
  /** 1-based column of the node's opening tag. */
  column: number;
}

/** Raised for malformed XML; always carries the offending location. */
export class XmlError extends Error {
  readonly location: XmlLocation;

  constructor(message: string, location: XmlLocation) {
    super(`${message} (${location.file}:${location.line}:${location.column})`);
    this.name = "XmlError";
    this.location = location;
  }
}

/**
 * One element of a protocol document.
 *
 * Element children and character data are kept apart: prose belongs to the
 * element that carries it, and mixing it into the child list would make every
 * consumer filter it back out.
 */
export interface XmlElement {
  /** Tag name, e.g. `interface`. */
  name: string;
  /** Attributes in document order; duplicate attribute names are a hard error. */
  attributes: ReadonlyMap<string, string>;
  /** Child elements in document order. */
  children: readonly XmlElement[];
  /** Character data and CDATA of this element, with leading/trailing space trimmed. */
  text: string;
  /** Location of this element's opening tag. */
  location: XmlLocation;
}

const PREDEFINED_ENTITIES: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
]);

/**
 * Parse a protocol document.
 *
 * @param source The document text, usually the contents of a file under `protocol/`.
 * @param file Path recorded in diagnostics; it is never read from disk here.
 */
export function parseXml(source: string, file: string): XmlElement {
  const parser = new Reader(source, file);
  return parser.parseDocument();
}

class Reader {
  #source: string;
  #file: string;
  #index = 0;
  #line = 1;
  #column = 1;

  constructor(source: string, file: string) {
    this.#source = source;
    this.#file = file;
  }

  parseDocument(): XmlElement {
    this.#skipProlog();
    const root = this.#parseElement();
    this.#skipMisc();
    if (!this.#atEnd()) {
      this.#fail(`unexpected content after the root element <${root.name}>`);
    }
    return root;
  }

  #atEnd(): boolean {
    return this.#index >= this.#source.length;
  }

  #peek(offset = 0): string {
    return this.#source[this.#index + offset] ?? "";
  }

  #startsWith(prefix: string): boolean {
    return this.#source.startsWith(prefix, this.#index);
  }

  #location(): XmlLocation {
    return { file: this.#file, line: this.#line, column: this.#column };
  }

  #fail(message: string): never {
    throw new XmlError(message, this.#location());
  }

  /** Advance one code unit, keeping line and column in sync. */
  #advance(): string {
    const char = this.#source[this.#index] ?? "";
    this.#index += 1;
    if (char === "\n") {
      this.#line += 1;
      this.#column = 1;
    } else {
      this.#column += 1;
    }
    return char;
  }

  #skipWhitespace(): void {
    while (!this.#atEnd() && /\s/.test(this.#peek())) {
      this.#advance();
    }
  }

  #expect(text: string): void {
    if (!this.#startsWith(text)) {
      this.#fail(`expected "${text}"`);
    }
    for (let i = 0; i < text.length; i += 1) {
      this.#advance();
    }
  }

  #skipProlog(): void {
    this.#skipMisc();
    if (this.#startsWith("<?xml")) {
      this.#skipProcessingInstruction();
      this.#skipMisc();
    }
  }

  #skipMisc(): void {
    for (;;) {
      this.#skipWhitespace();
      if (this.#startsWith("<!--")) {
        this.#skipComment();
      } else if (this.#startsWith("<?") && !this.#startsWith("<?xml")) {
        this.#skipProcessingInstruction();
      } else {
        return;
      }
    }
  }

  #skipComment(): void {
    const start = this.#location();
    this.#expect("<!--");
    for (;;) {
      if (this.#atEnd()) {
        throw new XmlError("unterminated comment", start);
      }
      if (this.#startsWith("-->")) {
        this.#expect("-->");
        return;
      }
      this.#advance();
    }
  }

  #skipProcessingInstruction(): void {
    const start = this.#location();
    this.#expect("<?");
    for (;;) {
      if (this.#atEnd()) {
        throw new XmlError("unterminated processing instruction", start);
      }
      if (this.#startsWith("?>")) {
        this.#expect("?>");
        return;
      }
      this.#advance();
    }
  }

  #skipDoctype(): void {
    const start = this.#location();
    this.#expect("<!DOCTYPE");
    let depth = 0;
    for (;;) {
      if (this.#atEnd()) {
        throw new XmlError("unterminated DOCTYPE declaration", start);
      }
      const char = this.#advance();
      if (char === "[") {
        depth += 1;
      } else if (char === "]") {
        depth -= 1;
      } else if (char === ">" && depth <= 0) {
        throw new XmlError(
          "DOCTYPE declarations are not supported; the protocol dialect uses no DTD",
          start,
        );
      }
    }
  }

  #parseElement(): XmlElement {
    const location = this.#location();
    if (this.#peek() !== "<") {
      this.#fail("expected an element");
    }
    if (this.#startsWith("<!DOCTYPE")) {
      this.#skipDoctype();
    }
    this.#expect("<");
    const name = this.#parseName();
    if (name.length === 0) {
      this.#fail("expected an element name");
    }

    const attributes = new Map<string, string>();
    let selfClosing = false;
    for (;;) {
      const hadWhitespace = this.#skipAttributeWhitespace();
      if (this.#atEnd()) {
        this.#fail(`unterminated start tag <${name}>`);
      }
      if (this.#startsWith("/>")) {
        this.#expect("/>");
        selfClosing = true;
        break;
      }
      if (this.#peek() === ">") {
        this.#advance();
        break;
      }
      if (!hadWhitespace) {
        this.#fail(`expected whitespace before an attribute of <${name}>`);
      }
      const attributeName = this.#parseName();
      if (attributeName.length === 0) {
        this.#fail(`expected an attribute name in <${name}>`);
      }
      this.#skipWhitespace();
      this.#expect("=");
      this.#skipWhitespace();
      const attributeValue = this.#parseQuotedValue(attributeName);
      if (attributes.has(attributeName)) {
        this.#fail(`duplicate attribute "${attributeName}" on <${name}>`);
      }
      attributes.set(attributeName, attributeValue);
    }

    if (selfClosing) {
      return { name, attributes, children: [], text: "", location };
    }

    const children: XmlElement[] = [];
    const textParts: string[] = [];
    for (;;) {
      if (this.#atEnd()) {
        throw new XmlError(`unterminated element <${name}>`, location);
      }
      if (this.#startsWith("</")) {
        this.#expect("</");
        const closingName = this.#parseName();
        if (closingName !== name) {
          this.#fail(`closing tag </${closingName}> does not match <${name}>`);
        }
        this.#skipWhitespace();
        this.#expect(">");
        break;
      }
      if (this.#startsWith("<!--")) {
        this.#skipComment();
        continue;
      }
      if (this.#startsWith("<![CDATA[")) {
        textParts.push(this.#parseCdata());
        continue;
      }
      if (this.#startsWith("<?")) {
        this.#skipProcessingInstruction();
        continue;
      }
      if (this.#peek() === "<") {
        children.push(this.#parseElement());
        continue;
      }
      textParts.push(this.#parseText());
    }

    return {
      name,
      attributes,
      children,
      text: normaliseProse(textParts.join("")),
      location,
    };
  }

  /** Whitespace is required *between* attributes but never inside a name. */
  #skipAttributeWhitespace(): boolean {
    const before = this.#index;
    this.#skipWhitespace();
    return this.#index !== before;
  }

  #parseName(): string {
    let name = "";
    while (!this.#atEnd()) {
      const char = this.#peek();
      if (/[A-Za-z0-9_.:-]/.test(char)) {
        name += this.#advance();
      } else {
        break;
      }
    }
    return name;
  }

  #parseQuotedValue(attributeName: string): string {
    const quote = this.#peek();
    if (quote !== '"' && quote !== "'") {
      this.#fail(`value of attribute "${attributeName}" must be quoted`);
    }
    this.#advance();
    let value = "";
    for (;;) {
      if (this.#atEnd()) {
        this.#fail(`unterminated value of attribute "${attributeName}"`);
      }
      const char = this.#peek();
      if (char === quote) {
        this.#advance();
        return decodeEntities(value, this.#location());
      }
      if (char === "<") {
        this.#fail(`attribute "${attributeName}" must not contain a raw "<"`);
      }
      if (char === "&") {
        value += this.#parseEntity();
        continue;
      }
      value += this.#advance();
    }
  }

  #parseCdata(): string {
    const start = this.#location();
    this.#expect("<![CDATA[");
    let text = "";
    for (;;) {
      if (this.#atEnd()) {
        throw new XmlError("unterminated CDATA section", start);
      }
      if (this.#startsWith("]]>")) {
        this.#expect("]]>");
        return text;
      }
      text += this.#advance();
    }
  }

  #parseText(): string {
    let text = "";
    while (!this.#atEnd() && this.#peek() !== "<") {
      if (this.#peek() === "&") {
        text += this.#parseEntity();
        continue;
      }
      text += this.#advance();
    }
    return text;
  }

  #parseEntity(): string {
    const start = this.#location();
    this.#expect("&");
    let body = "";
    for (;;) {
      if (this.#atEnd()) {
        throw new XmlError("unterminated entity reference", start);
      }
      const char = this.#peek();
      if (char === ";") {
        this.#advance();
        break;
      }
      if (char === "&" || char === "<") {
        throw new XmlError("malformed entity reference", start);
      }
      body += this.#advance();
    }
    return decodeEntities(`&${body};`, start);
  }
}

function decodeEntities(value: string, location: XmlLocation): string {
  if (!value.includes("&")) {
    return value;
  }
  return value.replace(/&(#x?[0-9A-Fa-f]+|[A-Za-z]+);/g, (match, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = Number.parseInt(body.slice(2), 16);
      if (!Number.isFinite(code)) {
        throw new XmlError(`invalid character reference "${match}"`, location);
      }
      return String.fromCodePoint(code);
    }
    if (body.startsWith("#")) {
      const code = Number.parseInt(body.slice(1), 10);
      if (!Number.isFinite(code)) {
        throw new XmlError(`invalid character reference "${match}"`, location);
      }
      return String.fromCodePoint(code);
    }
    const replacement = PREDEFINED_ENTITIES.get(body);
    if (replacement === undefined) {
      throw new XmlError(
        `unknown entity "${match}"; only the predefined XML entities are supported`,
        location,
      );
    }
    return replacement;
  });
}

/**
 * Collapse the indentation of hand-written prose while keeping paragraph
 * breaks: CDATA bodies are indented along with the surrounding document, and
 * that indentation must not reach the rendered documentation.
 */
export function normaliseProse(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "");
}

/** Read an attribute, or `undefined` when absent. */
export function attribute(element: XmlElement, name: string): string | undefined {
  return element.attributes.get(name);
}

/** Read a required attribute; a missing one is an authoring error worth naming. */
export function requireAttribute(element: XmlElement, name: string): string {
  const value = element.attributes.get(name);
  if (value === undefined) {
    throw new XmlError(`<${element.name}> requires the "${name}" attribute`, element.location);
  }
  return value;
}

/** Child elements with the given tag name, in document order. */
export function childrenNamed(element: XmlElement, name: string): XmlElement[] {
  return element.children.filter((child) => child.name === name);
}

/** First child element with the given tag name, or `undefined`. */
export function childNamed(element: XmlElement, name: string): XmlElement | undefined {
  return element.children.find((child) => child.name === name);
}

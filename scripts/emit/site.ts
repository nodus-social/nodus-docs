/**
 * Site map, depth-aware relative links, top-level 4-book navigation bar,
 * and collapsible per-book sidebar navigation.
 *
 * @module
 */

import {
  BOOK_IDS,
  BOOK_META,
  type BookId,
  type DocDocument,
  type DocSiteModel,
} from "../protocol/ir.ts";
import { anchor, type NavEntry, type NavGroup, type TopNavTab } from "./html.tsx";

export interface PageRef {
  readonly path: string;
  readonly title: string;
}

export interface DocumentPage {
  readonly doc: DocDocument;
  readonly page: PageRef;
  readonly label: string;
}

export interface BookSite {
  readonly id: BookId;
  readonly slug: string;
  readonly label: string;
  readonly title: string;
  readonly summary: string;
  readonly index: PageRef;
  readonly guides: readonly DocumentPage[];
  readonly contracts: readonly DocumentPage[];
  readonly relations: readonly DocumentPage[];
}

export interface SiteMap {
  readonly overview: PageRef;
  readonly books: readonly BookSite[];
  readonly symbols: ReadonlyMap<string, PageRef>;
  readonly invariants: ReadonlyMap<string, PageRef>;
}

export function declarationAnchor(name: string): string {
  return anchor("decl", name);
}

export function callAnchor(iface: string, callName: string): string {
  return anchor("call", iface, callName);
}

export function invariantAnchor(id: string): string {
  return anchor("inv", id);
}

/** Computes a relative URL from `fromPath` (inside `docs/`) to `to`. */
export function href(fromPath: string, to: PageRef | string, frag?: string): string {
  const target = typeof to === "string" ? to : to.path;
  const fromDir = fromPath.includes("/") ? fromPath.slice(0, fromPath.lastIndexOf("/")) : "";
  const fromParts = fromDir === "" ? [] : fromDir.split("/");
  const toParts = target.split("/");
  let common = 0;
  while (
    common < fromParts.length &&
    common < toParts.length - 1 &&
    fromParts[common] === toParts[common]
  ) {
    common += 1;
  }
  const ups = "../".repeat(fromParts.length - common);
  const rest = toParts.slice(common).join("/");
  const hash = frag !== undefined && frag !== "" ? `#${frag}` : "";
  return `${ups}${rest}${hash}`;
}

function docOutputPath(doc: DocDocument): string {
  const meta = BOOK_META[doc.book];
  if (doc.family === "contract") {
    return `${meta.slug}/contracts/${doc.feature}.html`;
  }
  if (doc.family === "relation") {
    return `${meta.slug}/relations/${doc.feature}.html`;
  }
  return `${meta.slug}/${doc.feature}.html`;
}

export function buildSiteMap(model: DocSiteModel): SiteMap {
  const overview: PageRef = { path: "index.html", title: "Nodus Documentation" };
  const symbols = new Map<string, PageRef>();
  const invariants = new Map<string, PageRef>();

  const books: BookSite[] = BOOK_IDS.map((id) => {
    const meta = BOOK_META[id];
    const inBook = model.documents
      .filter((d) => d.book === id)
      .sort((a, b) => a.file.localeCompare(b.file));

    const toDocPage = (doc: DocDocument): DocumentPage => {
      const page: PageRef = { path: docOutputPath(doc), title: doc.title };
      for (const en of doc.enums) symbols.set(en.name, page);
      for (const msg of doc.messages) symbols.set(msg.name, page);
      for (const iface of doc.interfaces) symbols.set(iface.name, page);
      for (const inv of doc.invariants) invariants.set(inv.id, page);
      return { doc, page, label: doc.title };
    };

    const guides = inBook
      .filter((d) => d.family !== "contract" && d.family !== "relation")
      .map(toDocPage);
    const contracts = inBook.filter((d) => d.family === "contract").map(toDocPage);
    const relations = inBook.filter((d) => d.family === "relation").map(toDocPage);

    return {
      id,
      slug: meta.slug,
      label: meta.label,
      title: meta.title,
      summary: meta.summary,
      index: { path: `${meta.slug}/index.html`, title: meta.title },
      guides,
      contracts,
      relations,
    };
  });

  return { overview, books, symbols, invariants };
}

export function topNavTabs(site: SiteMap, currentPath: string): TopNavTab[] {
  return [
    {
      label: "Overview",
      href: href(currentPath, site.overview),
      current: currentPath === site.overview.path,
    },
    ...site.books.map((book) => ({
      label: book.label,
      href: href(currentPath, book.index),
      current: currentPath.startsWith(`${book.slug}/`),
    })),
  ];
}

export function sidebarNavigation(site: SiteMap, currentPath: string): NavGroup[] {
  const groups: NavGroup[] = [
    {
      label: "Overview",
      href: href(currentPath, site.overview),
      current: currentPath === site.overview.path,
      entries: [],
    },
  ];
  for (const book of site.books) {
    const entries: NavEntry[] = book.guides.map((g) => ({
      label: g.label,
      href: href(currentPath, g.page),
      current: currentPath === g.page.path,
      depth: 1,
    }));
    if (book.contracts.length > 0) {
      entries.push({
        label: "Wire Contracts",
        href: href(currentPath, book.contracts[0]!.page),
        current: false,
        depth: 1,
        children: book.contracts.map((c) => ({
          label: c.label,
          href: href(currentPath, c.page),
          current: currentPath === c.page.path,
          depth: 2,
        })),
      });
    }
    if (book.relations.length > 0) {
      entries.push({
        label: "Exchange Rules",
        href: href(currentPath, book.relations[0]!.page),
        current: false,
        depth: 1,
        children: book.relations.map((r) => ({
          label: r.label,
          href: href(currentPath, r.page),
          current: currentPath === r.page.path,
          depth: 2,
        })),
      });
    }
    groups.push({
      label: book.label,
      href: href(currentPath, book.index),
      current: currentPath === book.index.path,
      entries,
    });
  }
  return groups;
}

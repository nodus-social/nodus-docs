/**
 * Emits all static HTML pages for the four Nodus documentation books.
 *
 * @module
 */

import type { DocSiteModel } from "../protocol/ir.ts";
import {
  escapeHtml,
  inlineCode,
  linkCode,
  page,
  type PagerStep,
  type Row,
  table,
  type TrailStep,
} from "./html.tsx";
import { renderContractBody, renderGuideBody } from "./docs_reference.tsx";
import {
  type BookSite,
  buildSiteMap,
  declarationAnchor,
  type DocumentPage,
  href,
  invariantAnchor,
  sidebarNavigation,
  type SiteMap,
  topNavTabs,
} from "./site.ts";

export interface EmittedFile {
  readonly path: string;
  readonly content: string;
}

export function emitDocFiles(model: DocSiteModel): EmittedFile[] {
  const site = buildSiteMap(model);
  const files: EmittedFile[] = [];

  // Landing overview
  files.push(renderPage(site, site.overview.path, {
    title: "Nodus Documentation",
    heading: "Nodus Documentation",
    subtitle:
      "Four cleanly separated, compilable books covering hosting, federation protocols, backend engineering, and frontend/API/SDK development.",
    trail: [{ label: "Overview", href: "index.html" }],
    pager: [],
    body: overviewBody(site, model),
  }));

  // Each book cover + all child pages
  for (const book of site.books) {
    files.push(renderPage(site, book.index.path, {
      title: `${book.title} — Nodus Docs`,
      heading: `${book.label} — ${book.title}`,
      subtitle: book.summary,
      trail: [
        { label: "Overview", href: href(book.index.path, site.overview) },
        { label: book.label, href: href(book.index.path, book.index) },
      ],
      pager: [],
      body: bookCoverBody(book, book.index.path),
    }));

    const emitSequence = (list: readonly DocumentPage[], sectionLabel?: string): void => {
      for (let i = 0; i < list.length; i += 1) {
        const entry = list[i]!;
        const pager: PagerStep[] = [];
        const prev = list[i - 1];
        const next = list[i + 1];
        if (prev !== undefined) {
          pager.push({
            direction: "previous",
            label: prev.label,
            href: href(entry.page.path, prev.page),
          });
        }
        if (next !== undefined) {
          pager.push({
            direction: "next",
            label: next.label,
            href: href(entry.page.path, next.page),
          });
        }
        const trail: TrailStep[] = [
          { label: "Overview", href: href(entry.page.path, site.overview) },
          { label: book.label, href: href(entry.page.path, book.index) },
        ];
        if (sectionLabel !== undefined) {
          trail.push({ label: sectionLabel, href: href(entry.page.path, book.index) });
        }
        trail.push({ label: entry.label, href: href(entry.page.path, entry.page) });

        const body = entry.doc.part === "protocol"
          ? renderContractBody(entry.doc)
          : renderGuideBody(entry.doc);

        files.push(renderPage(site, entry.page.path, {
          title: `${entry.page.title} — Nodus Docs`,
          heading: entry.page.title,
          subtitle: entry.doc.doc.summary,
          trail,
          pager,
          body,
        }));
      }
    };

    emitSequence(book.guides);
    emitSequence(book.contracts, "Wire Contracts");
    emitSequence(book.relations, "Exchange Rules");
  }

  return files.map((file) => ({
    ...file,
    content: linkCode(
      file.content,
      (token) => resolveCitation(site, file.path.replace(/^docs\//, ""), token),
    ),
  }));
}

function overviewBody(site: SiteMap, model: DocSiteModel): string {
  const totalInvariants = model.documents.reduce((acc, d) => acc + d.invariants.length, 0);
  const cards = site.books.map((book) => {
    const count = book.guides.length + book.contracts.length + book.relations.length;
    return [
      `<a href="${href(site.overview.path, book.index)}"><strong>${escapeHtml(book.label)} — ${
        escapeHtml(book.title)
      }</strong></a>`,
      String(count),
      escapeHtml(book.summary),
    ];
  });

  return [
    `<p>Every page in this documentation portal is compiled from validated XML sources under <code>documentation/</code>, with deterministic inline SVG Mermaid diagrams and 100% invariant coverage checking.</p>`,
    table(
      [{ title: "Book" }, { title: "Pages" }, { title: "Scope" }],
      cards,
      "No books configured.",
    ),
    `<h2>Build Summary</h2>`,
    `<ul>` +
    `<li><strong>Documents:</strong> ${model.documents.length} XML files across 4 books</li>` +
    `<li><strong>Wire Contracts:</strong> ${model.contracts.length} pure <code>part="protocol"</code> files</li>` +
    `<li><strong>Exchange Rules:</strong> ${model.relations.length} <code>part="relation"</code> files</li>` +
    `<li><strong>Tracked Invariants:</strong> ${totalInvariants} verified <code>INV-*</code> rules</li>` +
    `</ul>`,
  ].join("\n");
}

function bookCoverBody(book: BookSite, currentPath: string): string {
  const guideRows: Row[] = book.guides.map((g) => [
    `<a href="${href(currentPath, g.page)}"><strong>${escapeHtml(g.label)}</strong></a>`,
    inlineCode(g.doc.doc.summary),
  ]);
  const parts: string[] = [
    `<h2>Guides</h2>`,
    table([{ title: "Page" }, { title: "Summary" }], guideRows, "No guides."),
  ];
  if (book.contracts.length > 0) {
    parts.push(`<h2>Wire Contracts (<code>part="protocol"</code>)</h2>`);
    parts.push(
      table(
        [{ title: "Contract" }, { title: "Summary" }],
        book.contracts.map((c) => [
          `<a href="${href(currentPath, c.page)}"><code>${escapeHtml(c.label)}</code></a>`,
          inlineCode(c.doc.doc.summary),
        ]),
        "",
      ),
    );
  }
  if (book.relations.length > 0) {
    parts.push(`<h2>Exchange Rules (<code>part="relation"</code>)</h2>`);
    parts.push(
      table(
        [{ title: "Relation" }, { title: "Summary" }],
        book.relations.map((r) => [
          `<a href="${href(currentPath, r.page)}"><code>${escapeHtml(r.label)}</code></a>`,
          inlineCode(r.doc.doc.summary),
        ]),
        "",
      ),
    );
  }
  return parts.join("\n");
}

function renderPage(
  site: SiteMap,
  targetPath: string,
  content: {
    title: string;
    heading: string;
    subtitle: string;
    trail: readonly TrailStep[];
    pager: readonly PagerStep[];
    body: string;
  },
): EmittedFile {
  return {
    path: `docs/${targetPath}`,
    content: page({
      title: content.title,
      heading: content.heading,
      subtitle: content.subtitle,
      topNav: topNavTabs(site, targetPath),
      trail: content.trail,
      navigation: sidebarNavigation(site, targetPath),
      pager: content.pager,
      body: content.body,
      stylesheet: href(targetPath, "style.css"),
    }),
  };
}

function resolveCitation(site: SiteMap, currentPath: string, token: string): string | undefined {
  const invTarget = site.invariants.get(token);
  if (invTarget !== undefined) {
    return href(currentPath, invTarget, invariantAnchor(token));
  }
  const symTarget = site.symbols.get(token);
  if (symTarget !== undefined) {
    return href(currentPath, symTarget, declarationAnchor(token));
  }
  return undefined;
}

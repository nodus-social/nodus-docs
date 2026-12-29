/**
 * The stylesheet stage of the pipeline.
 *
 * Tailwind is compiled, not fetched: the site is published as a static artifact and
 * has to render the same way offline, so the stylesheet is compiled from the pages a
 * build just rendered and written beside them under `build/generated`, which is
 * output. `deno task check` fails when the two disagree, and CI publishes the built
 * site rather than a committed copy of the CSS.
 *
 * The input given to Tailwind is assembled per run — the entry point, a `@source`
 * glob for the pages that were just rendered, and the theme declared below — so the
 * stylesheet can only ever contain utilities the emitted pages actually use. A
 * `@source` glob written into the theme itself would scan a directory that may have
 * moved, which is the failure mode of every hand-maintained content list.
 *
 * @module
 */

import { runtime } from "./util/runtime.ts";

/** Where the compiled stylesheet is written, relative to `build/generated`. */
export const STYLESHEET_OUTPUT = "docs/style.css";

/** Directory the compiler is allowed to delete from after a run. */
const SCRATCH = "build/tmp";

/** The Tailwind CLI, pinned to a major version. */
const TAILWIND = "npm:@tailwindcss/cli@4";

/**
 * The theme the utilities are drawn from: the palette, the type scale, and the few
 * defaults that belong to bare elements.
 *
 * It lives here rather than in a second stylesheet because it is not authored CSS in
 * its own right — it is the input the compiler is given. A generated page contains
 * hundreds of `<td>`, and styling them once keeps the emitters readable; everything
 * else is a utility in the markup.
 */
const THEME = `\
@theme {
  --color-canvas: #0d1014;
  --color-panel: #14181e;
  --color-line: #242b34;
  --color-ink: #e6eaf0;
  --color-muted: #8e99a8;
  --color-accent: #7db4ff;
  --color-accent-soft: #1a2433;

  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, "SF Mono", "Cascadia Code", monospace;
}

@layer base {
  html {
    color-scheme: dark;
  }

  body {
    @apply bg-canvas font-sans text-ink antialiased;
  }

  a {
    @apply text-accent no-underline;
  }

  /* A heading names the thing the reader came for, so the rule above it is the
     boundary between prose and reference. */
  h2 {
    @apply mt-10 border-t border-line pt-4 text-[1.35rem] font-semibold tracking-tight;
  }

  h3 {
    @apply mt-7 text-[1.1rem] font-semibold;
  }

  h4 {
    @apply mt-5 font-semibold;
  }

  /* Running text keeps a readable measure on a wide screen; tables, diagrams and
     code blocks use the full width the window gives them. */
  p,
  li {
    @apply max-w-[84ch];
  }

  /* An authored list keeps its items apart; the markers come from the dialect, so the
     page never prints the author's own numbering as preformatted text. */
  ol {
    @apply my-3 ml-5 list-decimal space-y-1;
  }

  ul {
    @apply my-3 ml-5 list-disc space-y-1;
  }

  table {
    @apply my-3 w-full border-collapse text-[0.94rem];
  }

  th,
  td {
    @apply border-b border-line px-2.5 py-1.5 text-left align-top;
  }

  th {
    @apply text-[0.8rem] font-semibold uppercase tracking-wider text-muted;
  }

  tbody tr:hover {
    @apply bg-panel;
  }

  code,
  pre {
    @apply font-mono text-[0.875em];
  }

  code {
    @apply rounded bg-panel px-[0.35em] py-[0.1em];
  }

  pre {
    @apply overflow-x-auto rounded-md border border-line bg-panel px-4 py-3;
  }

  /* The page you are on, marked in markup rather than by a styling class. */
  [aria-current="page"] {
    @apply font-semibold text-accent;
  }

  :target {
    @apply scroll-mt-6;
  }
}
`;

/**
 * The CSS text handed to Tailwind: the entry point, the pages to scan, then the
 * author's theme.
 *
 * `source(none)` turns off automatic source detection. Without it Tailwind scans the
 * whole repository — including XML and script sources — and the stylesheet would then
 * depend on words that happen to look like class names.
 */
export function styleInput(htmlGlob: string): string {
  return [
    `@import "tailwindcss" source(none);`,
    `@source "${htmlGlob}";`,
    "",
    THEME.trim(),
    "",
  ].join("\n");
}

/** Compile the stylesheet for a directory of rendered pages. */
export async function compileStylesheet(
  root: string,
  htmlDirectory: string,
): Promise<string> {
  const files = runtime();
  const scratch = `${root}/${SCRATCH}`;
  const input = `${scratch}/tailwind.input.css`;
  const output = `${scratch}/tailwind.output.css`;
  await files.mkdir(scratch, { recursive: true });
  const normalizedDir = htmlDirectory.startsWith("/")
    ? htmlDirectory
    : `../../${htmlDirectory.replace(/^\.\//, "")}`;
  await files.writeTextFile(input, styleInput(`${normalizedDir}/**/*.html`));
  try {
    const result = await files.run("deno", [
      "run",
      "--allow-read",
      "--allow-write",
      "--allow-env",
      "--allow-sys",
      "--allow-run",
      // The CLI's CSS transform is a Node-API addon, which Deno loads through FFI.
      "--allow-ffi",
      "--node-modules-dir=auto",
      TAILWIND,
      "--input",
      input,
      "--output",
      output,
    ], { cwd: root });
    if (result.code !== 0) {
      throw new Error(
        `tailwind failed (exit ${result.code}): ${result.stderr.trim() || result.stdout.trim()}`,
      );
    }
    return await files.readTextFile(output);
  } finally {
    await files.removeIfPresent(input);
    await files.removeIfPresent(output);
  }
}

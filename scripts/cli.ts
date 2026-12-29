/**
 * CLI wrapper for the Nodus documentation pipeline.
 *
 * @module
 */

import { runPipeline } from "./main.ts";
import { runtime } from "./util/runtime.ts";

async function main(): Promise<void> {
  const io = runtime();
  const check = io.args.includes("--check");
  const root = ".";

  const result = await runPipeline({ root, check });

  for (const diag of result.diagnostics) {
    const line =
      `${diag.location.file}:${diag.location.line}:${diag.location.column} [${diag.code}] ${diag.message}`;
    if (diag.severity === "error") {
      console.error(`error: ${line}`);
    } else {
      console.warn(`warning: ${line}`);
    }
  }

  const errorCount = result.diagnostics.filter((d) => d.severity === "error").length;
  if (errorCount > 0) {
    console.error(`\nSpecification validation failed with ${errorCount} error(s).`);
    io.exit(1);
  }

  if (check) {
    const stale = result.outputState.changed.length + result.outputState.removed.length;
    if (stale > 0) {
      console.error("build/generated/ is out of date with documentation/:");
      for (const f of result.outputState.changed) console.error(`  changed: ${f}`);
      for (const f of result.outputState.removed) console.error(`  removed: ${f}`);
      io.exit(1);
    }
    console.log(
      `Check passed: ${result.protocol.documents.length} XML docs, ${result.outputState.unchanged.length} artifacts up to date.`,
    );
    return;
  }

  console.log(
    `Built ${result.protocol.documents.length} XML docs -> build/generated/ ` +
      `(${result.outputState.changed.length} written, ${result.outputState.unchanged.length} unchanged, ${result.outputState.removed.length} removed).`,
  );
}

if (import.meta.main) {
  await main();
}

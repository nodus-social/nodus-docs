import { assertEquals } from "./assert.ts";
import { emitDocFiles } from "../scripts/emit/docs.tsx";
import { loadSite } from "../scripts/protocol/load.ts";
import { validateSite } from "../scripts/protocol/validate.ts";
import { readProtocolSources } from "../scripts/util/fs.ts";

Deno.test("full Nodus documentation pipeline validates cleanly with zero errors", async () => {
  const sources = await readProtocolSources(".");
  const model = loadSite(sources);
  const diagnostics = validateSite(model);
  const errors = diagnostics.filter((d) => d.severity === "error");
  assertEquals(
    errors,
    [],
    `unexpected validation errors: ${JSON.stringify(errors, null, 2)}`,
  );

  // Confirm all four books are populated and emitted.
  const emitted = emitDocFiles(model);
  const paths = new Set(emitted.map((f) => f.path));
  for (
    const required of [
      "docs/index.html",
      "docs/hosting/index.html",
      "docs/protocols/index.html",
      "docs/backend/index.html",
      "docs/frontend-sdk/index.html",
      "docs/protocols/contracts/shared_types.html",
      "docs/protocols/contracts/sync_dedup.html",
      "docs/protocols/contracts/sync_stream.html",
      "docs/protocols/relations/dedup_exchange.html",
      "docs/protocols/relations/stream_exchange.html",
      "docs/protocols/verification.html",
    ]
  ) {
    assertEquals(paths.has(required), true, `missing emitted page: ${required}`);
  }

  // Ensure every emitted HTML page has valid compiled SVGs instead of failed mermaid notices.
  for (const file of emitted) {
    assertEquals(
      file.content.includes("this diagram did not compile"),
      false,
      `failed mermaid diagram in ${file.path}`,
    );
  }
});

import { assertEquals, assertMatch } from "./assert.ts";
import { emitProtocolJson } from "../scripts/spec/emit.ts";
import { loadSpec } from "../scripts/spec/load.ts";
import { validateSpec } from "../scripts/spec/validate.ts";

Deno.test("spec rejects prose sections, exchanges, and invariants inside part=protocol", () => {
  const model = loadSpec([
    {
      file: "spec/contracts/bad.xml",
      text: `<?xml version="1.0" encoding="utf-8"?>
<protocol name="bad" part="protocol">
  <description summary="bad contract">
    <section name="rules" title="Forbidden">Nope</section>
  </description>
  <exchange name="ex" request="a.b" answer="c" idempotent="true" />
  <invariant id="INV-BAD-01" severity="must" title="Bad" verify="none">Nope</invariant>
</protocol>`,
    },
  ]);
  const codes = validateSpec(model).map((d) => d.code);
  assertEquals(codes.includes("section-on-a-contract"), true);
  assertEquals(codes.includes("rule-on-a-contract"), true);
});

Deno.test("spec requires verify reference on every invariant", () => {
  const model = loadSpec([
    {
      file: "spec/invariants.xml",
      text: `<?xml version="1.0" encoding="utf-8"?>
<doc name="invs" part="design">
  <description summary="invs" />
  <invariant id="INV-TEST-01" severity="must" title="Missing verify">Must hold.</invariant>
</doc>`,
    },
  ]);
  const uncovered = validateSpec(model).find((d) => d.code === "uncovered-invariant");
  assertEquals(uncovered !== undefined, true);
  assertMatch(uncovered?.message ?? "", /INV-TEST-01/);
});

Deno.test("spec compiles repository XML into valid protocol.json with zero errors", async () => {
  const paths: string[] = [];
  async function walk(dir: string): Promise<void> {
    for await (const entry of Deno.readDir(dir)) {
      const full = `${dir}/${entry.name}`;
      if (entry.isDirectory) {
        if (entry.name === "generated") continue;
        await walk(full);
      } else if (entry.isFile && entry.name.endsWith(".xml")) {
        paths.push(full);
      }
    }
  }
  await walk("spec");
  paths.sort();

  const sources = [];
  for (const file of paths) {
    sources.push({ file, text: await Deno.readTextFile(file) });
  }
  const model = loadSpec(sources);
  const errors = validateSpec(model).filter((d) => d.severity === "error");
  assertEquals(errors, [], JSON.stringify(errors, null, 2));

  const parsed = JSON.parse(emitProtocolJson(model));
  assertEquals(parsed.protocol, "nodus.sync.v1");
  assertEquals(parsed.contracts.length >= 3, true);
  assertEquals(parsed.invariants.length >= 15, true);
});

import { assertEquals, assertMatch } from "./assert.ts";
import { loadSite } from "../scripts/protocol/load.ts";
import { validateSite } from "../scripts/protocol/validate.ts";

Deno.test("rejects prose sections and exchanges inside part=protocol contracts", () => {
  const model = loadSite([
    {
      file: "documentation/protocols/contracts/bad.xml",
      text: `<?xml version="1.0" encoding="utf-8"?>
<protocol name="bad" part="protocol">
  <description summary="bad contract">
    <section name="rules" title="Forbidden">Nope</section>
  </description>
  <exchange name="ex" request="a.b" answer="c" idempotent="true" />
</protocol>`,
    },
  ]);
  const diagnostics = validateSite(model);
  const codes = diagnostics.map((d) => d.code);
  assertEquals(codes.includes("section-on-a-contract"), true);
  assertEquals(codes.includes("rule-on-a-contract"), true);
});

Deno.test("rejects uncovered invariants missing from verification.xml", () => {
  const model = loadSite([
    {
      file: "documentation/hosting/01_sample.xml",
      text: `<?xml version="1.0" encoding="utf-8"?>
<doc name="sample" part="design">
  <description summary="sample" />
  <invariant id="INV-TEST-01" severity="must" title="Test">Must hold.</invariant>
</doc>`,
    },
    {
      file: "documentation/protocols/verification.xml",
      text: `<?xml version="1.0" encoding="utf-8"?>
<doc name="verification" part="design">
  <description summary="empty matrix" />
</doc>`,
    },
  ]);
  const diagnostics = validateSite(model);
  const uncovered = diagnostics.find((d) => d.code === "uncovered-invariant");
  assertEquals(uncovered !== undefined, true);
  assertMatch(uncovered?.message ?? "", /INV-TEST-01/);
});

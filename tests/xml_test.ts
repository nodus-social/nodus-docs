import { assertEquals } from "./assert.ts";
import { parseXml, XmlError } from "../scripts/spec/xml.ts";

Deno.test("xml: parses elements, attributes, and CDATA", () => {
  const doc = parseXml(
    `<?xml version="1.0"?><doc name="a"><description summary="ok"><![CDATA[x < y]]></description></doc>`,
    "test.xml",
  );
  assertEquals(doc.name, "doc");
  assertEquals(doc.attributes.get("name"), "a");
  assertEquals(doc.children[0]?.text, "x < y");
});

Deno.test("xml: rejects DOCTYPE declarations", () => {
  let threw = false;
  try {
    parseXml(`<!DOCTYPE foo><doc/>`, "bad.xml");
  } catch (err) {
    threw = err instanceof XmlError;
  }
  assertEquals(threw, true);
});

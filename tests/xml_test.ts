import { assertEquals, assertThrows } from "./assert.ts";
import { parseXml, XmlError } from "../scripts/protocol/xml.ts";

Deno.test("xml: parses elements, attributes, and CDATA", () => {
  const root = parseXml(
    `<?xml version="1.0" encoding="utf-8"?>
<protocol name="test_proto" link="shared" part="protocol" version="1">
  <description summary="Test &amp; Spec"><![CDATA[Line 1\nLine 2]]></description>
</protocol>`,
    "test.xml",
  );
  assertEquals(root.name, "protocol");
  assertEquals(root.attributes.get("name"), "test_proto");
  assertEquals(root.children.length, 1);
  assertEquals(root.children[0]?.text, "Line 1\nLine 2");
});

Deno.test("xml: rejects DOCTYPE declarations", () => {
  assertThrows(
    () => parseXml(`<!DOCTYPE protocol><protocol name="x"/>`, "bad.xml"),
    XmlError,
    "DOCTYPE",
  );
});

Deno.test("xml: rejects duplicate attributes", () => {
  assertThrows(
    () => parseXml(`<protocol name="a" name="b"/>`, "dup.xml"),
    XmlError,
    "duplicate attribute",
  );
});

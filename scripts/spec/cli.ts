/**
 * CLI for the Nodus XML protocol spec compiler.
 *
 * Flags:
 *   (none)        validate spec/*.xml and emit protocol.json + Starlight reference/*.md
 *   --check       fail if generated files differ from spec/*.xml byte-for-byte
 *   --sync-rust   also copy spec/generated/protocol.json to ../server-sdk/crates/sync-protocol/
 *
 * @module
 */

import { emitAllArtifacts } from "./emit.ts";
import { loadSpec, type SourceFile } from "./load.ts";
import { validateSpec } from "./validate.ts";

async function collectXml(dir: string, out: string[]): Promise<void> {
  for await (const entry of Deno.readDir(dir)) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory) {
      if (entry.name === "generated") continue;
      await collectXml(full, out);
    } else if (entry.isFile && entry.name.endsWith(".xml")) {
      out.push(full);
    }
  }
}

async function readIfExists(path: string): Promise<string | null> {
  try {
    return await Deno.readTextFile(path);
  } catch (err) {
    if (err instanceof Deno.errors.NotFound) return null;
    throw err;
  }
}

async function main(): Promise<void> {
  const check = Deno.args.includes("--check");
  const syncRust = Deno.args.includes("--sync-rust");

  const paths: string[] = [];
  await collectXml("spec", paths);
  paths.sort();

  const sources: SourceFile[] = [];
  for (const file of paths) {
    sources.push({ file, text: await Deno.readTextFile(file) });
  }

  const model = loadSpec(sources);
  const diagnostics = validateSpec(model);
  const errors = diagnostics.filter((d) => d.severity === "error");
  for (const diag of diagnostics) {
    console.error(
      `${diag.severity}: ${diag.location.file}:${diag.location.line}:${diag.location.column} [${diag.code}] ${diag.message}`,
    );
  }
  if (errors.length > 0) {
    Deno.exit(1);
  }

  const artifacts = emitAllArtifacts(model);
  const stale: string[] = [];
  for (const artifact of artifacts) {
    const existing = await readIfExists(artifact.path);
    if (existing !== artifact.content) {
      stale.push(artifact.path);
      if (!check) {
        const parent = artifact.path.slice(0, artifact.path.lastIndexOf("/"));
        await Deno.mkdir(parent, { recursive: true });
        await Deno.writeTextFile(artifact.path, artifact.content);
      }
    }
  }

  if (check && stale.length > 0) {
    console.error("Generated spec artifacts are out of date:");
    for (const s of stale) console.error(`  stale: ${s}`);
    Deno.exit(1);
  }

  if (syncRust) {
    const json = artifacts.find((a) => a.path === "spec/generated/protocol.json");
    const rustTarget = "../server-sdk/crates/sync-protocol/protocol.json";
    if (json !== undefined) {
      await Deno.writeTextFile(rustTarget, json.content);
      console.log(`Synced protocol.json -> ${rustTarget}`);
    }
  }

  console.log(
    `${
      check ? "Spec check passed" : "Spec built"
    }: ${model.documents.length} XML docs, ${artifacts.length} artifacts (${stale.length} ${
      check ? "stale" : "updated"
    }).`,
  );
}

if (import.meta.main) {
  await main();
}

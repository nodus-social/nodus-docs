/**
 * Pipeline entrypoint: load XML under `documentation/`, validate all four books,
 * contracts, relations, Mermaid diagrams, and invariants, emit HTML + `protocol.json`
 * under `build/generated/`, compile Tailwind v4 `docs/style.css`, and write
 * `documentation/PLAN.md`.
 *
 * @module
 */

import { compileStylesheet, STYLESHEET_OUTPUT } from "./css.ts";
import { emitDocFiles } from "./emit/docs.tsx";
import { renderPlanMarkdown } from "./emit/plan.ts";
import type { Diagnostic, DocSiteModel } from "./protocol/ir.ts";
import { loadSite } from "./protocol/load.ts";
import { validateSite } from "./protocol/validate.ts";
import {
  OUTPUT_DIRECTORY,
  type OutputState,
  readProtocolSources,
  writeOutputs,
} from "./util/fs.ts";
import { runtime } from "./util/runtime.ts";

export interface PipelineOptions {
  readonly root: string;
  readonly check?: boolean;
}

export interface PipelineResult {
  readonly protocol: DocSiteModel;
  readonly diagnostics: readonly Diagnostic[];
  readonly outputState: OutputState;
}

export async function runPipeline(options: PipelineOptions): Promise<PipelineResult> {
  const check = options.check ?? false;
  const sources = await readProtocolSources(options.root);
  const model = loadSite(sources);
  const diagnostics = validateSite(model);

  const errors = diagnostics.filter((d) => d.severity === "error");
  if (errors.length > 0) {
    return {
      protocol: model,
      diagnostics,
      outputState: { changed: [], unchanged: [], removed: [] },
    };
  }

  const io = runtime();
  const planPath = `${options.root}/documentation/PLAN.md`;
  const nextPlan = renderPlanMarkdown(model);
  if (!check) {
    await io.writeTextFile(planPath, nextPlan);
  }

  const emitted = emitDocFiles(model);
  const fileMap = new Map<string, string>();
  for (const file of emitted) {
    fileMap.set(file.path, file.content);
  }
  const jsonOut = {
    contracts: model.contracts.map((c) => ({
      name: c.name,
      tree: c.tree,
      enums: c.enums,
      messages: c.messages,
      interfaces: c.interfaces,
    })),
    relations: model.relations.map((r) => ({
      name: r.name,
      exchanges: r.exchanges,
    })),
  };
  fileMap.set("protocol.json", `${JSON.stringify(jsonOut, null, 2)}\n`);

  if (check) {
    const tmpDir = await io.makeTempDir();
    try {
      for (const [rel, content] of fileMap) {
        if (!rel.startsWith("docs/") || !rel.endsWith(".html")) continue;
        const abs = `${tmpDir}/${rel.slice("docs/".length)}`;
        const parent = abs.slice(0, abs.lastIndexOf("/"));
        await io.mkdir(parent, { recursive: true });
        await io.writeTextFile(abs, content);
      }
      const css = await compileStylesheet(options.root, tmpDir);
      fileMap.set(STYLESHEET_OUTPUT, css);
    } finally {
      await io.removeIfPresent(tmpDir, { recursive: true });
    }
    const outputState = await writeOutputs(options.root, fileMap, true);
    return { protocol: model, diagnostics, outputState };
  }

  const htmlState = await writeOutputs(options.root, fileMap, false, [STYLESHEET_OUTPUT]);
  const css = await compileStylesheet(options.root, `${options.root}/${OUTPUT_DIRECTORY}/docs`);
  const cssMap = new Map<string, string>(fileMap);
  cssMap.set(STYLESHEET_OUTPUT, css);
  const finalState = await writeOutputs(options.root, cssMap, false);

  return {
    protocol: model,
    diagnostics,
    outputState: {
      changed: [...new Set([...htmlState.changed, ...finalState.changed])].sort(),
      unchanged: finalState.unchanged,
      removed: [...new Set([...htmlState.removed, ...finalState.removed])].sort(),
    },
  };
}

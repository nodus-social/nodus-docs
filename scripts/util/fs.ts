/**
 * Filesystem access for the Nodus documentation compiler pipeline.
 *
 * Deterministic output: sorted directory listings, byte-comparison in check mode,
 * and removal of stale generated files that no longer have XML sources.
 *
 * @module
 */

import type { SourceFile } from "../protocol/load.ts";
import { type DirectoryEntry, runtime } from "./runtime.ts";

/** Directory holding the authored XML documents, relative to the repository root. */
export const SOURCE_DIRECTORY = "documentation";

/** Directory the pipeline writes generated output to, relative to the repository root. */
export const OUTPUT_DIRECTORY = "build/generated";

/** Read every authored XML document under `documentation/`, sorted by path. */
export async function readProtocolSources(root: string): Promise<SourceFile[]> {
  const files = runtime();
  const paths: string[] = [];
  await collectXml(`${root}/${SOURCE_DIRECTORY}`, SOURCE_DIRECTORY, paths);
  paths.sort((left, right) => left.localeCompare(right));
  const sources: SourceFile[] = [];
  for (const path of paths) {
    const text = await files.readTextFile(`${root}/${path}`);
    sources.push({ file: path, text });
  }
  return sources;
}

async function collectXml(absolute: string, relative: string, out: string[]): Promise<void> {
  const files = runtime();
  const entries: { name: string; isDirectory: boolean; isFile: boolean }[] = [];
  try {
    for await (const entry of files.readDir(absolute)) {
      entries.push({ name: entry.name, isDirectory: entry.isDirectory, isFile: entry.isFile });
    }
  } catch (error) {
    if (files.isNotFound(error)) {
      throw new Error(`no documentation directory at "${relative}"`, { cause: error });
    }
    throw error;
  }
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const childAbsolute = `${absolute}/${entry.name}`;
    const childRelative = `${relative}/${entry.name}`;
    if (entry.isDirectory) {
      await collectXml(childAbsolute, childRelative, out);
    } else if (entry.isFile && entry.name.endsWith(".xml")) {
      out.push(childRelative);
    }
  }
}

export interface OutputState {
  changed: string[];
  unchanged: string[];
  removed: string[];
}

export async function writeOutputs(
  root: string,
  files: ReadonlyMap<string, string>,
  check: boolean,
  retained: readonly string[] = [],
): Promise<OutputState> {
  const io = runtime();
  const state: OutputState = { changed: [], unchanged: [], removed: [] };
  const paths = [...files.keys()].sort((left, right) => left.localeCompare(right));
  for (const path of paths) {
    const content = files.get(path) ?? "";
    const absolute = `${root}/${OUTPUT_DIRECTORY}/${path}`;
    const existing = await readIfPresent(absolute);
    if (existing === content) {
      state.unchanged.push(path);
      continue;
    }
    state.changed.push(path);
    if (!check) {
      const parent = absolute.slice(0, absolute.lastIndexOf("/"));
      await io.mkdir(parent, { recursive: true });
      await io.writeTextFile(absolute, content);
    }
  }
  const produced = new Set([...paths, ...retained]);
  const present = await collectGenerated(`${root}/${OUTPUT_DIRECTORY}`, "", []);
  state.removed = present
    .filter((path) => !produced.has(path))
    .sort((left, right) => left.localeCompare(right));
  if (!check) {
    for (const path of state.removed) {
      await io.remove(`${root}/${OUTPUT_DIRECTORY}/${path}`);
    }
  }
  return state;
}

async function collectGenerated(
  absolute: string,
  relative: string,
  out: string[],
): Promise<string[]> {
  const files = runtime();
  const entries: DirectoryEntry[] = [];
  try {
    for await (const entry of files.readDir(absolute)) {
      entries.push(entry);
    }
  } catch (error) {
    if (files.isNotFound(error)) {
      return out;
    }
    throw error;
  }
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const childRelative = relative === "" ? entry.name : `${relative}/${entry.name}`;
    if (entry.isDirectory) {
      await collectGenerated(`${absolute}/${entry.name}`, childRelative, out);
    } else if (entry.isFile) {
      out.push(childRelative);
    }
  }
  return out;
}

async function readIfPresent(path: string): Promise<string | null> {
  const io = runtime();
  try {
    return await io.readTextFile(path);
  } catch (error) {
    if (io.isNotFound(error)) {
      return null;
    }
    throw error;
  }
}

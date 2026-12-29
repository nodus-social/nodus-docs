/**
 * The pipeline's slice of the runtime.
 *
 * Everything the pipeline needs from the host lives behind this one interface:
 * reading and writing files, listing a directory, the command line, and process
 * exit. Two things fall out of that. The pipeline names its runtime dependencies
 * in one place instead of scattering `Deno.*` through every module, and the
 * modules stay testable from anything that can supply this interface — a plain
 * TypeScript editor sees a fully typed contract rather than an undeclared global.
 *
 * The interface is deliberately the smallest set of operations the pipeline uses.
 * Adding a member is a deliberate act: the pipeline must keep running on a stock
 * Deno install, and the only permission outside reading and writing files is the one
 * the stylesheet compiler needs to run the Tailwind CLI.
 *
 * @module
 */

/** One directory entry, as much of it as the pipeline looks at. */
export interface DirectoryEntry {
  /** Base name of the entry. */
  name: string;
  /** Whether the entry is a directory. */
  isDirectory: boolean;
  /** Whether the entry is a regular file. */
  isFile: boolean;
}

/** The runtime operations the pipeline depends on. */
export interface Runtime {
  /** Files passed after the script name. */
  readonly args: readonly string[];
  /** Read a file as UTF-8 text. */
  readTextFile(path: string): Promise<string>;
  /** Write a file as UTF-8 text, creating it if needed. */
  writeTextFile(path: string, data: string): Promise<void>;
  /** Create a directory, and its parents when `recursive` is set. */
  mkdir(path: string, options?: { readonly recursive?: boolean }): Promise<void>;
  /** Create a directory under the system temporary root and return its path. */
  makeTempDir(): Promise<string>;
  /** List a directory. */
  readDir(path: string): AsyncIterable<DirectoryEntry>;
  /** Delete a file, or a directory tree when `recursive` is set. */
  remove(path: string, options?: { readonly recursive?: boolean }): Promise<void>;
  /** Delete a file or directory if it exists. */
  removeIfPresent(path: string, options?: { readonly recursive?: boolean }): Promise<void>;
  /** Run a command to completion and collect its output. */
  run(
    command: string,
    args: readonly string[],
    options?: { readonly cwd?: string },
  ): Promise<CommandResult>;
  /** Whether an error means "this path does not exist". */
  isNotFound(error: unknown): boolean;
  /** Terminate the process with an exit code. */
  exit(code: number): never;
  /** Render a value for a failure message. */
  inspect(value: unknown, options?: { readonly depth?: number }): string;
  /** Register a test case. */
  test(name: string, run: () => void | Promise<void>): void;
}

/** How a command finished. */
export interface CommandResult {
  /** Exit code, zero for success. */
  code: number;
  /** What the command wrote to standard output. */
  stdout: string;
  /** What the command wrote to standard error. */
  stderr: string;
}

/** Shape of the Deno global, as far as this module is concerned. */
interface DenoGlobal {
  args: string[];
  readTextFile(path: string): Promise<string>;
  writeTextFile(path: string, data: string): Promise<void>;
  mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
  makeTempDir(): Promise<string>;
  readDir(path: string): AsyncIterable<DirectoryEntry>;
  remove(path: string, options?: { recursive?: boolean }): Promise<void>;
  Command: new (
    command: string,
    options?: { args?: string[]; cwd?: string; stdout?: "piped"; stderr?: "piped" },
  ) => {
    output(): Promise<{ code: number; stdout: Uint8Array; stderr: Uint8Array }>;
  };
  errors: { NotFound: new (message?: string) => Error };
  exit(code: number): never;
  inspect(value: unknown, options?: { depth?: number }): string;
  test(name: string, run: () => void | Promise<void>): void;
}

function denoGlobal(): DenoGlobal {
  const candidate = (globalThis as { Deno?: DenoGlobal }).Deno;
  if (candidate === undefined) {
    throw new Error(
      "the protocol pipeline needs the Deno runtime; run it with `deno task build`",
    );
  }
  return candidate;
}

/** The runtime the pipeline is running on. */
export function runtime(): Runtime {
  const deno = denoGlobal();
  return {
    get args() {
      return deno.args;
    },
    readTextFile: (path) => deno.readTextFile(path),
    writeTextFile: (path, data) => deno.writeTextFile(path, data),
    mkdir: (path, options) => deno.mkdir(path, options),
    makeTempDir: () => deno.makeTempDir(),
    readDir: (path) => deno.readDir(path),
    remove: (path, options) => deno.remove(path, options),
    removeIfPresent: async (path, options) => {
      try {
        await deno.remove(path, options);
      } catch (error) {
        if (!(error instanceof deno.errors.NotFound)) {
          throw error;
        }
      }
    },
    run: async (command, args, settings) => {
      const options: { args: string[]; cwd?: string; stdout: "piped"; stderr: "piped" } = {
        args: [...args],
        stdout: "piped",
        stderr: "piped",
      };
      if (settings?.cwd !== undefined) {
        options.cwd = settings.cwd;
      }
      const process = new deno.Command(command, options);
      const { code, stdout, stderr } = await process.output();
      return {
        code,
        stdout: new TextDecoder().decode(stdout),
        stderr: new TextDecoder().decode(stderr),
      };
    },
    isNotFound: (error) => error instanceof deno.errors.NotFound,
    exit: (code) => deno.exit(code),
    inspect: (value, options) => deno.inspect(value, options),
    test: (name, run) => deno.test(name, run),
  };
}

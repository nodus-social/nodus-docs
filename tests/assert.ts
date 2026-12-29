export function assertEquals<T>(actual: T, expected: T, message?: string): void {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(
      `${message ? `${message}: ` : ""}expected ${e}, got ${a}`,
    );
  }
}

export function assertThrows(
  fn: () => unknown,
  // deno-lint-ignore no-explicit-any
  ErrorClass?: new (...args: any[]) => Error,
  msgIncludes?: string,
): void {
  let caught: unknown;
  let threw = false;
  try {
    fn();
  } catch (err) {
    threw = true;
    caught = err;
  }
  if (!threw) {
    throw new Error("expected function to throw, but it did not");
  }
  if (ErrorClass !== undefined && !(caught instanceof ErrorClass)) {
    throw new Error(`expected error of type ${ErrorClass.name}, got ${String(caught)}`);
  }
  if (msgIncludes !== undefined) {
    const msg = caught instanceof Error ? caught.message : String(caught);
    if (!msg.includes(msgIncludes)) {
      throw new Error(`expected error message to include "${msgIncludes}", got "${msg}"`);
    }
  }
}

export function assertMatch(actual: string, pattern: RegExp, message?: string): void {
  if (!pattern.test(actual)) {
    throw new Error(
      `${message ? `${message}: ` : ""}expected "${actual}" to match ${String(pattern)}`,
    );
  }
}

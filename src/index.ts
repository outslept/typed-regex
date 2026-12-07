import type { InferRegExp, TypedMatchArray } from "./types.js";

export type { InferRegExp, TypedMatchArray } from "./types.js";

/** A `RegExp` whose `exec` result is typed from the pattern literal. */
export interface TypedRegExp<P extends string> extends Omit<RegExp, "exec"> {
  exec(string: string): TypedMatchArray<P> | null;
}

/**
 * Creates a `RegExp` whose capture groups are typed from the pattern.
 * A pattern with unbalanced or unsupported group syntax is a compile-time error.
 */
export function typedRegex<P extends string>(
  pattern: [InferRegExp<P>] extends [never] ? never : P,
  flags?: string,
): TypedRegExp<P> {
  // `RegExp` and `TypedRegExp<P>` are only related through a deferred conditional type,
  // so a direct assertion may be rejected. This is the runtime-to-type boundary.
  return new RegExp(pattern, flags) as unknown as TypedRegExp<P>;
}

/** Flattens an intersection into a single object type. */
type Prettify<T> = { [K in keyof T]: T[K] } & {};

/** One parenthesis scope while the pattern is being walked. */
type Frame = {
  /** The group's own capture: `[string]` for a capturing group, `[]` otherwise. */
  self: [string] | [];
  /** The group's own named capture, if any. */
  selfNamed: Record<string, unknown>;
  /** Positional captures collected from children, in opening order. */
  arr: unknown[];
  /** Named captures collected from children. */
  named: Record<string, unknown>;
  /**
   * True when this scope contains `|` or is a negative lookaround.
   * Captures inside it may not participate in the match.
   */
  alt: boolean;
};

type NewFrame<
  Self extends [string] | [] = [],
  Named extends Record<string, unknown> = {},
  Alt extends boolean = false,
> = {
  self: Self;
  selfNamed: Named;
  arr: [];
  named: {};
  alt: Alt;
};

/** Makes every property `T[K] | undefined` when `B` is true. */
type Opt<T, B extends boolean> = {
  [K in keyof T]: B extends true ? T[K] | undefined : T[K];
};

/** Folds a closed child scope into its parent. */
type CloseGroup<
  Parent extends Frame,
  Child extends Frame,
  SelfOpt extends boolean,
  InnerOpt extends boolean = SelfOpt extends true ? true : Child["alt"],
> = {
  self: Parent["self"];
  selfNamed: Parent["selfNamed"];
  arr: [...Parent["arr"], ...Opt<Child["self"], SelfOpt>, ...Opt<Child["arr"], InnerOpt>];
  named: Parent["named"] & Opt<Child["selfNamed"], SelfOpt> & Opt<Child["named"], InnerOpt>;
  alt: Parent["alt"];
};

/** Marks the innermost open scope as containing an alternation. */
type MarkAlt<S extends Frame[]> = S extends [...infer Init extends Frame[], infer Top extends Frame]
  ? [
      ...Init,
      {
        self: Top["self"];
        selfNamed: Top["selfNamed"];
        arr: Top["arr"];
        named: Top["named"];
        alt: true;
      },
    ]
  : never;

/** Skips a character class body. Input starts right after the opening `[`. */
type SkipClass<S extends string> = S extends `\\${infer _}${infer Rest}`
  ? SkipClass<Rest>
  : S extends `]${infer Rest}`
    ? Rest
    : S extends `${infer _}${infer Rest}`
      ? SkipClass<Rest>
      : never;

/** True when the quantifier that follows a group allows zero repetitions. */
type IsOptionalAfter<S extends string> = S extends
  | `?${string}`
  | `*${string}`
  | `{0,${string}`
  | `{0}${string}`
  ? true
  : false;

/**
 * Walks a regular expression source and infers its capture groups.
 * Resolves to `never` for unbalanced or unsupported syntax.
 */
export type InferRegExp<S extends string, Stack extends Frame[] = [NewFrame]> = S extends ""
  ? Stack extends [infer Root extends Frame]
    ? {
        arr: Opt<Root["arr"], Root["alt"]>;
        named: Prettify<Opt<Root["named"], Root["alt"]>>;
      }
    : never
  : S extends `\\${infer _}${infer Rest}`
    ? InferRegExp<Rest, Stack>
    : S extends `[${infer Rest}`
      ? SkipClass<Rest> extends infer Next extends string
        ? [Next] extends [never]
          ? never
          : InferRegExp<Next, Stack>
        : never
      : S extends `|${infer Rest}`
        ? InferRegExp<Rest, MarkAlt<Stack>>
        : S extends `(?!${infer Rest}` | `(?<!${infer Rest}`
          ? // Captures inside a negative lookaround never participate in a successful match.
            InferRegExp<Rest, [...Stack, NewFrame<[], {}, true>]>
          : S extends `(?:${infer Rest}` | `(?=${infer Rest}` | `(?<=${infer Rest}`
            ? InferRegExp<Rest, [...Stack, NewFrame]>
            : S extends `(?<${infer Name}>${infer Rest}`
              ? Name extends "" | `${string})${string}`
                ? never
                : InferRegExp<Rest, [...Stack, NewFrame<[string], Record<Name, string>>]>
              : S extends `(?${string}`
                ? // Unknown group syntax, for example `(?i:` modifiers or a broken `(?<name`.
                  never
                : S extends `(${infer Rest}`
                  ? InferRegExp<Rest, [...Stack, NewFrame<[string]>]>
                  : S extends `)${infer Rest}`
                    ? Stack extends [
                        ...infer Init extends Frame[],
                        infer Parent extends Frame,
                        infer Child extends Frame,
                      ]
                      ? InferRegExp<
                          Rest,
                          [...Init, CloseGroup<Parent, Child, IsOptionalAfter<Rest>>]
                        >
                      : never
                    : S extends `${infer _}${infer Rest}`
                      ? InferRegExp<Rest, Stack>
                      : never;

/** The result of `exec` for pattern `P`. */
export type TypedMatchArray<P extends string> = [InferRegExp<P>] extends [never]
  ? never
  : InferRegExp<P> extends { arr: infer A extends unknown[]; named: infer N }
    ? [string, ...A] &
        Pick<RegExpExecArray, "index" | "input"> & {
          /** `undefined` at runtime when the pattern has no named groups. */
          groups: [keyof N] extends [never] ? undefined : N;
        }
    : never;

# typed-regexp

Type-level parser that turns a RegExp string literal into a typed `exec` result. Infers capture group tuples and named group objects at compile time. Zero dependencies, no build step, and a one-line runtime (`new RegExp`).

## Usage

```ts
import { typedRegex } from "typed-regexp";

// 1. Named groups, non-capturing groups, character classes and optionality
const dateRe = typedRegex("^(?<year>\\d{4})-(?:\\d{2})(?:-(?<day>[\\d()]+))?$");
const match = dateRe.exec("2025-05");

if (match) {
  match[1]; // string
  match[2]; // string | undefined
  match.groups; // { year: string; day: string | undefined }
}

// 2. Alternation makes captures inside the branches optional
const altRe = typedRegex("^((?<word>[a-z]+)|\\d+)$");
const altMatch = altRe.exec("123");

if (altMatch) {
  altMatch[1]; // string
  altMatch[2]; // string | undefined
  altMatch.groups.word; // string | undefined
}

// 3. Unbalanced groups and classes are compile-time errors
typedRegex("(?<id>\\d+"); // Type error: not assignable to parameter of type 'never'
```

## Supported syntax

| Construct                     | Example                  | Inferred type                                               |
| ----------------------------- | ------------------------ | ----------------------------------------------------------- |
| Capture group                 | `(\d+)`                  | `string` in the tuple                                       |
| Named group                   | `(?<id>\d+)`             | `string` in the tuple and `{ id: string }` in `groups`      |
| Non-capturing group           | `(?:...)`                | Ignored, inner captures are kept                            |
| Positive lookaround           | `(?=...)`, `(?<=...)`    | Ignored, inner captures are kept                            |
| Negative lookaround           | `(?!...)`, `(?<!...)`    | Inner captures are `string \| undefined`                    |
| Optional quantifier           | `(...)?`, `(...)*`       | The group and its nested captures are `string \| undefined` |
| Zero-allowing counted repeat  | `(...){0}`, `(...){0,n}` | The group and its nested captures are `string \| undefined` |
| Alternation                   | `(a)\|(b)`               | Captures inside the branches are `string \| undefined`      |
| Escapes and character classes | `\(`, `[(]`              | Skipped by the group parser                                 |

`groups` is `undefined` when the pattern has no named groups, matching the runtime.

### Rejected at compile time

`typedRegex` accepts only patterns that resolve to a type other than `never`:

- unbalanced `(` or `)`
- an unclosed `[`
- an empty or unclosed group name: `(?<>a)`, `(?<name`
- any other `(?...` construct, for example `(?i:...)` modifiers

### Not checked

Only the structure above is validated. Other invalid patterns still throw `SyntaxError` at runtime, for example `a**`, `[b-a]`, a trailing `\`, or a quantifier with nothing to repeat.

## API

### `typedRegex(pattern, flags?)`

Returns a `TypedRegExp<P>`: a `RegExp` whose `exec` returns `TypedMatchArray<P> | null`. Every other `RegExp` member keeps its usual type.

### Types

- `InferRegExp<P>` resolves to `{ arr, named }` for a pattern, or `never` for a rejected one.
- `TypedMatchArray<P>` is `[string, ...captures]` plus `index`, `input` and `groups`.

## How it works

`InferRegExp<P>` is a tail-recursive template literal parser that keeps a stack of group frames (`types.ts`). An opening parenthesis pushes a frame. A closing `)` pops it, looks at the quantifier that follows (`?`, `*`, `{0,`, `{0}`) and at the frame's alternation flag (set by `|` or a negative lookaround), and merges the child's captures into the parent.

At runtime, `typedRegex(pattern, flags)` returns `new RegExp(pattern, flags)` cast to `TypedRegExp<P>`.

## Limitations

- **Literal strings only.** A dynamic `string` makes the parameter `never`, and a `/.../` literal is not accepted.
- **Recursion depth.** The parser spends at least one tail-recursion step per pattern character, and TypeScript stops at 1000 (`TS2589`). Very long patterns can hit this.
- **The `v` flag.** Flags are not inspected. Nested classes such as `[[a-z]--[b]]` are mis-parsed.
- **Only `exec` is typed.** `str.match(re)`, `matchAll`, and `replace` callbacks use the standard types.
- **No `indices`.** The `d` flag is not reflected in the result type.
- **`g` and `y`.** `lastIndex` state is not modeled.

## License

MIT

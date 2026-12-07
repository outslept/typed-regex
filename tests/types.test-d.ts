import { expect, expectTypeOf, test } from "vite-plus/test";
import type { InferRegExp, TypedMatchArray } from "../src/types.js";
import { typedRegex } from "../src/index.ts";

test("InferRegExp infers positional, named and non-capturing groups", () => {
  expectTypeOf<
    InferRegExp<"(\\d{4})-(?<month>\\d{2})-(?:\\d{2})(?=end)(?!x)(?<=a)(?<!b)">
  >().toEqualTypeOf<{
    arr: [string, string];
    named: { month: string };
  }>();
});

test("InferRegExp marks groups with ?, *, {0, and | as optional", () => {
  expectTypeOf<InferRegExp<"(?<a1>a)?(b)*(c){0,2}">>().toEqualTypeOf<{
    arr: [string | undefined, string | undefined, string | undefined];
    named: { a1: string | undefined };
  }>();

  expectTypeOf<InferRegExp<"(?<left>a)|(?<right>b)">>().toEqualTypeOf<{
    arr: [string | undefined, string | undefined];
    named: { left: string | undefined; right: string | undefined };
  }>();
});

test("InferRegExp handles nested groups, character classes and escaped parens", () => {
  expectTypeOf<InferRegExp<"\\([\\]()]+(?<outer>a(?<inner>b))?\\)">>().toEqualTypeOf<{
    arr: [string | undefined, string | undefined];
    named: { outer: string | undefined; inner: string | undefined };
  }>();
});

test("InferRegExp resolves invalid group syntax to never", () => {
  expectTypeOf<InferRegExp<"(unclosed">>().toEqualTypeOf<never>();
  expectTypeOf<InferRegExp<"unopened)">>().toEqualTypeOf<never>();
  expectTypeOf<InferRegExp<"[unclosed">>().toEqualTypeOf<never>();
  expectTypeOf<InferRegExp<"(?<>a)">>().toEqualTypeOf<never>();
  expectTypeOf<InferRegExp<"(?<a)b)">>().toEqualTypeOf<never>();
  expectTypeOf<InferRegExp<"(?<unclosed">>().toEqualTypeOf<never>();
});

test("captures inside negative lookarounds are optional", () => {
  expectTypeOf<InferRegExp<"(?!(a))b">["arr"]>().toEqualTypeOf<[string | undefined]>();
  expectTypeOf<InferRegExp<"(?<!(a))b">["arr"]>().toEqualTypeOf<[string | undefined]>();
  expectTypeOf<InferRegExp<"(?!(?<n>a))b">["named"]>().toEqualTypeOf<{
    n: string | undefined;
  }>();
  // Positive lookaround captures do participate.
  expectTypeOf<InferRegExp<"(?=(a))a">["arr"]>().toEqualTypeOf<[string]>();

  const rx = typedRegex("(?!(a))b");
  expect(rx.exec("b")?.[1]).toBeUndefined();
});

test("a {0} quantifier makes the group optional", () => {
  expectTypeOf<InferRegExp<"(a){0}">["arr"]>().toEqualTypeOf<[string | undefined]>();
  expectTypeOf<InferRegExp<"(a){0,}">["arr"]>().toEqualTypeOf<[string | undefined]>();
  expectTypeOf<InferRegExp<"(a){1}">["arr"]>().toEqualTypeOf<[string]>();
});

test("unknown group syntax resolves to never", () => {
  expectTypeOf<InferRegExp<"(?i:a)">>().toEqualTypeOf<never>();
  expectTypeOf<InferRegExp<"(?<n>a)(?i:b)">>().toEqualTypeOf<never>();
  expectTypeOf<TypedMatchArray<"(?i:a)">>().toEqualTypeOf<never>();
});

test("groups is undefined when the pattern has no named groups", () => {
  expectTypeOf<TypedMatchArray<"(a)">["groups"]>().toEqualTypeOf<undefined>();
  expectTypeOf<TypedMatchArray<"(?<n>a)">["groups"]>().toEqualTypeOf<{ n: string }>();

  expect(typedRegex("(a)").exec("a")?.groups).toBeUndefined();
});

test("index and input are available on the match", () => {
  const match = typedRegex("(b)").exec("abc");
  expectTypeOf(match?.index).toEqualTypeOf<number | undefined>();
  expectTypeOf(match?.input).toEqualTypeOf<string | undefined>();
  expect(match?.index).toBe(1);
  expect(match?.input).toBe("abc");
});

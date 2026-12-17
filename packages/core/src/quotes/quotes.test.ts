import { describe, expect, test } from "vitest";
import english from "./en.json" with { type: "json" };
import { pickQuote } from "./quotes.ts";
import russian from "./ru.json" with { type: "json" };

describe.each([
  { locale: "en", count: 88, quotes: english.quotes },
  { locale: "ru", count: 82, quotes: russian.quotes },
] as const)("the quotes in $locale", ({ locale, count, quotes }) => {
  test("are all there, each with its text and author", () => {
    expect(quotes).toHaveLength(count);
    for (const { quote, author } of quotes) {
      expect(quote.trim()).not.toBe("");
      expect(author.trim()).not.toBe("");
    }
  });

  test("never come twice in a row", () => {
    let previous = pickQuote(locale);
    for (let round = 0; round < 1000; round += 1) {
      const next = pickQuote(locale, previous);
      expect(quotes).toContainEqual(next);
      expect(next.quote).not.toBe(previous.quote);
      previous = next;
    }
  });
});

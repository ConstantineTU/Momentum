import { expect, test } from "vitest";
import english from "./en.json" with { type: "json" };
import { browserLocale } from "./i18n.ts";
import russian from "./ru.json" with { type: "json" };

/**
 * Every key with its path and the placeholders of its text, such as
 * "notices.unsaved {{names}}", so that the test names what is missing.
 */
const outline = (node: object, parent = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[parent + key, ...(value.match(/{{.+?}}/g) ?? []).sort()].join(" ")]
      : outline(value as object, `${parent}${key}.`),
  );

test("both languages have the same strings with the same placeholders", () => {
  expect(outline(russian).sort()).toEqual(outline(english).sort());
});

test.each([
  ["ru", "ru"],
  ["ru-RU", "ru"],
  ["ru-BY", "ru"],
  ["en-US", "en"],
  ["de-DE", "en"],
  ["rue", "en"],
])("a browser in %s starts in %s", (language, locale) => {
  expect(browserLocale(language)).toBe(locale);
});

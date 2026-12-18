import { expect, test } from "vitest";
import english from "./en.json" with { type: "json" };
import { browserLocale } from "./i18n.ts";
import russian from "./ru.json" with { type: "json" };

/** The ending of a text for a number: "tooBig_few". */
const pluralForm = /_(zero|one|two|few|many|other)$/;

/** Every text with its path, such as ["notices.unsaved", "{{names}}"]. */
const entries = (node: object, parent = ""): (readonly [string, string])[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[parent + key, value] as const]
      : entries(value as object, `${parent}${key}.`),
  );

/**
 * Every key with its placeholders, such as "notices.unsaved {{names}}", so
 * that the test names what is missing. The forms for numbers count as one.
 */
const outline = (texts: object): string[] => [
  ...new Set(
    entries(texts).map(([key, value]) =>
      [
        key.replace(pluralForm, ""),
        ...(value.match(/{{.+?}}/g) ?? []).sort(),
      ].join(" "),
    ),
  ),
];

test("both languages have the same strings with the same placeholders", () => {
  expect(outline(russian).sort()).toEqual(outline(english).sort());
});

test.each([
  ["en", english],
  ["ru", russian],
])(
  "every text for a number in %s has the forms of the language",
  (locale, texts) => {
    const needed = new Intl.PluralRules(locale)
      .resolvedOptions()
      .pluralCategories.toSorted();
    const keys = entries(texts).map(([key]) => key);
    const counted = new Set(
      keys
        .filter((key) => pluralForm.test(key))
        .map((key) => key.replace(pluralForm, "")),
    );

    for (const base of counted) {
      const forms = keys
        .filter((key) => key.replace(pluralForm, "") === base && key !== base)
        .map((key) => pluralForm.exec(key)![1])
        .sort();
      expect([base, ...forms]).toEqual([base, ...needed]);
    }
  },
);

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

import { expect, test } from "vitest";
import { isUnwanted, timeShown } from "./categories.ts";

test.each([
  { time: "morning", categories: ["Sunrises of Laos", "Lakes of Laos"] },
  { time: "morning", categories: ["Dawn in California"] },
  { time: "morning", categories: ["Trees at sunrise in Germany", "Twilight"] },
  { time: "evening", categories: ["Sunsets of Kemerovo Oblast"] },
  { time: "evening", categories: ["Dusk in Laos", "Blue hour in Laos"] },
  { time: "night", categories: ["Milky Way Galaxy in Brazil"] },
  { time: "night", categories: ["Aurora borealis in Norway"] },
  { time: "night", categories: ["Lakes of Germany at night"] },
  { time: "afternoon", categories: ["Mountains of Chile", "Blue sky"] },
  // Photographers sort both into one category, which says nothing.
  {
    time: "morning",
    categories: ["Quality images of sunsets and sunrises", "Sunrises in 2013"],
  },
])("$categories show the $time", ({ time, categories }) => {
  expect(timeShown(categories)).toBe(time);
});

test.each([
  { categories: ["Sunrises of Laos", "Sunsets of Laos"] },
  { categories: ["Sunsets of Andorra", "Mountains at night"] },
  { categories: ["Twilight in Norway"] },
  { categories: ["Golden hour", "Mountains of Chile"] },
  { categories: ["Sunsets and sunrises"] },
])("$categories could be any time", ({ categories }) => {
  expect(timeShown(categories)).toBeNull();
});

test.each([
  "Hekla Aurora (aircraft)",
  "Automobiles in Germany photographed in 2021",
  "Artworks with Wikidata item",
  "1856 paintings from Sweden",
  "PD-old-100-expired",
  "PD-Art (PD-old-auto-expired)",
  "Featured montages",
  "Black and white photographs of the Alps",
  "Personality rights warning",
  "Deletion requests August 2026",
  "Media missing permission as of 17 December 2026",
  "Media without a source as of 17 December 2026",
  "Candidates for speedy deletion",
  "Copyright violations",
])("a file in %j is not for the feed", (name) => {
  expect(isUnwanted(["Lakes of Germany", name])).toBe(true);
});

test("a landscape is wanted", () => {
  expect(
    isUnwanted([
      "Lakes of Germany",
      "Media with locations",
      "Self-published work",
    ]),
  ).toBe(false);
});

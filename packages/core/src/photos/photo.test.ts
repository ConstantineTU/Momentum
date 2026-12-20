import { describe, expect, test } from "vitest";
import { cleanCredit, maxCreditLength, photoSchema } from "./photo.ts";

const photo = {
  author: {
    name: "Diego Delso",
    url: "https://www.wikidata.org/wiki/Q28147777",
  },
  license: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: "https://commons.wikimedia.org/wiki/File:Cerro_Aucanquilcha.jpg",
  width: 8688,
  height: 5792,
  images: [
    {
      width: 1280,
      url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Cerro.jpg/1280px-Cerro.jpg",
    },
  ],
};
const withImage = (url: string) => ({
  ...photo,
  images: [{ width: 1280, url }],
});

test("a photo with a full credit is fine, also when the author has no page", () => {
  expect(photoSchema.parse(photo)).toEqual(photo);

  const { name } = photo.author;
  expect(photoSchema.parse({ ...photo, author: { name } })).toEqual({
    ...photo,
    author: { name },
  });
});

test.each([
  { problem: "no author", changed: { ...photo, author: undefined } },
  { problem: "an empty author", changed: { ...photo, author: { name: " " } } },
  { problem: "no licence", changed: { ...photo, license: undefined } },
  {
    problem: "a licence without a link",
    changed: { ...photo, license: { name: "CC BY-SA 4.0" } },
  },
  { problem: "no source", changed: { ...photo, source: undefined } },
  { problem: "no size", changed: { ...photo, height: undefined } },
  { problem: "no image", changed: { ...photo, images: [] } },
])("$problem makes a photo unusable", ({ changed }) => {
  expect(photoSchema.safeParse(changed).success).toBe(false);
});

describe("links lead only where they should", () => {
  test.each([
    "https://thumb.wikimedia.org/a.jpg",
    "https://upload.wikimedia.org/a.jpg",
  ])("an image may come from %s", (url) => {
    expect(photoSchema.safeParse(withImage(url)).success).toBe(true);
  });

  test.each([
    "https://wikimedia.org.example.com/a.jpg",
    "https://evil-wikimedia.org/a.jpg",
    "https://example.com/thumb.wikimedia.org/a.jpg",
    "http://thumb.wikimedia.org/a.jpg",
    "//thumb.wikimedia.org/a.jpg",
    "/a.jpg",
    "data:image/png;base64,AAAA",
    "not an address",
  ])("an image may not come from %s", (url) => {
    expect(photoSchema.safeParse(withImage(url)).success).toBe(false);
  });

  test.each([
    { part: "author", url: "https://www.flickr.com/people/1" },
    { part: "author", url: "javascript:alert(1)" },
    { part: "license", url: "https://example.com/licenses/by/4.0/" },
  ] as const)("the $part cannot link to $url", ({ part, url }) => {
    const changed = { ...photo, [part]: { ...photo[part], url } };
    expect(photoSchema.safeParse(changed).success).toBe(false);
  });

  test("the source is always a page of Commons", () => {
    const source = "https://upload.wikimedia.org/File:Cerro.jpg";
    expect(photoSchema.safeParse({ ...photo, source }).success).toBe(false);
  });
});

test("a credit that is too long is refused, not cut", () => {
  const credit = (length: number) => ({
    ...photo,
    author: { name: "a".repeat(length) },
  });

  expect(photoSchema.safeParse(credit(maxCreditLength)).success).toBe(true);
  expect(photoSchema.safeParse(credit(maxCreditLength + 1)).success).toBe(
    false,
  );
});

test("a photo may say that it is a painting or of space, and where it is kept", () => {
  const painting = { ...photo, kind: "painting", institution: "Rijksmuseum" };
  const space = { ...photo, kind: "space" };

  expect(photoSchema.parse(painting)).toStrictEqual(painting);
  expect(photoSchema.parse(space)).toStrictEqual(space);
  expect(photoSchema.safeParse({ ...photo, kind: "sculpture" }).success).toBe(
    false,
  );
});

test("an institution that is too long is refused, like a credit", () => {
  const keptIn = (length: number) => ({
    ...photo,
    kind: "painting",
    institution: "a".repeat(length),
  });

  expect(photoSchema.safeParse(keptIn(maxCreditLength)).success).toBe(true);
  expect(photoSchema.safeParse(keptIn(maxCreditLength + 1)).success).toBe(
    false,
  );
});

test("a credit loses what could turn or hide the text around it", () => {
  const name = "\u202eAnna\u0007 \u2066B.\u2069\u200f\n  Smith\u061c ";
  expect(cleanCredit(name)).toBe("Anna B. Smith");
  expect(photoSchema.parse({ ...photo, author: { name } }).author.name).toBe(
    "Anna B. Smith",
  );
});

test.each(["Jane \u200e Doe", "Jane\u0007\n\u202a Doe", "Anna\nSmith"])(
  "a credit cleaned twice is the same as once: %j",
  (name) => {
    const cleaned = cleanCredit(name);
    expect(cleaned.split(" ")).toHaveLength(2);
    expect(cleanCredit(cleaned)).toBe(cleaned);
  },
);

test("a credit keeps its own letters and signs", () => {
  const name = "© Simo Räsänen / Асылхан Абдрахманов / نگار‌ها";
  expect(cleanCredit(name)).toBe(name);
});

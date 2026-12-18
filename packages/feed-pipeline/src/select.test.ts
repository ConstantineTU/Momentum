import { photoSchema } from "@momentum/core/feed";
import { describe, expect, test } from "vitest";
import recorded from "../fixtures/commons-files.json" with { type: "json" };
import { type CommonsFile, createCommons } from "./commons-client.ts";
import { chooseForDay, toPhoto } from "./select.ts";

const files = await createCommons({
  fetch: async () => Response.json(recorded),
  wait: async () => {},
}).search("anything");
const file = (start: string): CommonsFile =>
  files.find(({ title }) => title.startsWith(`File:${start}`))!;

const day = new Date("2026-12-17");
const daysBefore = (days: number) =>
  new Date(day.getTime() - days * 86_400_000);
const landscape = file("Cerro Aucanquilcha");

test("a landscape gets its credit, its licence and its links", () => {
  const folder =
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Cerro_Aucanquilcha%2C_Chile%2C_2016-02-10%2C_DD_15.JPG";
  const name = "Cerro_Aucanquilcha%2C_Chile%2C_2016-02-10%2C_DD_15.JPG";

  expect(toPhoto(landscape, day)).toEqual({
    author: {
      name: "Diego Delso",
      url: "https://www.wikidata.org/wiki/Q28147777",
    },
    license: {
      name: "CC BY-SA 4.0",
      url: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    source: `https://commons.wikimedia.org/wiki/File:${name}`,
    width: 8688,
    height: 5792,
    images: [1280, 1920, 3840].map((width) => ({
      width,
      url: `${folder}/${width}px-${name}`,
    })),
  });
});

test("thumbnails are never wider than the photo", () => {
  const widths = (changed: CommonsFile) =>
    toPhoto(changed, day)!.images.map(({ width }) => width);

  expect(widths(file("Karula"))).toEqual([1280, 1920]);
  expect(widths({ ...landscape, width: 3840, height: 2560 })).toEqual([
    1280, 1920,
  ]);
});

test.each(["Falaises d'Amont", "Вид на вершину", "Joshua Tree", "Lake Tahoe"])(
  "%s… is a photo that every client takes",
  (start) => {
    const photo = toPhoto(file(start), day);
    expect(photoSchema.parse(photo)).toEqual(photo);
  },
);

describe("the credit", () => {
  test("is what the photographer asks for, with a link to their page", () => {
    expect(toPhoto(file("Bussaglia"), day)!.author).toEqual({
      name: "Photo: Myrabella / Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/User:Myrabella",
    });
  });

  test("has no link when the photographer is somewhere else", () => {
    expect(toPhoto(file("Birks of Aberfeldy"), day)!.author).toEqual({
      name: "Eric Kilby from Somerville, MA, USA",
    });
  });

  test.each([
    { problem: "is missing", changes: { artist: "", attribution: "" } },
    { problem: "is too long", changes: { attribution: "a".repeat(101) } },
    {
      problem: "names nobody",
      changes: { artist: "Unknown author", attribution: "" },
    },
  ])("that $problem costs the photo its place", ({ changes }) => {
    expect(toPhoto({ ...landscape, ...changes }, day)).toBeNull();
  });
});

test.each([
  "Lech dl Mandl", // Asks for a whole page of text.
  "SL Ussangoda", // Under the Free Art License only.
  "Bruderwald Nebel", // Higher than wide.
  "Dýrafjörður", // A panorama of 14190 to 3176 pixels.
  "16-11-16-Glasgow", // An airliner.
  "Frederic Edwin Church", // A painting.
  "Montage of 9",
  "Acapulco fishermen", // People who can be recognized.
  "Tarasp", // Black and white.
  "Navagio", // Edited three days before.
])("%s… is not for the feed", (start) => {
  expect(toPhoto(file(start), day)).toBeNull();
});

test.each<{ problem: string; changes: Partial<CommonsFile> }>([
  { problem: "too small", changes: { width: 1600, height: 900 } },
  { problem: "a portrait", changes: { width: 3000, height: 4000 } },
  { problem: "not a photo", changes: { mime: "image/png" } },
  { problem: "praised by nobody", changes: { assessments: ["potd"] } },
  { problem: "not free", changes: { license: "cc-by-nc-2.0" } },
  { problem: "without a licence", changes: { license: "" } },
  { problem: "uploaded 10 days ago", changes: { uploadedAt: daysBefore(10) } },
  { problem: "edited 10 days ago", changes: { editedAt: daysBefore(10) } },
  {
    problem: "up for deletion",
    changes: {
      categories: [...landscape.categories, "Deletion requests August 2026"],
    },
  },
])("a file that is $problem is left out", ({ changes }) => {
  expect(toPhoto({ ...landscape, ...changes }, day)).toBeNull();
});

test("two weeks after the last change a file is settled", () => {
  const changes = { uploadedAt: daysBefore(14), editedAt: daysBefore(14) };
  expect(toPhoto({ ...landscape, ...changes }, day)).not.toBeNull();
});

describe("the choice for a day", () => {
  const photo = toPhoto(landscape, day)!;
  const pool = Array.from({ length: 60 }, (_, index) => ({
    ...photo,
    source: `${photo.source}?${index}`,
  }));

  test("is the same whenever and in whatever order it is made", () => {
    const choice = chooseForDay(pool, "2026-12-17", 20);

    expect(choice).toHaveLength(20);
    expect(new Set(choice).size).toBe(20);
    expect(chooseForDay(pool.toReversed(), "2026-12-17", 20)).toEqual(choice);
  });

  test("is another one on the next day", () => {
    expect(chooseForDay(pool, "2026-12-18", 20)).not.toEqual(
      chooseForDay(pool, "2026-12-17", 20),
    );
  });
});

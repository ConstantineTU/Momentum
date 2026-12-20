import { expect, test } from "vitest";
import type { Feed } from "../feed/feed-schema.ts";
import type { Photo } from "../photos/photo.ts";
import { timesOfDay } from "../time/time-of-day.ts";
import { photoPool, type PoolChoice } from "./pool.ts";

const photo = (name: string): Photo => ({
  author: { name },
  license: {
    name: "CC0 1.0",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  source: `https://commons.wikimedia.org/wiki/File:${name}.jpg`,
  width: 6000,
  height: 4000,
  images: [{ width: 1920, url: `https://thumb.wikimedia.org/${name}.jpg` }],
});
const feed: Feed = {
  version: 1,
  date: "2026-12-20",
  photos: Object.fromEntries(
    timesOfDay.map((time) => [time, [photo(`${time} 1`), photo(`${time} 2`)]]),
  ) as Feed["photos"],
};
const nothingChosen: PoolChoice = {
  source: "feed",
  tags: "",
  ownPhotos: [],
  foundPhotos: [],
  feed,
};
const authors = (photos: ReturnType<typeof photoPool>["photos"]) =>
  photos.map((chosen) =>
    chosen.from === "web" ? chosen.credit.author.name : chosen.fileId,
  );

test("the feed gives its photos of the time of day", () => {
  const pool = photoPool(nothingChosen, "afternoon");

  expect(pool).toMatchObject({
    signature: "feed",
    set: "chosen",
    time: "afternoon",
  });
  expect(authors(pool.photos)).toEqual(["afternoon 1", "afternoon 2"]);
});

test("own photos belong to every time of day", () => {
  const pool = photoPool(
    { ...nothingChosen, source: "own-photos", ownPhotos: ["a1", "b2"] },
    "night",
  );

  expect(pool).toMatchObject({
    signature: "own-photos",
    set: "chosen",
    time: "any",
    photos: [
      { from: "own", fileId: "a1" },
      { from: "own", fileId: "b2" },
    ],
  });
});

test("the photos found for the tags are named with Openverse", () => {
  const pool = photoPool(
    {
      ...nothingChosen,
      source: "openverse",
      tags: "mountains, lake",
      foundPhotos: [photo("lake")],
    },
    "morning",
  );

  expect(pool).toMatchObject({
    signature: "openverse mountains, lake",
    set: "chosen",
    time: "any",
    photos: [{ from: "web", isFound: true }],
  });
});

test("without own photos the feed of the time of day stands in", () => {
  const pool = photoPool({ ...nothingChosen, source: "own-photos" }, "evening");

  expect(pool).toMatchObject({
    signature: "own-photos",
    set: "spare",
    time: "evening",
  });
  expect(authors(pool.photos)).toEqual(["evening 1", "evening 2"]);
});

test("without a feed the pictures of the package stand in", () => {
  const pool = photoPool(
    { ...nothingChosen, source: "openverse", tags: "lake", feed: null },
    "morning",
  );

  expect(pool).toEqual({
    signature: "openverse lake",
    set: "package",
    time: "morning",
    photos: [],
  });
});

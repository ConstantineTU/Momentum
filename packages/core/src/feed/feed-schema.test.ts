import { expect, test } from "vitest";
import { timesOfDay } from "../time/time-of-day.ts";
import { readFeed } from "./feed-schema.ts";

const photo = (name: string) => ({
  author: { name },
  license: {
    name: "CC0",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  source: "https://commons.wikimedia.org/wiki/File:A.jpg",
  width: 5472,
  height: 3648,
  images: [{ width: 1920, url: "https://thumb.wikimedia.org/a.jpg" }],
});
const feed = {
  version: 1,
  date: "2026-12-17",
  photos: Object.fromEntries(
    timesOfDay.map((time) => [time, [photo(`${time} 1`), photo(`${time} 2`)]]),
  ),
};
const withNight = (...night: readonly unknown[]) => ({
  ...feed,
  photos: { ...feed.photos, night },
});

test("a good feed is read as it is", () => {
  expect(readFeed(feed)).toEqual(feed);
});

test("a photo without a licence is left out, and the others stay", () => {
  const read = readFeed(
    withNight({ ...photo("no licence"), license: null }, photo("good"), 5),
  );

  expect(read!.photos.night).toEqual([photo("good")]);
  expect(read!.photos.morning).toHaveLength(2);
});

test("paintings and space with their institutions come back as they were sent", () => {
  const richer = withNight(
    { ...photo("painter"), kind: "painting", institution: "Rijksmuseum" },
    { ...photo("NASA"), kind: "space" },
    photo("photographer"),
  );

  // The pipeline publishes a feed only when a client reads all of it.
  expect(readFeed(richer)).toStrictEqual(richer);
  expect(JSON.parse(JSON.stringify(readFeed(richer)))).toStrictEqual(richer);
});

test("a photo of an unknown kind is left out, and the others stay", () => {
  const read = readFeed(
    withNight({ ...photo("sculptor"), kind: "sculpture" }, photo("good")),
  );

  expect(read!.photos.night).toEqual([photo("good")]);
});

test("what a later version adds does no harm", () => {
  const richer = { ...photo("good"), place: "Chile" };
  expect(readFeed({ ...withNight(richer), season: "winter" })).toEqual(
    withNight(photo("good")),
  );
});

test.each([
  { problem: "another version", stored: { ...feed, version: 2 } },
  { problem: "no version", stored: { ...feed, version: undefined } },
  { problem: "no date", stored: { ...feed, date: "yesterday" } },
  { problem: "a time of day without photos", stored: withNight() },
  {
    problem: "a time of day without a usable photo",
    stored: withNight({ ...photo("no source"), source: "" }),
  },
  { problem: "a time of day missing", stored: { ...feed, photos: {} } },
  { problem: "an error page", stored: "<!doctype html>" },
  { problem: "nothing", stored: undefined },
])("$problem makes the whole feed useless", ({ stored }) => {
  expect(readFeed(stored)).toBeNull();
});

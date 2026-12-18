import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFeed, timesOfDay } from "@momentum/core/feed";
import { beforeEach, expect, test, vi } from "vitest";
import recorded from "../fixtures/commons-files.json" with { type: "json" };
import { run } from "./build-feed.ts";

const samples = {
  night: "File:Joshua Tree Milky Way.jpg",
  morning: "File:Lake Tahoe at morning - 7-2023.jpg",
  afternoon: "File:Cerro Aucanquilcha, Chile, 2016-02-10, DD 15.JPG",
  evening: "File:Evening on Kathleen Lake.jpg",
};

/**
 * Commons with that many photos like the sample for every time of day, and the
 * given author for all of them.
 */
function commonsWith(
  amounts: Partial<Record<keyof typeof samples, number>>,
  artist?: string,
) {
  const copies = Object.entries(samples).flatMap(([time, title]) => {
    const page = recorded.query.pages.find((item) => item.title === title)!;
    const [info] = page.imageinfo;
    const metadata = { ...info!.extmetadata, Artist: { value: artist } };
    const imageinfo = artist ? [{ ...info, extmetadata: metadata }] : [info];
    const amount = amounts[time as keyof typeof samples] ?? 30;
    return Array.from({ length: amount }, (_, index) => ({
      ...page,
      imageinfo,
      pageid: page.pageid * 100 + index,
      title: `${time} ${index}.jpg`,
    }));
  });
  return async () => Response.json({ query: { pages: copies } });
}

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "momentum-feed-"));
  vi.spyOn(console, "log").mockImplementation(() => {});
});
const build = (
  args: readonly string[] = ["--date", "2026-12-17"],
  fetch = commonsWith({}),
) =>
  run(["--out", join(folder, "feed"), ...args], {
    fetch,
    wait: async () => {},
  });
const builtText = () => readFile(join(folder, "feed", "feed.json"), "utf8");

test("a feed has 20 photos for every time of day, and clients take them all", async () => {
  await build();

  const built: unknown = JSON.parse(await builtText());
  const feed = readFeed(built)!;
  expect(feed).toEqual(built);
  expect(feed).toMatchObject({ version: 1, date: "2026-12-17" });
  for (const time of timesOfDay) {
    const sources = feed.photos[time].map(({ source }) => source);
    expect(new Set(sources).size).toBe(20);
    expect(sources.every((source) => source.includes(`/${time}_`))).toBe(true);
  }
});

test("an invisible mark between two spaces of a credit does not stop it", async () => {
  await build(undefined, commonsWith({}, "Jane &#8206; Doe"));

  const { photos } = readFeed(JSON.parse(await builtText()))!;
  expect(photos.night[0]!.author.name).toBe("Jane Doe");
});

test("a file that several searches find is in the feed once", async () => {
  // Every search of this Commons finds all of its files.
  await build(undefined, commonsWith({ night: 20 }));

  const { photos } = readFeed(JSON.parse(await builtText()))!;
  expect(new Set(photos.night.map(({ source }) => source)).size).toBe(20);
});

test("the same day gives the same feed, and the next day another one", async () => {
  await build();
  const first = await builtText();

  await build();
  expect(await builtText()).toBe(first);

  await build(["--date", "2026-12-18"]);
  const photosOf = (text: string) => readFeed(JSON.parse(text))!.photos;
  expect(photosOf(await builtText())).not.toEqual(photosOf(first));
});

test("without a date the feed is for today", async () => {
  await build([]);

  expect(readFeed(JSON.parse(await builtText()))!.date).toBe(
    new Date().toISOString().slice(0, 10),
  );
});

test("19 photos for a time of day are no feed, and nothing is written", async () => {
  await expect(build(undefined, commonsWith({ evening: 19 }))).rejects.toThrow(
    "19 photos show the evening",
  );

  expect(await readdir(folder)).toEqual([]);
});

test.each([
  ["--date", "17.12.2026"],
  ["--date", "2026-13-40"],
  ["--dat", "1"],
])("%s %s is refused before anything is asked", async (...args) => {
  const fetch = vi.fn(commonsWith({}));

  await expect(build(args, fetch)).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

import { expect, test } from "vitest";
import { localRecords } from "../storage/local-records.ts";
import { createRecordStore } from "../storage/store.ts";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import {
  type HistoryEntry,
  history,
  type KeptPhoto,
  recordShown,
  shownPhotos,
} from "./history.ts";

const fromFeed: KeptPhoto = {
  from: "web",
  credit: {
    author: { name: "Diego Delso" },
    license: {
      name: "CC BY-SA 4.0",
      url: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    source: "https://commons.wikimedia.org/wiki/File:Cerro_Aucanquilcha.jpg",
    width: 8688,
    height: 5792,
    images: [{ width: 1280, url: "https://thumb.wikimedia.org/1280px-a.jpg" }],
  },
  isFound: false,
};
const ofPackage = (picture: string): KeptPhoto => ({
  from: "package",
  picture,
});

const yesterday = new Date("2026-12-19T09:00:00Z");
const today = new Date("2026-12-20T09:00:00Z");

/** What the history holds after the change. */
const applied = (
  before: ReadonlyMap<string, HistoryEntry>,
  { save, remove }: ReturnType<typeof recordShown>,
) =>
  new Map(
    [...before, [save.itemId, save.data] as const].filter(
      ([itemId]) => !remove.includes(itemId),
    ),
  );
const everyPicture = () => true;

test("every kind of photo is kept in the local data of the device", async () => {
  const { local } = createMemoryStorage();
  const store = createRecordStore({
    area: local,
    backup: local,
    records: localRecords,
  });
  await store.load();
  const shownAt = today.getTime();
  const entries: Record<string, HistoryEntry> = {
    feed: { photo: fromFeed, shownAt },
    found: { photo: { ...fromFeed, isFound: true }, shownAt },
    package: { photo: ofPackage("aurora-alaska"), shownAt },
    own: { photo: { from: "own", fileId: "8c0e5d8e" }, shownAt },
  };

  for (const [itemId, entry] of Object.entries(entries)) {
    expect(await store.saveItem(history, itemId, entry)).toBe(true);
  }

  expect(await local.list("history/")).toEqual(
    Object.fromEntries(
      Object.entries(entries).map(([itemId, entry]) => [
        `history/${itemId}`,
        { schema: 1, data: entry },
      ]),
    ),
  );
});

test("a picture that the package no longer has counts as missing", () => {
  const kept = new Map([
    ["kept", { photo: ofPackage("aurora-alaska"), shownAt: 2 }],
    ["gone", { photo: ofPackage("removed-since"), shownAt: 1 }],
  ]);

  const shown = shownPhotos(kept, (picture) => picture === "aurora-alaska");

  expect(shown.map(({ id: itemId }) => itemId)).toEqual(["kept"]);
});

test("a photo shown yesterday and again today has one record, on top", () => {
  const before = new Map([
    ["x", { photo: fromFeed, shownAt: yesterday.getTime() }],
    [
      "y",
      { photo: ofPackage("aurora-alaska"), shownAt: yesterday.getTime() + 1 },
    ],
  ]);

  const change = recordShown(before, "x", fromFeed, today);
  const after = applied(before, change);

  expect(change.remove).toEqual([]);
  expect(shownPhotos(after, everyPicture)).toEqual([
    { id: "x", photo: fromFeed, shownAt: today.getTime() },
    {
      id: "y",
      photo: ofPackage("aurora-alaska"),
      shownAt: yesterday.getTime() + 1,
    },
  ]);
});

test("the 101st different photo takes the place of the oldest record", () => {
  const before = new Map(
    Array.from({ length: 100 }, (_, index) => [
      `photo-${index}`,
      { photo: ofPackage(`picture-${index}`), shownAt: 1000 + index },
    ]),
  );

  const change = recordShown(before, "newest", fromFeed, today);
  const after = applied(before, change);

  expect(change.save).toEqual({
    itemId: "newest",
    data: { photo: fromFeed, shownAt: today.getTime() },
  });
  expect(change.remove).toEqual(["photo-0"]);
  expect([...after.keys()].sort()).toEqual(
    ["newest", ...[...before.keys()].slice(1)].sort(),
  );
});

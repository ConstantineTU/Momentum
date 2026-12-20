import { describe, expect, test } from "vitest";
import type { Photo } from "../photos/photo.ts";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import { timeOfDay } from "../time/time-of-day.ts";
import type { Pool } from "./pool.ts";
import { poolPhotoKey } from "./pool.ts";
import {
  findPrepared,
  type PreparedPhoto,
  readPrepared,
  removePrepared,
  slotsToFill,
} from "./prepared.ts";

const credit = (name: string, host = "thumb.wikimedia.org"): Photo => ({
  author: { name },
  license: {
    name: "CC0 1.0",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  source: `https://commons.wikimedia.org/wiki/File:${name}.jpg`,
  width: 6000,
  height: 4000,
  images: [{ width: 1920, url: `https://${host}/${name}.jpg` }],
});
const prepared = (
  name: string,
  fields: Partial<PreparedPhoto> = {},
): PreparedPhoto =>
  ({
    photo: { from: "web", credit: credit(name), isFound: false },
    copy: `https://thumb.wikimedia.org/${name}.jpg`,
    isCached: true,
    time: "afternoon",
    signature: "feed",
    isSpare: false,
    ...fields,
  }) as PreparedPhoto;
const ofFeed: Pick<Pool, "signature" | "set"> = {
  signature: "feed",
  set: "chosen",
};
const timeAt = (hours: number, minutes: number) =>
  timeOfDay(new Date(2026, 11, 20, hours, minutes));

/** Storage whose slots hold the entries, in their order. */
async function slotsWith(...entries: unknown[]) {
  const { local } = createMemoryStorage();
  await local.write(
    Object.fromEntries(
      entries.map((entry, index) => [`cache/prepared/${index}`, entry]),
    ),
  );
  return local;
}
const picturesOf = (addresses: readonly string[]) => ({
  get: async (address: string) =>
    addresses.includes(address) ? new Blob() : null,
});
const noFiles = { read: async () => null };
const nameOf = (found: Awaited<ReturnType<typeof findPrepared>>) =>
  found?.entry.photo.from === "web"
    ? found.entry.photo.credit.author.name
    : found?.entry.photo.fileId;

describe("a prepared photo", () => {
  const dayAndEvening = () =>
    slotsWith(prepared("day"), prepared("evening", { time: "evening" }));
  const take = async (time: ReturnType<typeof timeAt>) => {
    const cache = await dayAndEvening();
    const pictures = picturesOf([
      "https://thumb.wikimedia.org/day.jpg",
      "https://thumb.wikimedia.org/evening.jpg",
    ]);
    return findPrepared(
      { cache, photos: pictures, files: noFiles },
      ofFeed,
      time,
    );
  };

  test("is shown in its time of day", async () => {
    expect(nameOf(await take(timeAt(17, 55)))).toBe("day");
  });

  test("of the afternoon is out of date at 18:05, and that of the evening is not", async () => {
    expect(nameOf(await take(timeAt(18, 5)))).toBe("evening");
  });

  test("for other tags counts as none", async () => {
    const old = { signature: "openverse mountains", time: "any" } as const;
    const cache = await slotsWith(
      prepared("one", old),
      prepared("two", old),
      prepared("three", old),
    );
    const lakes = {
      signature: "openverse lakes",
      set: "chosen",
      time: "any",
    } as const;

    expect(
      await findPrepared(
        { cache, photos: picturesOf([]), files: noFiles },
        lakes,
        "morning",
      ),
    ).toBeNull();
    expect(
      slotsToFill(await readPrepared(cache), lakes, "morning").map(
        ({ key }) => key,
      ),
    ).toEqual(["cache/prepared/0", "cache/prepared/1"]);
  });

  test("of the feed that stood in counts as none once own photos have come", async () => {
    const spare = { signature: "own-photos", isSpare: true } as const;
    const cache = await slotsWith(prepared("spare", spare));
    const take = (set: Pool["set"]) =>
      findPrepared(
        {
          cache,
          photos: picturesOf(["https://thumb.wikimedia.org/spare.jpg"]),
          files: noFiles,
        },
        { signature: "own-photos", set },
        "afternoon",
      );

    expect(nameOf(await take("spare"))).toBe("spare");
    expect(await take("chosen")).toBeNull();
  });
});

describe("taking a prepared photo", () => {
  test.each([
    { gone: "bytes of a copy", entry: prepared("gone") },
    {
      gone: "file of an own photo",
      entry: prepared("gone", {
        photo: { from: "own", fileId: "deleted" },
        time: "any",
      }),
    },
  ])(
    "throws out a photo whose $gone have gone, and takes the next one",
    async ({ entry }) => {
      const cache = await slotsWith(entry, prepared("kept"));
      const pictures = picturesOf(["https://thumb.wikimedia.org/kept.jpg"]);

      const found = await findPrepared(
        { cache, photos: pictures, files: noFiles },
        ofFeed,
        "afternoon",
      );

      expect(nameOf(found)).toBe("kept");
      expect(found?.picture).toBeInstanceOf(Blob);
      expect(await cache.read(["cache/prepared/0"])).toEqual({});
    },
  );

  test("keeps a picture of another site, which never has bytes", async () => {
    const elsewhere = prepared("elsewhere", {
      photo: {
        from: "web",
        credit: credit("elsewhere", "live.staticflickr.com"),
        isFound: true,
      },
      copy: "https://live.staticflickr.com/elsewhere.jpg",
      isCached: false,
    });
    const cache = await slotsWith(elsewhere);

    const found = await findPrepared(
      { cache, photos: picturesOf([]), files: noFiles },
      ofFeed,
      "afternoon",
    );

    expect(found).toEqual({ entry: elsewhere, picture: null });
    expect(await cache.read(["cache/prepared/0"])).toEqual({
      "cache/prepared/0": elsewhere,
    });
  });

  test("leaves a slot that another tab has filled anew", async () => {
    const cache = await slotsWith(prepared("taken"), prepared("other"));
    await cache.write({ "cache/prepared/0": prepared("new") });

    await removePrepared(cache, poolPhotoKey(prepared("taken").photo));
    await removePrepared(cache, poolPhotoKey(prepared("other").photo));

    expect([...(await readPrepared(cache)).keys()]).toEqual([
      "cache/prepared/0",
    ]);
  });
});

describe("the slots to fill", () => {
  const keysAndTimes = (targets: ReturnType<typeof slotsToFill>) =>
    targets.map(({ key, time }) => `${key.at(-1)} ${time}`);
  const ofTime = { ...ofFeed, time: "afternoon" } as const;

  test("are two for the time of day and one for the next", async () => {
    const cache = await slotsWith();

    expect(
      keysAndTimes(slotsToFill(await readPrepared(cache), ofTime, "afternoon")),
    ).toEqual(["0 afternoon", "1 afternoon", "2 evening"]);
  });

  test("are two for a set of every time of day", async () => {
    const cache = await slotsWith();
    const own = {
      signature: "own-photos",
      set: "chosen",
      time: "any",
    } as const;

    expect(
      keysAndTimes(slotsToFill(await readPrepared(cache), own, "afternoon")),
    ).toEqual(["0 any", "1 any"]);
  });

  test("take the place of what is past or broken", async () => {
    const cache = await slotsWith(
      prepared("morning", { time: "morning" }),
      prepared("afternoon"),
      { photo: "broken" },
    );

    expect(
      keysAndTimes(slotsToFill(await readPrepared(cache), ofTime, "afternoon")),
    ).toEqual(["0 afternoon", "2 evening"]);
  });
});

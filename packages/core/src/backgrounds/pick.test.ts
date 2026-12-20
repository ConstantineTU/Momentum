import { afterEach, expect, test, vi } from "vitest";
import { pickNewPhoto } from "./pick.ts";
import { type PoolPhoto, poolPhotoKey } from "./pool.ts";

const web = (name: string): PoolPhoto => ({
  from: "web",
  credit: {
    author: { name },
    license: {
      name: "CC0 1.0",
      url: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
    source: `https://commons.wikimedia.org/wiki/File:${name}.jpg`,
    width: 6000,
    height: 4000,
    images: [{ width: 1920, url: `https://thumb.wikimedia.org/${name}.jpg` }],
  },
  isFound: false,
});
const keyOf = (name: string) => poolPhotoKey(web(name));
const nameOf = (photo: PoolPhoto | undefined) =>
  photo?.from === "web" ? photo.credit.author.name : photo?.fileId;
/** What the picker takes for each of the random numbers. */
const picks = (...args: Parameters<typeof pickNewPhoto>) =>
  new Set(
    [0, 0.3, 0.6, 0.999].map((value) => {
      vi.spyOn(Math, "random").mockReturnValue(value);
      return nameOf(pickNewPhoto(...args));
    }),
  );

afterEach(() => {
  vi.restoreAllMocks();
});

test("a new photo is not on the screen, not prepared and not shown lately", () => {
  const pool = ["A", "B", "C", "D", "E", "F"].map(web);

  expect(
    picks(pool, {
      shown: keyOf("A"),
      prepared: [keyOf("B")],
      // Half of the set at most: E counts as shown long ago.
      history: ["A", "C", "D", "E", "F"].map(keyOf),
    }),
  ).toEqual(new Set(["E", "F"]));
});

test("of two photos, the one shown lately comes next", () => {
  const pool = ["A", "B"].map(web);

  expect(
    picks(pool, { shown: keyOf("A"), prepared: [], history: [keyOf("B")] }),
  ).toEqual(new Set(["B"]));
});

test("the photo on the screen never comes next", () => {
  expect(
    picks([web("A")], { shown: keyOf("A"), prepared: [], history: [] }),
  ).toEqual(new Set([undefined]));
});

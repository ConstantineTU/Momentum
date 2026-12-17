import type { FileStore } from "@momentum/core";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fakePhotos, photoFile } from "../../testing/fake-photos.ts";
import { createTestFiles } from "../../testing/test-files.ts";
import { addOwnPhoto } from "./own-photos.ts";

let store: FileStore;

beforeEach(() => {
  fakePhotos();
  store = createTestFiles();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** What the store has in the end: the content of every photo by its name. */
const stored = async () =>
  Object.fromEntries(
    await Promise.all(
      (await store.list()).map(async (photo) => [
        photo.name,
        await (await store.read(photo.id))!.text(),
      ]),
    ),
  );

test.each([
  { size: "10000x5000", kept: "2560x1280" },
  { size: "2000x3000", kept: "1707x2560" },
  { size: "2561x100", kept: "2560x100" },
])("a photo of $size is kept as $kept", async ({ size, kept }) => {
  expect(await addOwnPhoto(store, photoFile("lake.png", size))).toBeNull();

  expect(await stored()).toEqual({ "lake.png": kept });
  const [photo] = await store.list();
  expect((await store.read(photo!.id))!.type).toBe("image/jpeg");
  expect(photo!.size).toBe(kept.length);
});

test("a photo that is small enough is kept as it is", async () => {
  const source = photoFile("lake.webp", "2560x1440", "image/webp");
  await addOwnPhoto(store, source);

  const [photo] = await store.list();
  expect(await store.read(photo!.id)).toBe(source);
  expect(photo).toMatchObject({
    name: "lake.webp",
    size: source.size,
    preview: "data:,160x90",
  });
});

test("five photos at once are five photos", async () => {
  const names = ["1.jpg", "2.jpg", "3.jpg", "4.jpg", "4.jpg"];
  await Promise.all(names.map((name) => addOwnPhoto(store, photoFile(name))));

  const photos = await store.list();
  expect(photos.map(({ name }) => name)).toEqual(names);
  expect(new Set(photos.map((photo) => photo.id)).size).toBe(5);
});

describe("nothing is stored of", () => {
  const sized = (file: File, size: number) =>
    Object.defineProperty(file, "size", { value: size });

  test.each([
    {
      file: "a photo from an iPhone",
      source: photoFile("IMG_1.heic", "ftypheic", "image/heic"),
      problem: "notAPhoto",
    },
    {
      file: "a drawing",
      source: photoFile("logo.svg", "1600x1200", "image/svg+xml"),
      problem: "notAPhoto",
    },
    {
      file: "a file over 50 MB",
      source: sized(photoFile("huge.png"), 50 * 1024 ** 2 + 1),
      problem: "tooBig",
    },
  ])("$file", async ({ source, problem }) => {
    expect(await addOwnPhoto(store, source)).toBe(problem);
    expect(await store.list()).toEqual([]);
  });

  test("a photo that the browser has no room for", async () => {
    fakePhotos({ quota: 1000, usage: 992 });
    expect(await addOwnPhoto(store, photoFile("lake.jpg"))).toBe("noRoom");
    expect(await store.list()).toEqual([]);

    fakePhotos({ quota: 1000, usage: 991 });
    expect(await addOwnPhoto(store, photoFile("lake.jpg"))).toBeNull();
  });

  test("a photo that goes over 1 GB in all", async () => {
    await store.add(
      {
        id: "much",
        name: "much.jpg",
        size: 1024 ** 3 - 9,
        createdAt: 0,
        preview: "",
      },
      new Blob(),
    );

    expect(await addOwnPhoto(store, photoFile("lake.jpg"))).toBeNull();
    expect(await addOwnPhoto(store, photoFile("sea.jpg"))).toBe("noRoom");
    expect(await store.list()).toHaveLength(2);
  });
});

test.each([
  { error: new DOMException("Full", "QuotaExceededError"), problem: "noRoom" },
  { error: new Error("Outdated"), problem: "notSaved" },
])("the store fails: $problem", async ({ error, problem }) => {
  vi.spyOn(store, "add").mockRejectedValue(error);
  expect(await addOwnPhoto(store, photoFile("lake.jpg"))).toBe(problem);
});

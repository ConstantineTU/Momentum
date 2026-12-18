import type { FileStore } from "@momentum/core";
import { beforeEach, expect, test, vi } from "vitest";
import { fakeSpace } from "../../../testing/fake-photos.ts";
import { createTestFiles } from "../../../testing/test-files.ts";
import { addOwnTracks } from "./import-tracks.ts";

// happy-dom plays nothing. Here a file plays if it has music in it.
vi.mock("./plays-here.ts", () => ({
  playsHere: async (file: Blob) => (await file.text()) === "music",
}));

let store: FileStore;

beforeEach(() => {
  fakeSpace();
  store = createTestFiles();
});

const track = (name: string, content = "music", type = "audio/mpeg") =>
  new File([content], name, { type });
const sized = (file: File, size: number) =>
  Object.defineProperty(file, "size", { value: size });
const names = async () => (await store.list()).map(({ name }) => name);

test("three tracks are copied into the browser", async () => {
  const added = [track("one.mp3"), track("two.mp3"), track("three.mp3")];

  expect(await addOwnTracks(store, added)).toEqual({ total: 3, refused: [] });
  const files = await store.list();
  expect(files.map(({ name, kind }) => `${kind} ${name}`)).toEqual([
    "track one.mp3",
    "track two.mp3",
    "track three.mp3",
  ]);
  expect(await (await store.read(files[0]!.id))!.text()).toBe("music");
});

test("files that do not play here stay out", async () => {
  const batch = [
    track("one.mp3"),
    track("two.flac", "lossless", "audio/flac"),
    track("three.mp3"),
    new File(["%PDF-1.7"], "notes.pdf", { type: "application/pdf" }),
    track("four.ogg"),
  ];

  expect(await addOwnTracks(store, batch)).toEqual({
    total: 5,
    refused: ["notPlayable", "notPlayable"],
  });
  expect(await names()).toEqual(["one.mp3", "three.mp3", "four.ogg"]);
});

test("a file over 50 MB stays out", async () => {
  const huge = sized(track("concert.mp3"), 50 * 1024 ** 2 + 1);

  expect(await addOwnTracks(store, [huge])).toEqual({
    total: 1,
    refused: ["tooBig"],
  });
  expect(await names()).toEqual([]);
});

test("a file that would take more than 1 GB with photos and music stays out", async () => {
  await store.add(
    { id: "much", name: "much.jpg", size: 1024 ** 3 - 9, createdAt: 0 },
    new Blob(),
  );

  expect(await addOwnTracks(store, [track("one.mp3")])).toEqual({
    total: 1,
    refused: [],
  });
  expect(await addOwnTracks(store, [track("two.mp3")])).toEqual({
    total: 1,
    refused: ["noRoom"],
  });
});

test.each([
  { error: new DOMException("Full", "QuotaExceededError"), problem: "noRoom" },
  { error: new Error("Outdated"), problem: "notSaved" },
])("the store fails: $problem", async ({ error, problem }) => {
  vi.spyOn(store, "add").mockRejectedValue(error);

  expect(await addOwnTracks(store, [track("one.mp3")])).toEqual({
    total: 1,
    refused: [problem],
  });
});

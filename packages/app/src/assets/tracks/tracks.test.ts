import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import tracks from "./tracks.json" with { type: "json" };

const folder = import.meta.dirname;
const files = readdirSync(folder).filter((name) => name.endsWith(".mp3"));
const fileOf = ({ file }: { readonly file: string }) => `${file}.mp3`;

/** The bit rate in kbps of the first frame, after the tag that may lead. */
function readBitRate(file: string): number {
  const bytes = readFileSync(join(folder, file));
  const tagged = bytes.toString("latin1", 0, 3) === "ID3";
  // The size of a tag has seven bits in each of its four bytes.
  const tagSize = tagged
    ? 10 + bytes.subarray(6, 10).reduce((size, byte) => size * 128 + byte, 0)
    : 0;
  const header = bytes.readUInt32BE(tagSize);
  // MPEG-1 Layer III: eleven bits of sync, version 1, layer 3.
  expect(header >>> 17).toBe(0b11111111111_11_01);
  const rates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224];
  return rates[(header >>> 12) & 0b1111]!;
}

test("the package has three to five tracks", () => {
  expect(tracks.length).toBeGreaterThanOrEqual(3);
  expect(tracks.length).toBeLessThanOrEqual(5);
});

test.each(tracks)("$file is free, credited and 128 kbps", (track) => {
  expect(track.title).not.toBe("");
  expect(track.author.name).not.toBe("");
  expect(["CC0 1.0", "CC BY 4.0"]).toContain(track.license.name);
  expect(track.license.url).toMatch(/^https:\/\/creativecommons\.org\//);
  expect(track.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\//);
  expect(readBitRate(fileOf(track))).toBe(128);
});

test("every file has its credit, and every credit its file", () => {
  expect(tracks.map(fileOf).sort()).toEqual(files.sort());
});

test("the tracks do not make the package heavy", () => {
  const size = files.reduce(
    (sum, file) => sum + statSync(join(folder, file)).size,
    0,
  );
  expect(size).toBeLessThanOrEqual(15_000_000);
});

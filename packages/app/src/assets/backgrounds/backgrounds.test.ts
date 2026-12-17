import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { photoSchema, timesOfDay } from "@momentum/core/feed";
import { expect, test } from "vitest";
import backgrounds from "./backgrounds.json" with { type: "json" };

const folder = import.meta.dirname;
const photos = timesOfDay.flatMap((time) => backgrounds[time]);
const files = readdirSync(folder).filter((name) => name.endsWith(".webp"));
const fileOf = ({ picture }: { readonly picture: string }) => `${picture}.webp`;

/** The size in the header of a lossy WebP file. */
function readSize(file: string) {
  const bytes = readFileSync(join(folder, file));
  expect(bytes.toString("latin1", 8, 16)).toBe("WEBPVP8 ");
  return { width: bytes.readUInt16LE(26), height: bytes.readUInt16LE(28) };
}

test("every time of day has four photos", () => {
  expect(timesOfDay.map((time) => backgrounds[time].length)).toEqual([
    4, 4, 4, 4,
  ]);
});

test.each(photos)("$picture has a full credit and is free", (photo) => {
  const { picture, ...credit } = photo;
  // Where the picture is, only the build knows.
  const images = [{ width: 1920, url: "https://thumb.wikimedia.org/a.jpg" }];

  expect(photoSchema.parse({ ...credit, images })).toEqual({
    ...credit,
    images,
  });
  expect(["CC0 1.0", "Public domain"]).toContain(credit.license.name);
  const { width, height } = credit;
  expect(readSize(fileOf({ picture }))).toEqual({ width, height });
  expect(width).toBe(1920);
});

test("every file has its credit, and every credit its file", () => {
  expect(photos.map(fileOf).sort()).toEqual(files.sort());
});

test("the set does not make the package heavy", () => {
  const size = files.reduce(
    (sum, file) => sum + statSync(join(folder, file)).size,
    0,
  );
  expect(size).toBeLessThanOrEqual(4_000_000);
});

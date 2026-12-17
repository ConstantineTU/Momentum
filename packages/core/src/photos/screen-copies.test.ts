import { expect, test } from "vitest";
import { fillsScreen, wikimediaCopies } from "./screen-copies.ts";

test.each([
  { width: 6000, height: 4000, fills: true },
  { width: 1921, height: 1080, fills: true },
  { width: 1920, height: 1080, fills: false },
  // The narrowest and the widest, and one step further each.
  { width: 2600, height: 2000, fills: true },
  { width: 2599, height: 2000, fills: false },
  { width: 4800, height: 2000, fills: true },
  { width: 4801, height: 2000, fills: false },
])("$width x $height fills a screen: $fills", ({ fills, ...size }) => {
  expect(fillsScreen(size)).toBe(fills);
});

test.each([
  { original: 3841, widths: [1280, 1920, 3840] },
  // Wikimedia makes no copy as wide as the photo itself.
  { original: 3840, widths: [1280, 1920] },
])("a photo of $original px has the copies $widths", (example) => {
  const copies = wikimediaCopies(example.original, (width) => `${width} px`);
  expect(copies).toEqual(
    example.widths.map((width) => ({ width, url: `${width} px` })),
  );
});

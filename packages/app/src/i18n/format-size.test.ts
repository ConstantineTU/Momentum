import { expect, test } from "vitest";
import { formatSize } from "./format-size.ts";

test.each([
  { bytes: 1_258_291, locale: "en", text: "1.2 MB" },
  { bytes: 52_428_800, locale: "ru", text: "50 МБ" },
  { bytes: 300, locale: "en", text: "0.1 MB" },
  { bytes: 0, locale: "en", text: "0 MB" },
] as const)("$bytes bytes are $text", ({ bytes, locale, text }) => {
  expect(formatSize(bytes, locale).replace(/\s/g, " ")).toBe(text);
});

import { expect, test } from "vitest";
import { formatDate, formatTime } from "./format.ts";

test.each(["en", "ru"])("time in %s has 24 hours and no seconds", (locale) => {
  expect(formatTime(new Date(2026, 11, 14, 13, 5, 9), locale)).toBe("13:05");
  expect(formatTime(new Date(2026, 11, 14, 0, 5), locale)).toBe("00:05");
});

test.each([
  ["en", "Monday, December 14"],
  ["ru", "Понедельник, 14 декабря"],
])("a date in %s has one capital letter at its start", (locale, expected) => {
  expect(formatDate(new Date(2026, 11, 14), locale)).toBe(expected);
});

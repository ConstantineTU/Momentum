import { expect, test } from "vitest";
import { formatAge, formatDate, formatTime } from "./format.ts";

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

test.each([
  { minutes: 35, english: "35 minutes ago", russian: "35 минут назад" },
  { minutes: 61, english: "1 hour ago", russian: "1 час назад" },
  { minutes: 119, english: "1 hour ago", russian: "1 час назад" },
  { minutes: 60 * 25, english: "1 day ago", russian: "1 день назад" },
  { minutes: 60 * 49, english: "2 days ago", russian: "2 дня назад" },
])("$minutes minutes are $english", ({ minutes, english, russian }) => {
  expect(formatAge(minutes, "en")).toBe(english);
  expect(formatAge(minutes, "ru")).toBe(russian);
});

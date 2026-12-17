import { expect, test } from "vitest";
import { timeOfDay } from "./time-of-day.ts";

test.each([
  [0, "night"],
  [5, "night"],
  [6, "morning"],
  [11, "morning"],
  [12, "afternoon"],
  [17, "afternoon"],
  [18, "evening"],
  [23, "evening"],
])("hour %i is %s", (hour, expected) => {
  expect(timeOfDay(new Date(2026, 11, 14, hour, 59))).toBe(expected);
});

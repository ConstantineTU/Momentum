import { expect, test } from "vitest";
import { formatPlayTime } from "./player.ts";

test.each([
  { seconds: 0, text: "0:00" },
  { seconds: 59.9, text: "0:59" },
  { seconds: 185, text: "3:05" },
  { seconds: 3729, text: "1:02:09" },
  { seconds: -3, text: "0:00" },
])("$seconds seconds are $text", ({ seconds, text }) => {
  expect(formatPlayTime(seconds)).toBe(text);
});

import { expect, test } from "vitest";
import { byAge } from "./by-age.ts";

test("the oldest item comes first, with its ID", () => {
  const items = new Map([
    ["new", { text: "Read", createdAt: 3 }],
    ["old", { text: "Buy milk", createdAt: 1 }],
    ["middle", { text: "Call home", createdAt: 2 }],
  ]);

  expect(byAge(items)).toEqual([
    { id: "old", text: "Buy milk", createdAt: 1 },
    { id: "middle", text: "Call home", createdAt: 2 },
    { id: "new", text: "Read", createdAt: 3 },
  ]);
});

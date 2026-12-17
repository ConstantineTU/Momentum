import { goOnToTheFeed } from "../support/background.ts";
import { test } from "../support/demo-test.ts";

test("the next visit has a photo of the feed", async ({ page }) => {
  await goOnToTheFeed(page);
});

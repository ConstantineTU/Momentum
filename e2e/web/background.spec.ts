import { goOnToTheFeed } from "../support/background.ts";
import { test } from "../support/demo-test.ts";
import { keepOwnPhotos } from "../support/photos.ts";

test("the next visit has a photo of the feed", async ({ page }) => {
  await goOnToTheFeed(page);
});

test("own photos stay in the browser", async ({ page }) => {
  await keepOwnPhotos(page);
});

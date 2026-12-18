import { goOnToTheFeed } from "../support/background.ts";
import { test } from "../support/demo-test.ts";
import {
  findPhotosByTags,
  keepOwnPhotos,
  meetTheLimitOfOpenverse,
} from "../support/photos.ts";

test("the next visit has a photo of the feed", async ({ page }) => {
  await goOnToTheFeed(page);
});

test("own photos stay in the browser", async ({ page }) => {
  await keepOwnPhotos(page);
});

test("photos for the tags come from Openverse", async ({ page }) => {
  await findPhotosByTags(page);
});

test("a refusal of Openverse tells when the next search can be made", async ({
  page,
}) => {
  await meetTheLimitOfOpenverse(page);
});

import {
  expectPhotoDrift,
  goBackToTheFirstTab,
  goOnToTheFeed,
  openPreparedPhotoOffline,
} from "../support/background.ts";
import { test } from "../support/demo-test.ts";
import {
  findPhotosByTags,
  keepOwnPhotos,
  meetTheLimitOfOpenverse,
} from "../support/photos.ts";

test("the photo stands still until the motion is turned on, and with less motion", async ({
  page,
}) => {
  await expectPhotoDrift(page);
});

test("the next visit has a photo of the feed", async ({ page }) => {
  await goOnToTheFeed(page);
});

test("the next visit without a network opens with a prepared photo", async ({
  context,
  page,
}) => {
  await openPreparedPhotoOffline(page, async () => {
    const nextTab = await context.newPage();
    await nextTab.goto("./");
    return nextTab;
  });
});

test("back in another tab brings the photo of the first one", async ({
  context,
  page,
}) => {
  // Two pages at once are slow to draw without a graphics card.
  test.slow();
  await goBackToTheFirstTab(page, async () => {
    const secondTab = await context.newPage();
    await secondTab.goto("./");
    return secondTab;
  });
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

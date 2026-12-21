import { expect, type Page } from "@playwright/test";
import feed from "../fixtures/feed/feed.json" with { type: "json" };
import {
  credit,
  expectPhotoDrift,
  expectPhotoOfThePackage,
  goBackToTheFirstTab,
  goOnToTheFeed,
  openPreparedPhotoOffline,
  shownPicture,
  surfacesOver,
} from "../support/background.ts";
import { extensionUrl, test } from "../support/extension-test.ts";
import { findPhotosByTags, keepOwnPhotos } from "../support/photos.ts";

test("the photo stands still until the motion is turned on, and with less motion", async ({
  page,
}) => {
  await expectPhotoDrift(page);
});

test("the next tab has a photo of the feed", async ({ page }) => {
  await goOnToTheFeed(page);
});

test("the next tab without a network opens with a prepared photo", async ({
  context,
  page,
}) => {
  await openPreparedPhotoOffline(page, async () => {
    const nextTab = await context.newPage();
    await nextTab.goto(extensionUrl);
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
    await secondTab.goto(extensionUrl);
    return secondTab;
  });
});

test("a photo of the package stands in for pictures that do not come", async ({
  context,
  page,
}) => {
  // The photos prepared in the afternoon are not for the morning.
  await context.clock.setFixedTime(new Date(2026, 11, 17, 13, 0));
  await goOnToTheFeed(page);
  const asked: string[] = [];
  await context.route("https://thumb.wikimedia.org/**", (route) => {
    asked.push(route.request().url());
    return route.abort();
  });

  // Three photos of the package for the morning have the same credit.
  await context.clock.setFixedTime(new Date(2026, 11, 17, 8, 0));

  // In a tab of its own, because the browser reports the failures as errors.
  const nextTab = await context.newPage();
  await nextTab.goto(extensionUrl);

  // Nothing prepared is for the morning, so the tab opens with a photo of the
  // package.
  await expectPhotoOfThePackage(nextTab);
  const before = await shownPicture(nextTab);
  asked.length = 0;
  await nextTab.getByRole("button", { name: "Next photo" }).click();
  await expect.poll(() => shownPicture(nextTab)).not.toBe(before);
  await expectPhotoOfThePackage(nextTab);
  // Two photos had their chance. The tab may also be preparing the next.
  expect(new Set(asked).size).toBeGreaterThanOrEqual(2);
});

test("own photos stay in the browser", async ({ page }) => {
  await keepOwnPhotos(page);
});

test("photos for the tags come from Openverse", async ({ page }) => {
  await findPhotosByTags(page);
});

const widestName = "W".repeat(40);
const longestCredit =
  "Wilhelmina Alexandrovna of the North Sea and the friends who carried her tripod to the mountain tops";

/** The next page has the longest texts that it accepts. */
async function storeLongTexts(page: Page) {
  const photos = Object.fromEntries(
    Object.entries(feed.photos).map(([time, [photo]]) => [
      time,
      [{ ...photo, author: { name: longestCredit } }],
    ]),
  );
  const store = (area: "local" | "sync", entries: object) =>
    page.evaluate(`chrome.storage.${area}.set(${JSON.stringify(entries)})`);
  // The page stores the feed as well, once and soon after it opens, and then
  // prepares photos of it, which the next page would show first.
  const slots = JSON.stringify(
    [0, 1, 2].map((slot) => `cache/prepared/${slot}`),
  );
  await expect
    .poll(() =>
      page.evaluate(`chrome.storage.local.get(${slots}).then(Object.keys)`),
    )
    .toHaveLength(3);
  await page.evaluate(`chrome.storage.local.remove(${slots})`);
  await store("sync", { "settings/name": { schema: 1, data: widestName } });
  await store("local", {
    "cache/feed": {
      address: "https://constantinetu.github.io/Momentum/feed/v1/feed.json",
      checkedAt: Date.now(),
      feed: { ...feed, photos },
    },
  });
}

/** Opens the page anew, because the styles follow a new size only later. */
async function openAt(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  // A page keeps the photo that it opens with, one of the package until a
  // photo of the long texts is prepared for it.
  await expect(async () => {
    await page.reload();
    await expect(credit(page)).toContainText(longestCredit, { timeout: 1000 });
  }).toPass();
  await expect(page.getByText("3°C")).toBeVisible();
}

test("the widest texts fit, and nothing is under the arrows and the credit", async ({
  page,
}) => {
  await storeLongTexts(page);
  const places = {
    credit: credit(page),
    previous: page.getByRole("button", { name: "Previous photo" }),
    next: page.getByRole("button", { name: "Next photo" }),
  };

  for (const [width, height] of [
    [360, 740],
    [740, 360],
    [768, 1024],
    [1280, 400],
    [1024, 512],
    [1440, 810],
  ] as const) {
    await openAt(page, width, height);
    const overflow = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });
    expect.soft(overflow, `${width} x ${height}`).toBe(0);
    for (const [name, place] of Object.entries(places)) {
      expect
        .soft(await surfacesOver(place), `${name} at ${width} x ${height}`)
        .toEqual([]);
    }
  }
});

test("a cut credit is whole while the focus is in it", async ({ page }) => {
  await storeLongTexts(page);
  const hiddenWidth = () =>
    credit(page).evaluate(
      ({ scrollWidth, clientWidth }) => scrollWidth - clientWidth,
    );

  for (const width of [360, 1440]) {
    await openAt(page, width, 740);
    expect(await hiddenWidth()).toBeGreaterThan(0);

    const license = credit(page).getByRole("link").first();
    await license.focus();
    expect(await hiddenWidth()).toBe(0);
    await credit(page).scrollIntoViewIfNeeded();
    await expect(credit(page)).toBeInViewport({ ratio: 1 });
  }
});

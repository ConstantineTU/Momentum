import { expect, type Locator, type Page } from "@playwright/test";

/** Who made the photo on the page. */
export const credit = (page: Page) => page.getByText(/^Photo: /);

/** The address of the picture on top, or nothing while it cannot be drawn. */
export const shownPicture = (page: Page) =>
  page.evaluate(() => {
    const picture = [...document.images]
      .filter(({ src }) => /^blob:|\.webp$|wikimedia|\/\/pd\.w\.org/.test(src))
      .at(-1);
    return picture?.naturalWidth ? picture.src : "";
  });

const pictureTransform = (page: Page) =>
  page.evaluate(() => getComputedStyle([...document.images].at(-1)!).transform);

/** Whether the picture on top has an animation of its own. */
const pictureMoves = (page: Page) =>
  page.evaluate(() => [...document.images].at(-1)!.getAnimations().length > 0);

/**
 * The photo stands whole until the motion is turned on in the settings. Then
 * it drifts slowly, unless the system asks for less motion.
 */
export async function expectPhotoDrift(page: Page): Promise<void> {
  await expectPhotoOfThePackage(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await pictureMoves(page)).toBe(false);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Background" }).click();
  await page.getByRole("switch", { name: "Slow photo motion (demo)" }).click();

  await expect
    .poll(() => pictureTransform(page), { timeout: 2000 })
    .not.toBe("none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => pictureTransform(page)).toBe("none");
}

export async function expectPhotoOfThePackage(page: Page): Promise<void> {
  await expect.poll(() => shownPicture(page)).toMatch(/^(?!https:).+\.webp$/);
  await expect(credit(page)).toBeVisible();
}

/**
 * Nothing on the page tells that it has prepared the next photos: three, one
 * after another, each with its bytes in the cache of pictures before its slot.
 * After that the page needs no network.
 */
export const expectPreparedPhotos = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        async (name) => (await (await caches.open(name)).keys()).length,
        "momentum:v1:photos",
      ),
    )
    .toBe(3);

/**
 * Opens a tab whose first frame has a prepared photo, which it keeps. WebKit
 * without a graphics card is sometimes too slow for the wait of the first
 * frame: that tab keeps a photo of the package, and the prepared photo stays
 * for the next one.
 */
async function openPreparedPhoto(openTab: () => Promise<Page>): Promise<Page> {
  let tab: Page | undefined;
  await expect(async () => {
    await tab?.close();
    tab = await openTab();
    await expect(credit(tab)).toBeVisible();
    expect(await shownPicture(tab)).toMatch(/^blob:/);
  }).toPass();
  return tab!;
}

/**
 * The first page keeps its photo of the package and prepares photos of the
 * feed that comes to it. The next page opens with one of them, and there an
 * arrow brings another photo. Pictures of Wikimedia come as bytes.
 */
export async function goOnToTheFeed(page: Page): Promise<void> {
  await expectPhotoOfThePackage(page);
  await expectPreparedPhotos(page);

  // In a tab of its own: right after a reload, WebKit finds nothing in the
  // cache of pictures.
  const next = await openPreparedPhoto(async () => {
    const tab = await page.context().newPage();
    await tab.goto(page.url());
    return tab;
  });

  const first = await shownPicture(next);
  await next.getByRole("button", { name: "Next photo" }).click();
  await expect.poll(() => shownPicture(next)).toMatch(/^blob:/);
  await expect.poll(() => shownPicture(next)).not.toBe(first);
}

/**
 * A first tab with a network prepares photos, and the next one opens with one
 * of them, also once the network is gone.
 */
export async function openPreparedPhotoOffline(
  first: Page,
  openTab: () => Promise<Page>,
): Promise<void> {
  await expectPhotoOfThePackage(first);
  await expectPreparedPhotos(first);
  // Nothing outside answers, while the page itself still opens.
  await first.context().route(/^https:/, (route) => route.abort());

  await openPreparedPhoto(openTab);
}

/**
 * The history is shared: another tab shows a photo of its own, and back there
 * brings the photo of the first tab.
 */
export async function goBackToTheFirstTab(
  first: Page,
  openTab: () => Promise<Page>,
): Promise<void> {
  await expectPhotoOfThePackage(first);
  const firstPicture = await shownPicture(first);
  const firstCredit = await credit(first).textContent();

  const second = await openTab();
  await expect(credit(second)).toBeVisible();
  await expect.poll(() => shownPicture(second)).not.toBe("");
  expect(await shownPicture(second)).not.toBe(firstPicture);
  const back = second.getByRole("button", { name: "Previous photo" });
  await expect(back).toHaveAttribute("aria-disabled", "false");
  await back.click();

  await expect.poll(() => shownPicture(second)).toBe(firstPicture);
  await expect(credit(second)).toHaveText(firstCredit!);
}

/** What has a surface of its own and covers a part of the element. */
export const surfacesOver = (element: Locator) =>
  element.evaluate((target) => {
    const box = target.getBoundingClientRect();
    return [...document.querySelectorAll("body *")]
      .filter((other) => !other.contains(target) && !target.contains(other))
      .filter((other) => {
        const { backgroundColor } = getComputedStyle(other);
        const place = other.getBoundingClientRect();
        return (
          backgroundColor !== "rgba(0, 0, 0, 0)" &&
          place.left < box.right &&
          place.right > box.left &&
          place.top < box.bottom &&
          place.bottom > box.top
        );
      })
      .map((other) => other.ariaLabel ?? other.textContent);
  });

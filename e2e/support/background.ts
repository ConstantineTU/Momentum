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

export async function expectPhotoOfThePackage(page: Page): Promise<void> {
  await expect.poll(() => shownPicture(page)).toMatch(/^(?!https:).+\.webp$/);
  await expect(credit(page)).toBeVisible();
}

/**
 * The feed that comes to the first page is for the next one. There, an arrow
 * brings another photo.
 */
export async function goOnToTheFeed(page: Page): Promise<void> {
  await expectPhotoOfThePackage(page);

  // Nothing on the page tells that the feed is in the storage.
  await expect(async () => {
    await page.reload();
    await expect(credit(page)).toBeVisible();
    expect(await shownPicture(page)).toMatch(/^https:\/\/thumb\.wikimedia\./);
  }).toPass();

  const first = await shownPicture(page);
  await page.getByRole("button", { name: "Next photo" }).click();
  await expect
    .poll(() => shownPicture(page))
    .toMatch(/^https:\/\/thumb\.wikimedia\./);
  await expect.poll(() => shownPicture(page)).not.toBe(first);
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

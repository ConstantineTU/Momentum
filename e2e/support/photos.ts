import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { expectAccessible } from "./axe.ts";
import { credit, shownPicture } from "./background.ts";

const smallPhoto = join(
  import.meta.dirname,
  "../../packages/app/src/assets/backgrounds/matterhorn.webp",
);

/** A photo straight from a camera, which is more than any screen shows. */
async function takeLargePhoto(page: Page) {
  const address = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [3000, 2000];
    const context = canvas.getContext("2d")!;
    context.fillStyle = "teal";
    context.fillRect(0, 0, 3000, 2000);
    return canvas.toDataURL("image/jpeg");
  });
  return {
    name: "large.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(address.split(",")[1]!, "base64"),
  };
}

/** The size of the picture behind the page. */
const shownSize = (page: Page) =>
  page.evaluate(() => {
    const picture = [...document.images]
      .filter(({ src }) => src.startsWith("blob:"))
      .at(-1);
    return picture && `${picture.naturalWidth} x ${picture.naturalHeight}`;
  });

async function openBackgroundSettings(page: Page) {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Background" }).click();
}

export async function keepOwnPhotos(page: Page): Promise<void> {
  const largePhoto = await takeLargePhoto(page);
  await openBackgroundSettings(page);
  await page.getByRole("radio", { name: "My photos" }).check();
  const field = page.getByLabel(/^Add photos/);

  // The photo of an iPhone, as far as the name goes.
  await field.setInputFiles({
    name: "IMG_1.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("ftypheic"),
  });
  await expect(page.getByRole("alert")).toContainText("IMG_1.heic");

  await field.setInputFiles(largePhoto);
  await expect.poll(() => shownSize(page)).toBe("2560 x 1707");
  await field.setInputFiles(smallPhoto);
  await expect(page.getByRole("listitem")).toHaveText([
    /matterhorn\.webp/,
    /large\.jpg/,
  ]);
  await expect(page.getByRole("alert")).toBeEmpty();
  await expectAccessible(page);

  // The large photo is in the history already, so a new tab shows the other.
  await page.reload();
  await expect(page.getByText("Your photo")).toBeVisible();
  expect(await shownPicture(page)).toMatch(/^blob:/);
  await expect.poll(() => shownSize(page)).toMatch(/^1920 x/);

  await openBackgroundSettings(page);
  await page.getByRole("button", { name: "Delete: matterhorn.webp" }).click();
  await expect.poll(() => shownSize(page)).toBe("2560 x 1707");
  await expect(page.getByText("Your photo")).toBeVisible();
  await page.getByRole("button", { name: "Delete: large.jpg" }).click();
  await expect(page.getByText(/There are no photos yet/)).toBeVisible();
  // A landscape again, whose picture may come as bytes as well.
  await expect(credit(page)).toBeVisible();
}

/** Openverse refuses: the address has made all the searches it may. */
export async function meetTheLimitOfOpenverse(watched: Page): Promise<void> {
  const context = watched.context();
  await context.route(/^https:\/\/api\.openverse\.org\/v1\/images\//, (route) =>
    route.fulfill({
      status: 429,
      json: {
        detail: "Request was throttled. Expected available in 6324 seconds.",
      },
    }),
  );
  // The browser reports the refusal as an error, so it comes in a tab of its
  // own. The first tab closes, or it would search for the new tags as well.
  await watched.close();
  const page = await context.newPage();
  await page.goto("./");
  await openBackgroundSettings(page);
  await page.getByRole("radio", { name: "By tags" }).check();
  const tags = page.getByRole("textbox", { name: "Tags" });
  await tags.fill("sea");
  await tags.press("Enter");

  await expect(
    page.getByText(/^Openverse allows only a few searches a day/),
  ).toContainText(/can be made (tomorrow )?at about \d\d:\d\d;/);
}

export async function findPhotosByTags(page: Page): Promise<void> {
  await openBackgroundSettings(page);
  await page.getByRole("radio", { name: "By tags" }).check();
  const tags = page.getByRole("textbox", { name: "Tags" });
  await tags.fill("Mountains, lake");
  await tags.press("Enter");

  await expect(page.getByText("Photos found: 3")).toBeVisible();
  await expect
    .poll(() => shownPicture(page))
    .toMatch(/^https:\/\/pd\.w\.org\//);
  await expectAccessible(page);

  await page.reload();
  await expect(page.getByText(/found with Openverse/)).toBeVisible();
  expect(await shownPicture(page)).toMatch(/^https:\/\/pd\.w\.org\//);
}

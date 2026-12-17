import { expect, type Page } from "@playwright/test";

/** Opens the search for a city and looks one up that exists in two countries. */
export async function searchForBrest(page: Page): Promise<void> {
  await page.getByRole("button", { name: "City: Minsk" }).click();
  await page.getByRole("combobox").fill("Brest");
  await expect(page.getByRole("option")).toHaveCount(5);
}

/** Moves the weather to another city and finds it there after a reload. */
export async function changeCityAndReload(page: Page): Promise<void> {
  await expect(page.getByText("3°C")).toBeVisible();
  await searchForBrest(page);
  await page.getByRole("option", { name: "France" }).click();
  const city = page.getByRole("button", { name: "City: Brest" });
  await expect(city).toBeVisible();

  await page.reload();

  await expect(city).toBeVisible();
  await expect(page.getByText("3°C")).toBeVisible();
}

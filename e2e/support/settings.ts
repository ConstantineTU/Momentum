import { expect, type Page } from "@playwright/test";
import russian from "../../packages/app/src/i18n/ru.json" with { type: "json" };

/** Changes settings the way the user does and finds them after a reload. */
export async function changeSettingsAndReload(page: Page): Promise<void> {
  const { languages, panels, widgets } = russian;
  await expect(page.getByRole("figure")).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("switch", { name: "Quote" }).click();
  await page.getByRole("radio", { name: languages.ru }).check();
  const quote = page.getByRole("switch", { name: widgets.quote });
  await expect(quote).not.toBeChecked();

  await page.reload();

  const settings = page.getByRole("button", { name: panels.settings });
  await expect(settings).toBeVisible();
  await expect(page.getByRole("figure")).toBeHidden();
}

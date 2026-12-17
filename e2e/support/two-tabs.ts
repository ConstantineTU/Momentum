import { expect, type Page } from "@playwright/test";

async function openTasks(page: Page) {
  await page.getByRole("button", { name: "Tasks" }).click();
  return page.getByRole("dialog", { name: "Tasks" });
}

/**
 * Both tabs add a task at the same moment. If each stored its whole list, one
 * of the tasks would be lost.
 */
export async function editTasksInTwoTabs(
  first: Page,
  second: Page,
): Promise<void> {
  const firstPanel = await openTasks(first);
  const secondPanel = await openTasks(second);
  const firstField = firstPanel.getByRole("textbox", { name: "New task" });
  const secondField = secondPanel.getByRole("textbox", { name: "New task" });

  await firstField.fill("Buy milk");
  await secondField.fill("Call home");
  await Promise.all([firstField.press("Enter"), secondField.press("Enter")]);
  await expect(firstPanel.getByRole("listitem")).toHaveCount(2);
  await expect(secondPanel.getByRole("listitem")).toHaveCount(2);

  await secondPanel.getByRole("button", { name: "Delete: Buy milk" }).click();
  await expect(firstPanel.getByRole("listitem")).toHaveText(["Call home"]);
  await expect(secondPanel.getByRole("listitem")).toHaveText(["Call home"]);

  for (const page of [first, second]) {
    await page.reload();
    const panel = await openTasks(page);
    await expect(panel.getByRole("listitem")).toHaveText(["Call home"]);
  }
}

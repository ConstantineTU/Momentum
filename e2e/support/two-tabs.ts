import { expect, type Page } from "@playwright/test";

async function openTasks(page: Page) {
  await page.getByRole("button", { name: "Tasks" }).click();
  return page.getByRole("dialog", { name: "Tasks" });
}

/**
 * Both tabs are open before the edits. An app that stored its whole list at once
 * would let the tab that writes last bring its old list back.
 */
export async function editTasksInTwoTabs(
  first: Page,
  second: Page,
): Promise<void> {
  const firstPanel = await openTasks(first);
  const secondPanel = await openTasks(second);
  const newTask = firstPanel.getByRole("textbox", { name: "New task" });

  await newTask.fill("Buy milk");
  await newTask.press("Enter");
  await newTask.fill("Call home");
  await newTask.press("Enter");
  const both = ["Call home", "Buy milk"];
  await expect(secondPanel.getByRole("listitem")).toHaveText(both);

  await secondPanel.getByRole("button", { name: "Delete: Buy milk" }).click();
  await expect(firstPanel.getByRole("listitem")).toHaveText(["Call home"]);
  await expect(secondPanel.getByRole("listitem")).toHaveText(["Call home"]);

  for (const page of [first, second]) {
    await page.reload();
    const panel = await openTasks(page);
    await expect(panel.getByRole("listitem")).toHaveText(["Call home"]);
  }
}

import { expect, type Page } from "@playwright/test";
import { expectAccessible } from "../support/axe.ts";
import { addBookmark, openLinks } from "../support/bookmarks.ts";
import { test } from "../support/demo-test.ts";
import { changeSettingsAndReload } from "../support/settings.ts";
import { changeCityAndReload, searchForBrest } from "../support/weather.ts";

const storeSetting = (page: Page, name: string, data: unknown) =>
  page.evaluate(([key, record]) => localStorage.setItem(key, record), [
    `momentum:v1:sync:settings/${name}`,
    JSON.stringify({ schema: 1, data }),
  ] as const);

async function addTask(page: Page, text: string) {
  await page.getByRole("button", { name: "Tasks" }).click();
  const newTask = page.getByRole("textbox", { name: "New task" });
  await newTask.fill(text);
  await newTask.press("Enter");
}

test("the demo is accessible and fits the screen", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();

  await expectAccessible(page);
  // Not innerWidth: a phone zooms out from a page that is too wide, and then
  // innerWidth is as wide as the page.
  const overflow = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the page shows the time, the date, a greeting and a quote", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 14, 13, 5, 9));
  await page.reload();

  await expect(page.getByText("13:05", { exact: true })).toBeVisible();
  await expect(page.getByText("Monday, December 14")).toBeVisible();
  await expect(page.getByText("Good afternoon,")).toBeVisible();
  await expect(page.getByRole("figure")).toBeVisible();
});

// Playwright's Firefox closes a tab without telling the page, so this one reloads.
test("a name typed right before the page goes away is kept", async ({
  page,
}) => {
  const nameField = page.getByRole("textbox", { name: "Your name" });
  await nameField.fill("Anna");
  await page.reload();

  await expect(nameField).toHaveValue("Anna");
});

test("the clock stays in the middle whatever the quote takes up", async ({
  isMobile,
  page,
}) => {
  test.skip(isMobile, "A phone has no room to spare.");
  const clock = page.locator("time");
  const place = await clock.boundingBox();
  await storeSetting(page, "widgets/quote", false);
  await page.reload();

  await expect(page.getByRole("figure")).toBeHidden();
  await expect(clock).toBeVisible();
  expect(await clock.boundingBox()).toEqual(place);
});

test("every control on a phone is big enough for a finger", async ({
  isMobile,
  page,
}) => {
  test.skip(!isMobile, "Controls are smaller where there is a mouse.");
  const smallControls = () =>
    page
      .getByRole("button")
      .or(page.getByRole("textbox"))
      .or(page.getByRole("tab"))
      .or(page.getByRole("combobox"))
      .or(page.getByRole("option"))
      .evaluateAll((controls) =>
        controls
          .map((control) => ({
            name: control.getAttribute("aria-label") ?? control.textContent,
            size: control.getBoundingClientRect(),
          }))
          .filter(({ size }) => size.width < 44 || size.height < 44)
          .map(({ name }) => name),
      );
  // A menu is smaller while it opens.
  const expectBigControls = () => expect.poll(smallControls).toEqual([]);

  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  await expectBigControls();

  await addTask(page, "Buy milk");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("button", { name: "All tasks" })).toBeVisible();
  await expectBigControls();

  await page.reload();
  await openLinks(page);
  await addBookmark(page, "example.com");
  await expect(page.getByRole("link", { name: "example.com" })).toBeVisible();
  await page.getByRole("button", { name: "New bookmark" }).click();
  await expectBigControls();

  await page.reload();
  await searchForBrest(page);
  await expectBigControls();
});

test("the search for a city is accessible", async ({ page }) => {
  await searchForBrest(page);
  await expectAccessible(page);

  await page.getByRole("combobox").fill("Qwertyzxcv");
  await expect(page.getByRole("alert")).toHaveText("City not found");
  await expectAccessible(page);
});

test("the weather moves to the chosen city", async ({ page }) => {
  await changeCityAndReload(page);
});

test("the task list and its menu are accessible", async ({ page }) => {
  await addTask(page, "Buy milk");
  await expect(page.getByRole("checkbox", { name: "Buy milk" })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("button", { name: "All tasks" })).toBeVisible();
  await expectAccessible(page);
});

test("one click goes from an open panel to another one", async ({
  isMobile,
  page,
}) => {
  test.skip(isMobile, "An open panel covers the whole screen of a phone.");
  await page.getByRole("button", { name: "Tasks" }).click();
  await expect(page.getByRole("dialog", { name: "Tasks" })).toBeVisible();

  // An open panel hides the rest of the page from screen readers only.
  await page
    .getByRole("button", { name: "Settings", includeHidden: true })
    .click();

  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Tasks" })).toBeHidden();
});

test("an open panel is accessible and gives focus back on Escape", async ({
  page,
}) => {
  const settings = page.getByRole("button", { name: "Settings" });
  await settings.click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await expectAccessible(page);

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(settings).toBeFocused();
});

test("settings survive a reload", async ({ page }) => {
  await changeSettingsAndReload(page);
});

test("an open tab follows a setting that another one stores", async ({
  context,
  page,
}) => {
  const otherTab = await context.newPage();
  await otherTab.goto("./");
  await storeSetting(otherTab, "language", "ru");

  await expect(page.getByRole("button", { name: "Настройки" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});

test("Back brings the page up to date, even one that the browser kept", async ({
  browserName,
  context,
  page,
}) => {
  test.skip(browserName === "webkit", "Playwright's WebKit keeps no pages.");
  await page.evaluate(() =>
    addEventListener("pageshow", ({ persisted }) =>
      sessionStorage.setItem("was kept", String(persisted)),
    ),
  );
  await context.route("https://example.com/", (route) =>
    route.fulfill({ contentType: "text/html", body: "Another site" }),
  );
  await page.goto("https://example.com/");
  const otherTab = await context.newPage();
  await otherTab.goto("./");
  await storeSetting(otherTab, "language", "ru");

  // page.goBack() fails in Firefox when the kept page starts anew.
  await page.evaluate(() => void setTimeout(() => history.back()));

  await expect(page.getByRole("button", { name: "Настройки" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("was kept"))).toBe(
    "true",
  );
});

test("the demo cannot reach a host that is not on its list", async ({
  context,
}) => {
  // In a tab of its own, because the browser reports the refusal as an error.
  const otherTab = await context.newPage();
  await otherTab.goto("./");

  const blockedAddress = await otherTab.evaluate(async () => {
    const refusal = new Promise<string>((resolve) =>
      document.addEventListener("securitypolicyviolation", (event) =>
        resolve(event.blockedURI),
      ),
    );
    await fetch("https://example.com/").catch(() => {});
    return refusal;
  });

  expect(new URL(blockedAddress).hostname).toBe("example.com");
});

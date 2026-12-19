import { settings, widgetVisibility } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { Layout } from "../../layout/Layout.tsx";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { widgets } from "../../widgets/registry.ts";

afterEach(cleanup);

const openSettings = async (
  options: Parameters<typeof renderInApp>[1] = {},
  name = "Settings",
) => {
  const app = await renderInApp(<Layout widgets={widgets} />, options);
  await userEvent.click(screen.getByRole("button", { name }));
  return { ...app, panel: within(screen.getByRole("dialog", { name })) };
};
/** The page behind the open panel, which is hidden from screen readers. */
const quote = () => screen.queryByRole("figure", { hidden: true });

test("every widget of the page has a switch, and all are on at first", async () => {
  const { panel } = await openSettings();

  const switches = panel.getAllByRole("switch");
  expect(switches).toHaveLength(widgets.length);
  for (const item of switches) {
    expect(item.getAttribute("aria-checked")).toBe("true");
  }
  panel.getByRole("switch", { name: "Quote" });
});

test("a widget that is switched off is gone, here and in other tabs", async () => {
  const storage = createMemoryStorage();
  const { panel } = await openSettings({ storage });
  expect(quote()).not.toBeNull();

  await userEvent.click(panel.getByRole("switch", { name: "Quote" }));

  expect(quote()).toBeNull();
  expect(await storage.sync.list("")).toEqual({
    [widgetVisibility.quote.key]: { schema: 1, data: false },
  });

  // Another tab on the same storage.
  cleanup();
  await renderInApp(<Layout widgets={widgets} />, { storage });
  expect(quote()).toBeNull();
});

test("without the task list its button is gone too", async () => {
  const { panel } = await openSettings();

  await userEvent.click(panel.getByRole("switch", { name: "Tasks" }));

  expect(
    screen.queryByRole("button", { name: "Tasks", hidden: true }),
  ).toBeNull();
});

test("a new language shows at once, in the panel as well", async () => {
  const { storage } = await openSettings();
  const language = screen.getByRole("group", { name: "Language" });
  expect(
    within(language).getByRole("radio", { name: "English" }),
  ).toHaveProperty("checked", true);

  await userEvent.click(
    within(language).getByRole("radio", { name: "Русский" }),
  );

  const panel = within(screen.getByRole("dialog", { name: "Настройки" }));
  panel.getByRole("group", { name: "Язык" });
  panel.getByRole("switch", { name: "Цитата" });
  expect(await storage.sync.list("")).toEqual({
    [settings.language.key]: { schema: 1, data: "ru" },
  });
});

describe("the look", () => {
  const look = () => document.documentElement.dataset.look;

  test("is new at first, and 2021 once chosen, here and on other devices", async () => {
    const { storage } = await openSettings();
    expect(look()).toBe("new");
    const choice = screen.getByRole("group", { name: "Look" });
    const names = within(choice)
      .getAllByRole("radio")
      .map((radio) => radio.closest("label")!.textContent);
    expect(names).toEqual(["New", "Clear", "2021"]);

    await userEvent.click(within(choice).getByRole("radio", { name: "2021" }));

    expect(look()).toBe("2021");
    expect(await storage.sync.list("")).toEqual({
      [settings.look.key]: { schema: 1, data: "2021" },
    });
  });

  test("of the settings marks the page, and goes with it", async () => {
    await renderInApp(<Layout widgets={widgets} />, {
      stored: { [settings.look.key]: { schema: 1, data: "2021" } },
    });
    expect(look()).toBe("2021");

    cleanup();

    expect(look()).toBeUndefined();
  });
});

test("the keyboard reaches every switch, uses it and leaves", async () => {
  const { panel } = await openSettings();
  const switches = panel.getAllByRole("switch");

  // The open tab has the focus when the panel opens.
  for (const item of [
    panel.getByRole("tab", { name: "Main" }),
    panel.getByRole("tabpanel", { name: "Main" }),
    panel.getByRole("radio", { name: "English" }),
    panel.getByRole("radio", { name: "New" }),
    ...switches,
  ]) {
    expect(document.activeElement).toBe(item);
    if (item !== switches.at(-1)) await userEvent.tab();
  }
  await userEvent.keyboard(" ");
  expect(switches.at(-1)!.getAttribute("aria-checked")).toBe("false");

  await userEvent.keyboard("{Escape}");
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Settings" }),
    ),
  );
});

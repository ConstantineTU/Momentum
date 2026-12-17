import { settings } from "@momentum/core";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import english from "../i18n/en.json" with { type: "json" };
import { createFullStorage } from "../testing/full-storage.ts";
import { renderInApp } from "../testing/render-in-app.tsx";
import { Panel } from "./PanelHost.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The styles that keep the panel buttons clickable are not loaded here.
const user = userEvent.setup({ pointerEventsCheck: 0 });
const showPanels = (options?: Parameters<typeof renderInApp>[1]) =>
  renderInApp(
    <>
      <Panel title="Settings" side="left" />
      <Panel title="Tasks" side="right" />
    </>,
    options,
  );

/** An open panel hides the rest of the page from assistive technology. */
const button = (name: string) =>
  screen.getByRole("button", { name, hidden: true });
const openTitles = () =>
  screen
    .queryAllByRole("dialog")
    .filter((panel) => panel.dataset.state === "open")
    .map((panel) => panel.querySelector("h2")?.textContent);

test("one click goes from an open panel to another one", async () => {
  await showPanels();
  await user.click(button("Tasks"));
  expect(openTitles()).toEqual(["Tasks"]);

  await user.click(button("Settings"));

  await waitFor(() => expect(openTitles()).toEqual(["Settings"]));
});

test("Escape closes the panel and returns focus to its button", async () => {
  await showPanels();
  await user.click(button("Settings"));
  await user.keyboard("{Escape}");

  await waitFor(() => expect(document.activeElement).toBe(button("Settings")));
  expect(openTitles()).toEqual([]);
});

test("a click on the dimmed page closes the panel", async () => {
  await showPanels();
  await user.click(button("Tasks"));
  await user.click(document.querySelector("[data-slot=sheet-overlay]")!);

  await waitFor(() => expect(openTitles()).toEqual([]));
});

test("an open panel covers the notices of the page, so it has them too", async () => {
  const app = await showPanels({ storage: createFullStorage() });
  await user.click(button("Tasks"));
  const notices = within(screen.getByRole("dialog")).getByRole("status");
  expect(notices.childNodes).toHaveLength(0);

  await act(() => app.settings.save(settings.name, "Ada"));

  expect(notices.textContent).toContain("Not saved: your name");
});

test("a panel whose content fails says so and can be closed", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  function Broken(): never {
    throw new Error("Broken on purpose");
  }
  await renderInApp(
    <Panel title="Tasks" side="right">
      <Broken />
    </Panel>,
  );

  await user.click(button("Tasks"));
  expect(screen.getByRole("alert").textContent).toBe(english.notices.failed);

  await user.click(button("Close"));
  await waitFor(() => expect(openTitles()).toEqual([]));
});

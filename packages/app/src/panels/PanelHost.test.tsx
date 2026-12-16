import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { Panel, PanelHost } from "./PanelHost.tsx";

afterEach(cleanup);

const openPanels = () => {
  render(
    <PanelHost>
      <Panel title="Settings" side="left" />
      <Panel title="Tasks" side="right" />
    </PanelHost>,
  );
  // The styles that keep the panel buttons clickable are not loaded here.
  return userEvent.setup({ pointerEventsCheck: 0 });
};

/** An open panel hides the rest of the page from assistive technology. */
const button = (name: string) =>
  screen.getByRole("button", { name, hidden: true });
const openTitles = () =>
  screen
    .queryAllByRole("dialog")
    .filter((panel) => panel.dataset.state === "open")
    .map((panel) => panel.querySelector("h2")?.textContent);

test("one click goes from an open panel to another one", async () => {
  const user = openPanels();
  await user.click(button("Tasks"));
  expect(openTitles()).toEqual(["Tasks"]);

  await user.click(button("Settings"));

  await waitFor(() => expect(openTitles()).toEqual(["Settings"]));
});

test("Escape closes the panel and returns focus to its button", async () => {
  const user = openPanels();
  await user.click(button("Settings"));
  await user.keyboard("{Escape}");

  await waitFor(() => expect(document.activeElement).toBe(button("Settings")));
  expect(openTitles()).toEqual([]);
});

test("a click on the dimmed page closes the panel", async () => {
  const user = openPanels();
  await user.click(button("Tasks"));
  await user.click(document.querySelector("[data-slot=sheet-overlay]")!);

  await waitFor(() => expect(openTitles()).toEqual([]));
});

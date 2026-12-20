import { settings, widgetVisibility } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App.tsx";
import english from "./i18n/en.json" with { type: "json" };
import { createPlatform } from "./platform/create-platform.ts";
import { createMemoryPhotoCache } from "./platform/memory-photo-cache.ts";
import type { ShellCapabilities } from "./platform/shell-capabilities.ts";
import { createTestTabs } from "./testing/test-channel.ts";
import { createTestFiles } from "./testing/test-files.ts";
import { type WidgetDefinition, widgets } from "./widgets/registry.ts";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openApp = async (options: {
  browserLanguage?: string;
  stored?: Record<string, unknown>;
  widgets?: readonly WidgetDefinition[];
  shell?: Partial<ShellCapabilities>;
}) => {
  vi.spyOn(navigator, "language", "get").mockReturnValue(
    options.browserLanguage ?? "en-US",
  );
  const storage = createMemoryStorage();
  await storage.sync.write(options.stored ?? {});
  const platform = createPlatform(
    storage,
    { linkTarget: "_self", ...options.shell },
    createTestFiles(),
    createTestTabs()(),
    createMemoryPhotoCache(),
    false,
  );
  await platform.settings.load();
  await platform.localData.load();
  render(<App platform={platform} widgets={options.widgets ?? widgets} />);
  return { storage, store: platform.settings };
};

/**
 * The name of everything that can be pressed, followed or filled in. What says
 * which language it is in, such as the source of the weather, keeps it.
 */
const visibleStrings = () =>
  ["button", "link", "textbox"]
    .flatMap((role) => screen.getAllByRole(role))
    .filter((element) => !element.hasAttribute("lang"))
    .map(
      (element) => element.getAttribute("aria-label") ?? element.textContent,
    );

test.each([
  { browserLanguage: "ru-RU", locale: "ru", settingsButton: "Настройки" },
  { browserLanguage: "de-DE", locale: "en", settingsButton: "Settings" },
])(
  "a first run in a $browserLanguage browser is in $locale and stores nothing",
  async ({ browserLanguage, locale, settingsButton }) => {
    const { storage } = await openApp({ browserLanguage });

    screen.getByRole("button", { name: settingsButton });
    expect(document.documentElement.lang).toBe(locale);
    expect(await storage.sync.list("")).toEqual({});
  },
);

test("the chosen language wins over the language of the browser", async () => {
  await openApp({
    browserLanguage: "ru-RU",
    stored: { [settings.language.key]: { schema: 1, data: "en" } },
  });

  screen.getByRole("button", { name: "Settings" });
  expect(document.documentElement.lang).toBe("en");
});

test("a new language changes every string and leaves the focused field alone", async () => {
  const { store } = await openApp({});
  const field = screen.getByRole("textbox");
  field.focus();
  const before = visibleStrings();

  await act(() => store.save(settings.language, "ru"));

  const after = visibleStrings();
  expect(after).toHaveLength(before.length);
  expect(after.filter((text) => before.includes(text))).toEqual([]);
  expect(document.activeElement).toBe(field);
  expect(document.documentElement.lang).toBe("ru");
});

test("a hidden widget is not mounted", async () => {
  const mounted = vi.fn();
  const unmounted = vi.fn();
  function Clock() {
    useEffect(() => {
      mounted();
      return unmounted;
    }, []);
    return <p>13:42</p>;
  }
  const { store } = await openApp({
    stored: { [widgetVisibility.time.key]: { schema: 1, data: false } },
    widgets: [{ id: "time", place: "center", component: Clock }],
  });
  expect(mounted).not.toHaveBeenCalled();

  await act(() => store.save(widgetVisibility.time, true));
  screen.getByText("13:42");

  await act(() => store.save(widgetVisibility.time, false));
  expect(unmounted).toHaveBeenCalledOnce();
  expect(screen.queryByText("13:42")).toBeNull();
});

test("a widget that fails leaves the rest of the page alone", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  function Broken(): never {
    throw new Error("Broken on purpose");
  }
  await openApp({
    widgets: [{ id: "quote", place: "footer", component: Broken }, ...widgets],
  });

  expect(screen.getByRole("alert").textContent).toBe(english.notices.failed);
  screen.getByRole("button", { name: "Settings" });
  screen.getByRole("button", { name: "Tasks" });
});

test("hiding the task list takes its button away", async () => {
  const { store } = await openApp({});
  screen.getByRole("button", { name: "Tasks" });

  await act(() => store.save(widgetVisibility.todolist, false));

  expect(screen.queryByRole("button", { name: "Tasks" })).toBeNull();
});

test("the layout shows what the shell puts into its slot", async () => {
  await openApp({ shell: { notice: <p>This is a demo</p> } });

  screen.getByText("This is a demo");
});

test("links open where the shell says", async () => {
  await openApp({ shell: { linkTarget: "_blank" } });

  for (const link of screen.getAllByRole("link")) {
    expect(link.getAttribute("target")).toBe("_blank");
  }
});

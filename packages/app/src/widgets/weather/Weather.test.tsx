import { readdirSync } from "node:fs";
import { join } from "node:path";
import {
  type Forecast,
  forecastCacheKey,
  settings,
  weatherIcon,
  widgetVisibility,
} from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { onlineManager } from "@tanstack/react-query";
import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import forecastAnswer from "../../../../../e2e/fixtures/open-meteo/forecast.json" with { type: "json" };
import placeBrestInRussian from "../../../../../e2e/fixtures/open-meteo/place-brest-ru.json" with { type: "json" };
import searchBrest from "../../../../../e2e/fixtures/open-meteo/search-brest-en.json" with { type: "json" };
import searchMinskInRussian from "../../../../../e2e/fixtures/open-meteo/search-minsk-ru.json" with { type: "json" };
import searchNothing from "../../../../../e2e/fixtures/open-meteo/search-nothing.json" with { type: "json" };
import english from "../../i18n/en.json" with { type: "json" };
import russian from "../../i18n/ru.json" with { type: "json" };
import { WidgetArea } from "../../layout/WidgetArea.tsx";
import { createFullStorage } from "../../testing/full-storage.ts";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { widgets } from "../registry.ts";
import { Weather } from "./Weather.tsx";

const now = new Date(2026, 11, 17, 12, 0);
const minsk = settings.weatherPlace.fallback;
const brest = {
  id: 3030300,
  latitude: 48.39029,
  longitude: -4.48628,
  name: { en: "Brest", ru: "Брест" },
};
const settingRecord = (record: { key: string }, data: unknown) => ({
  [record.key]: { schema: 1, data },
});
const inRussian = settingRecord(settings.language, "ru");

/** The last forecast that some tab has stored. */
const cachedForecast = (
  minutesOld: number,
  changes: Partial<Forecast> = {},
) => ({
  [forecastCacheKey]: {
    placeId: minsk.id,
    fetchedAt: now.getTime() - minutesOld * 60_000,
    temperature: 10,
    humidity: 50,
    windSpeed: 1,
    code: 0,
    isDay: true,
    ...changes,
  },
});

/**
 * Answers with what Open-Meteo really said, and keeps the requests. An answer
 * may be a promise; the request waits for it until it is given up.
 */
function connect(answers: Readonly<Record<string, unknown>> = {}) {
  const requests: URL[] = [];
  vi.stubGlobal("fetch", async (address: string, init?: RequestInit) => {
    const url = new URL(address);
    requests.push(url);
    const answer = { "/v1/forecast": forecastAnswer, ...answers }[url.pathname];
    if (answer === undefined) throw new TypeError("Failed to fetch");
    const givenUp = new Promise((_, reject) =>
      init?.signal?.addEventListener("abort", reject),
    );
    const body = await Promise.race([answer, givenUp]);
    return { ok: true, json: async () => body };
  });
  return requests;
}
/** The picture may stand in the address itself, with its name as the ID. */
const picture = () => decodeURIComponent(document.querySelector("img")!.src);
const paths = (requests: readonly URL[]) =>
  requests.map(({ pathname }) => pathname);

const setVisibility = (state: DocumentVisibilityState) =>
  act(async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    document.dispatchEvent(new Event("visibilitychange"));
  });
/** Gives every answer that is on its way the time to arrive. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(50));
const pass = (seconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
const tellBrowser = (news: "online" | "offline") =>
  act(async () => void window.dispatchEvent(new Event(news)));
const offlineMessage = () => screen.queryByText(english.weather.offline);
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(now);
  // As on a new page; the library keeps it from test to test.
  onlineManager.setOnline(true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("a first run shows the weather of Minsk and stores no choice", async () => {
  const requests = connect();
  const { storage } = await renderInApp(<Weather />);

  await screen.findByText("3°C");
  screen.getByRole("button", { name: "City: Minsk" });
  screen.getByText("Overcast");
  screen.getByText("3 m/s");
  screen.getByText("94%");
  expect(requests).toHaveLength(1);
  expect(requests[0]!.searchParams.get("latitude")).toBe("53.90019");
  expect(await storage.sync.list("")).toEqual({});
});

test.each([
  { language: "en", stored: {} },
  { language: "ru", stored: inRussian },
])("the source has its English name on a page in $language", async (sample) => {
  connect();
  await renderInApp(<Weather />, { stored: sample.stored });

  const source = screen.getByRole<HTMLAnchorElement>("link", {
    name: "Weather data by Open-Meteo.com",
  });
  expect(source.href).toBe("https://open-meteo.com/");
});

describe("a forecast in the cache", () => {
  test("younger than 30 minutes is enough for a new tab", async () => {
    const requests = connect();
    await renderInApp(<Weather />, { storedLocally: cachedForecast(29) });

    await screen.findByText("10°C");
    await settle();
    expect(requests).toEqual([]);
  });

  test("gets one new request when it is older, once the tab is visible", async () => {
    const requests = connect();
    await setVisibility("hidden");
    await renderInApp(<Weather />, { storedLocally: cachedForecast(31) });
    await screen.findByText("10°C");
    await settle();
    expect(requests).toEqual([]);

    await setVisibility("visible");

    await screen.findByText("3°C");
    await settle();
    expect(requests).toHaveLength(1);
  });

  test("gets old while the tab is open", async () => {
    const requests = connect();
    await renderInApp(<Weather />, { storedLocally: cachedForecast(29) });
    await screen.findByText("10°C");

    await act(() => vi.advanceTimersByTimeAsync(61_000));

    await screen.findByText("3°C");
    expect(requests).toHaveLength(1);
  });

  test("comes from another tab without a request", async () => {
    const requests = connect();
    const { storage } = await renderInApp(<Weather />, {
      storedLocally: cachedForecast(20),
    });
    await screen.findByText("10°C");

    await act(() =>
      storage.local.write(cachedForecast(0, { temperature: 20 })),
    );

    await screen.findByText("20°C");
    expect(requests).toEqual([]);
  });

  test("is not stored for a place that was left before it came", async () => {
    const minskForecast = Promise.withResolvers<unknown>();
    connect({ "/v1/forecast": minskForecast.promise });
    const { settings: store, storage } = await renderInApp(<Weather />);
    await settle();

    connect();
    await act(() => store.save(settings.weatherPlace, brest));
    await screen.findByText("3°C");
    await act(async () => minskForecast.resolve(forecastAnswer));
    await settle();

    const stored = await storage.local.read([forecastCacheKey]);
    expect(stored[forecastCacheKey]).toMatchObject({ placeId: brest.id });
  });

  test("is stored for the other tabs after a request", async () => {
    connect();
    const { storage } = await renderInApp(<Weather />);
    await screen.findByText("3°C");

    const stored = await storage.local.read([forecastCacheKey]);
    expect(stored[forecastCacheKey]).toMatchObject({
      placeId: minsk.id,
      temperature: 2.7,
    });
  });

  test("is shown with its age when there is no network", async () => {
    await renderInApp(<Weather />, { storedLocally: cachedForecast(35) });

    await screen.findByText(english.weather.offline);
    screen.getByText("10°C");
    screen.getByText("Updated 35 minutes ago");
  });

  test("has no age below zero when the clock has been set back", async () => {
    await renderInApp(<Weather />, { storedLocally: cachedForecast(-5) });

    await screen.findByText("Updated 0 minutes ago");
  });

  test("gets old in a tab that has lost the network", async () => {
    await renderInApp(<Weather />, { storedLocally: cachedForecast(29) });
    await screen.findByText("10°C");

    await tellBrowser("offline");
    await pass(61);

    await screen.findByText("Updated 30 minutes ago");
  });

  test("takes the message about the network away when another tab stores it", async () => {
    const { storage } = await renderInApp(<Weather />, {
      storedLocally: cachedForecast(35),
    });
    await screen.findByText(english.weather.offline);

    await act(() =>
      storage.local.write(cachedForecast(0, { temperature: 20 })),
    );

    await screen.findByText("20°C");
    expect(offlineMessage()).toBeNull();

    // Nor does it come back when that forecast gets old.
    const requests = connect({ "/v1/forecast": new Promise(() => {}) });
    await pass(30 * 60 + 1);
    expect(requests).toHaveLength(1);
    expect(offlineMessage()).toBeNull();
  });

  test("that cannot be stored is shown until it gets old", async () => {
    const requests = connect();
    await renderInApp(<Weather />, { storage: createFullStorage() });
    await screen.findByText("3°C");

    await setVisibility("hidden");
    await setVisibility("visible");
    await settle();
    expect(requests).toHaveLength(1);

    const laterRequests = connect({ "/v1/forecast": new Promise(() => {}) });
    await pass(30 * 60 + 1);
    expect(laterRequests).toHaveLength(1);
    expect(offlineMessage()).toBeNull();
  });

  test("never gives way to an older one that a slower tab stores", async () => {
    connect();
    const { storage } = await renderInApp(<Weather />);
    await screen.findByText("3°C");

    await act(() => storage.local.write(cachedForecast(1)));
    await settle();

    screen.getByText("3°C");
  });

  // Otherwise two tabs with different places would ask in turns without end.
  test("of another place is no reason to ask again", async () => {
    const requests = connect();
    const { storage } = await renderInApp(<Weather />);
    await screen.findByText("3°C");

    await act(() =>
      storage.local.write(cachedForecast(0, { placeId: brest.id })),
    );
    await settle();

    screen.getByText("3°C");
    expect(requests).toHaveLength(1);
  });

  test("of another place is never shown under the name of this one", async () => {
    const requests = connect();
    const { storage } = await renderInApp(<Weather />, {
      storedLocally: cachedForecast(5),
    });
    await screen.findByText("10°C");

    // Another tab chooses a new place.
    await act(() =>
      storage.sync.write(settingRecord(settings.weatherPlace, brest)),
    );

    screen.getByRole("button", { name: "City: Brest" });
    expect(screen.queryByText("10°C")).toBeNull();
    await screen.findByText("3°C");
    await settle();
    expect(
      requests.map(({ searchParams }) => searchParams.get("latitude")),
    ).toEqual(["48.39029"]);
  });
});

describe("without a network", () => {
  test("and without a cache there is only the message", async () => {
    await renderInApp(<Weather />);

    await screen.findByText(english.weather.offline);
    expect(screen.queryByText(/°C/)).toBeNull();
    expect(screen.queryByText(/Updated/)).toBeNull();
  });

  test("the weather comes as soon as the browser is online", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await renderInApp(<Weather />);
    await screen.findByText(english.weather.offline);

    connect();
    await tellBrowser("online");

    await screen.findByText("3°C");
    expect(offlineMessage()).toBeNull();
  });

  test("the next try comes after a minute and keeps the message", async () => {
    await renderInApp(<Weather />);
    await screen.findByText(english.weather.offline);
    const answer = Promise.withResolvers<unknown>();
    const requests = connect({ "/v1/forecast": answer.promise });

    await pass(58);
    expect(requests).toEqual([]);
    await pass(3);
    expect(requests).toHaveLength(1);
    // A screen reader would read it out again every minute.
    expect(offlineMessage()).not.toBeNull();

    await act(async () => answer.resolve(forecastAnswer));
    await screen.findByText("3°C");
    expect(offlineMessage()).toBeNull();
    await pass(120);
    expect(requests).toHaveLength(1);
  });

  test("a request without an answer is given up after 10 seconds", async () => {
    // The browser has a timer of its own for this, which is never a fake one.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((time) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), time);
      return controller.signal;
    });
    connect({ "/v1/forecast": new Promise(() => {}) });
    await renderInApp(<Weather />, { storedLocally: cachedForecast(35) });
    await screen.findByText("10°C");

    await pass(9);
    expect(offlineMessage()).toBeNull();
    await pass(2);

    expect(offlineMessage()).not.toBeNull();
  });
});

test("a new language translates the place and the weather without a request", async () => {
  const requests = connect();
  const { settings: store } = await renderInApp(<Weather />, {
    storedLocally: cachedForecast(5, { code: 61, temperature: -0.4 }),
  });
  await screen.findByText("Slight rain");
  // Not "-0".
  screen.getByText("0°C");
  expect(picture()).toContain("rain");

  await act(() => store.save(settings.language, "ru"));

  screen.getByRole("button", { name: "Город: Минск" });
  screen.getByText("Небольшой дождь");
  screen.getByText("1 м/с");
  expect(requests).toEqual([]);
});

test("a clear night has a moon", async () => {
  await renderInApp(<Weather />, {
    storedLocally: cachedForecast(5, { code: 0, isDay: false }),
  });

  await screen.findByText("Clear sky");
  expect(picture()).toContain("clear-night");
});

test("every code has its texts and icons, and no icon is left over", () => {
  const codes = Object.keys(english.weather.codes).map(Number);
  expect(Object.keys(russian.weather.codes).map(Number)).toEqual(codes);

  const icons = codes.flatMap((code) => [
    `${weatherIcon(code, true)}.svg`,
    `${weatherIcon(code, false)}.svg`,
  ]);
  const files = readdirSync(join(import.meta.dirname, "icons"));
  expect(files.filter((file) => file.endsWith(".svg")).sort()).toEqual(
    [...new Set(icons)].sort(),
  );
});

test("a hidden widget asks for nothing", async () => {
  const requests = connect();
  await renderInApp(<WidgetArea widgets={widgets} place="header-end" />, {
    stored: settingRecord(widgetVisibility.weather, false),
  });
  await settle();

  expect(screen.queryByRole("button", { name: /City/ })).toBeNull();
  expect(requests).toEqual([]);
});

describe("the search for a city", () => {
  const openSearch = async (
    options: Parameters<typeof renderInApp>[1] = {},
    name = "City: Minsk",
  ) => {
    const app = await renderInApp(<Weather />, {
      storedLocally: cachedForecast(5),
      ...options,
    });
    await user().click(screen.getByRole("button", { name }));
    return app;
  };
  const field = () => screen.getByRole<HTMLInputElement>("combobox");
  const suggestions = () =>
    screen.queryAllByRole("option").map((option) => option.textContent);
  const chooseBrest = async () => {
    await user().type(field(), "Brest");
    await user().click(await screen.findByRole("option", { name: /France/ }));
    await screen.findByRole("button", { name: "City: Brest" });
  };

  test("suggests places with their country and region, and keeps the chosen one", async () => {
    const requests = connect({
      "/v1/search": searchBrest,
      "/v1/get": placeBrestInRussian,
    });
    const { storage } = await openSearch();
    await user().type(field(), "Brest");
    await waitFor(() => expect(suggestions()).toHaveLength(5));
    expect(suggestions().slice(0, 2)).toEqual([
      "Brest, Belarus",
      "Brest, France, Brittany Region",
    ]);

    await user().click(
      screen.getByRole("option", { name: "Brest, France, Brittany Region" }),
    );

    await screen.findByRole("button", { name: "City: Brest" });
    await screen.findByText("3°C");
    expect(await storage.sync.list("")).toEqual(
      settingRecord(settings.weatherPlace, brest),
    );
    expect(paths(requests).toSorted()).toEqual([
      "/v1/forecast",
      "/v1/get",
      "/v1/search",
    ]);
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  test("keeps the choice before its name in the other language arrives", async () => {
    const otherName = Promise.withResolvers<unknown>();
    connect({ "/v1/search": searchBrest, "/v1/get": otherName.promise });
    const { storage } = await openSearch();

    await chooseBrest();
    expect(await storage.sync.list("")).toEqual(
      settingRecord(settings.weatherPlace, {
        ...brest,
        name: { en: "Brest", ru: "Brest" },
      }),
    );

    await act(async () => otherName.resolve(placeBrestInRussian));
    await settle();
    expect(await storage.sync.list("")).toEqual(
      settingRecord(settings.weatherPlace, brest),
    );
  });

  test("never brings a place back when its other name comes late", async () => {
    const otherName = Promise.withResolvers<unknown>();
    connect({ "/v1/search": searchBrest, "/v1/get": otherName.promise });
    const { settings: store, storage } = await openSearch();
    await chooseBrest();

    await act(() => store.save(settings.weatherPlace, minsk));
    await act(async () => otherName.resolve(placeBrestInRussian));
    await settle();

    expect(await storage.sync.list("")).toEqual(
      settingRecord(settings.weatherPlace, minsk),
    );
  });

  test("is repeated by Enter after a failure", async () => {
    await openSearch();
    await user().type(field(), "Brest{Enter}");
    await screen.findByRole("alert");

    connect({ "/v1/search": searchBrest });
    await user().keyboard("{Enter}");

    await waitFor(() => expect(suggestions()).toHaveLength(5));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("asks once, after a pause in typing", async () => {
    const requests = connect({ "/v1/search": searchBrest });
    await openSearch();

    await user().type(field(), "Bre");
    await act(() => vi.advanceTimersByTimeAsync(200));
    await user().type(field(), "st");
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(requests).toEqual([]);

    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(
      requests.map(({ searchParams }) => searchParams.get("name")),
    ).toEqual(["Brest"]);
  });

  test("takes the first suggestion with Enter", async () => {
    connect({
      "/v1/search": searchMinskInRussian,
      "/v1/get": { ...placeBrestInRussian, name: "Minsk" },
    });
    const { storage } = await openSearch(
      {
        stored: settingRecord(settings.weatherPlace, brest),
      },
      "City: Brest",
    );
    await user().type(field(), "Минск");
    await waitFor(() => expect(suggestions()[0]).toBe("Минск, Беларусь"));

    await user().keyboard("{Enter}");

    await screen.findByRole("button", { name: "City: Minsk" });
    const stored = await storage.sync.read([settings.weatherPlace.key]);
    expect(stored[settings.weatherPlace.key]).toMatchObject({
      data: { id: minsk.id, name: minsk.name },
    });
  });

  test.each([
    { stored: {}, button: "City: Minsk", message: "Enter city name" },
    {
      stored: inRussian,
      button: "Город: Минск",
      message: "Введите название города",
    },
  ])("asks for a name after an empty Enter: $message", async (sample) => {
    const requests = connect();
    const { storage } = await openSearch(
      { stored: sample.stored },
      sample.button,
    );

    await user().type(field(), "  {Enter}");

    expect(screen.getByRole("alert").textContent).toBe(sample.message);
    expect(requests).toEqual([]);
    expect(await storage.sync.list("")).toEqual(sample.stored);
  });

  test.each([
    {
      problem: "an unknown name",
      answers: { "/v1/search": searchNothing },
      message: english.weather.notFound,
    },
    { problem: "no network", answers: {}, message: english.weather.offline },
  ])("tells $problem apart and keeps the place", async (sample) => {
    connect(sample.answers);
    const { storage } = await openSearch();

    await user().type(field(), "Qwertyzxcv{Enter}");

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(sample.message),
    );
    expect(await storage.sync.list("")).toEqual({});
    await user().type(field(), "x");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

test("the choice of one tab reaches the others", async () => {
  connect();
  const storage = createMemoryStorage();
  await renderInApp(<Weather />, { storage });

  await act(() =>
    storage.sync.write(settingRecord(settings.weatherPlace, brest)),
  );

  screen.getByRole("button", { name: "City: Brest" });
});

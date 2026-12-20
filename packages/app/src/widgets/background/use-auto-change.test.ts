import { settings } from "@momentum/core";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { createElement, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { useAutoChange } from "./use-auto-change.ts";
import { useBackground } from "./use-background.ts";

const minute = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 17, 12, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const withInterval = (minutes: string) => ({
  [settings.autoChange.key]: { schema: 1, data: minutes },
});
const pass = (minutes: number) =>
  act(() => vi.advanceTimersByTimeAsync(minutes * minute));
const setVisible = (visible: boolean) => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(
    visible ? "visible" : "hidden",
  );
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
};

describe("the countdown", () => {
  const forward = vi.fn();
  /** The hook with a button that stands for a manual change of the photo. */
  function Probe() {
    const [photo, setPhoto] = useState(0);
    useAutoChange(forward, `photo ${photo}`);
    return createElement(
      "button",
      { onClick: () => setPhoto(photo + 1) },
      "Change",
    );
  }
  const open = (minutes: string) =>
    renderInApp(createElement(Probe), { stored: withInterval(minutes) });
  beforeEach(() => forward.mockClear());

  test("brings one change after the interval of visible time", async () => {
    await open("5");

    await pass(4);
    expect(forward).not.toHaveBeenCalled();
    await pass(1);
    expect(forward).toHaveBeenCalledOnce();
  });

  test("goes on with what was left when the tab comes back", async () => {
    await open("5");
    await pass(3);
    setVisible(false);
    await pass(60);
    expect(forward).not.toHaveBeenCalled();

    setVisible(true);
    await pass(1);
    expect(forward).not.toHaveBeenCalled();
    await pass(1);
    expect(forward).toHaveBeenCalledOnce();
  });

  test("starts again after a manual change", async () => {
    await open("5");
    await pass(4);
    fireEvent.click(screen.getByRole("button", { name: "Change" }));

    await pass(4);
    expect(forward).not.toHaveBeenCalled();
    await pass(1);
    expect(forward).toHaveBeenCalledOnce();
  });

  test("keeps no timer when it is off", async () => {
    await open("off");
    expect(vi.getTimerCount()).toBe(0);
    await pass(60);
    expect(forward).not.toHaveBeenCalled();
  });
});

describe("the background", () => {
  const found = ["anna", "boris", "clara"];
  const result = (name: string) => ({
    creator: name,
    creator_url: `https://www.flickr.com/people/${name}`,
    license: "by",
    license_version: "2.0",
    license_url: "https://creativecommons.org/licenses/by/2.0/",
    foreign_landing_url: `https://www.flickr.com/photos/${name}`,
    url: `https://live.staticflickr.com/${name}.jpg`,
    width: 2048,
    height: 1365,
  });
  const stored = (minutes: string) => ({
    ...withInterval(minutes),
    [settings.backgroundSource.key]: { schema: 1, data: "openverse" },
    [settings.openverseTags.key]: { schema: 1, data: "lake" },
  });
  /** The keys that the page has shown, one after the other. */
  const shownKeys: string[] = [];
  function Probe() {
    const { shown, canGoForward } = useBackground();
    useEffect(() => {
      if (shown && shownKeys.at(-1) !== shown.key) shownKeys.push(shown.key);
    }, [shown]);
    return createElement("p", null, canGoForward ? "can" : "cannot");
  }
  class FakeImage {
    naturalWidth = 1920;
    onload = () => {};
    onerror = () => {};
    readonly decode = () => Promise.resolve();
    set src(_url: string) {
      queueMicrotask(() => this.onload());
    }
  }
  beforeEach(() => {
    shownKeys.length = 0;
    vi.stubGlobal("Image", FakeImage);
    vi.spyOn(AbortSignal, "timeout").mockImplementation((time) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), time);
      return controller.signal;
    });
  });

  test("an hour of visible time brings 12 changes among the found photos, and no new search", async () => {
    const request = vi.fn(async () => ({
      ok: true,
      json: async () => ({ results: found.map(result) }),
    }));
    vi.stubGlobal("fetch", request);
    await renderInApp(createElement(Probe), { stored: stored("5") });
    await pass(1);
    const searches = request.mock.calls.length;
    const before = shownKeys.length;
    expect(before).toBeGreaterThan(0);

    await pass(60);

    expect(shownKeys.length - before).toBe(12);
    expect(request).toHaveBeenCalledTimes(searches);
  });

  test("does nothing when there is no way forward", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => ({ results: [result("anna")] }),
    }));
    await renderInApp(createElement(Probe), { stored: stored("5") });
    await pass(1);
    expect(screen.getByText("cannot")).toBeTruthy();
    const before = shownKeys.length;

    await pass(30);

    expect(shownKeys.length).toBe(before);
  });
});

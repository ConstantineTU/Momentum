import { settings } from "@momentum/core";
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { Greeting } from "../greeting/Greeting.tsx";
import { Clock, Today } from "./Clock.tsx";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 23, 59, 58, 400));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("the time and the date change together at midnight", async () => {
  await renderInApp(
    <>
      <Clock />
      <Today />
    </>,
  );
  screen.getByText("23:59");
  screen.getByText("Monday, December 14");

  // Midnight is 1.6 seconds away, so a timer that started with the page and not
  // with the second would still be waiting.
  await act(() => vi.advanceTimersByTimeAsync(1600));

  screen.getByText("00:00");
  screen.getByText("Tuesday, December 15");
});

test("one timer serves the whole page, whatever language it goes through", async () => {
  const { settings: store } = await renderInApp(
    <>
      <Clock />
      <Today />
      <Greeting />
    </>,
  );

  for (const language of ["ru", "en", "ru"] as const) {
    await act(() => store.save(settings.language, language));
  }

  screen.getByText("Понедельник, 14 декабря");
  expect(vi.getTimerCount()).toBe(1);

  cleanup();
  expect(vi.getTimerCount()).toBe(0);
});

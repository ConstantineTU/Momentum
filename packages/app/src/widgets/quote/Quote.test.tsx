import { settings } from "@momentum/core";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { Quote } from "./Quote.tsx";

const anotherQuote = () => screen.getByRole("button");
/** What screen readers get. */
const wholeText = () =>
  screen.getByRole("blockquote").firstElementChild!.textContent;
/** What has been typed on the page so far. */
const typedText = () =>
  document.querySelector("[aria-hidden] > :first-child")!.textContent;
const wait = (duration: number) =>
  act(() => vi.advanceTimersByTimeAsync(duration));
/** Longer than it takes to type the longest quote. */
const untilTyped = () => wait(20_000);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("a letter appears every 50 to 70 ms", async () => {
  await renderInApp(<Quote />);
  expect(typedText()).toBe("");

  await wait(49);
  expect(typedText()).toBe("");

  await wait(21);
  expect(typedText()).toHaveLength(1);

  await wait(630);
  expect(typedText().length).toBeGreaterThanOrEqual(10);
  expect(typedText().length).toBeLessThanOrEqual(14);
  expect(wholeText().startsWith(typedText())).toBe(true);

  await untilTyped();
  expect(typedText()).toBe(wholeText());
});

test("screen readers get the whole quote before it is typed, and only once", async () => {
  await renderInApp(<Quote />);

  const figure = screen.getByRole("figure");
  expect(wholeText()).toMatch(/^“.{20,}”$/);
  expect(figure.querySelector("figcaption")!.textContent).not.toBe("");
  // Nothing around announces the letters as they come.
  expect(figure.closest("[aria-live], [role=status]")).toBeNull();
  expect(figure.querySelector("[aria-live], [role=status]")).toBeNull();
});

test("the button waits until the quote is typed and then brings another one", async () => {
  await renderInApp(<Quote />);
  const first = wholeText();
  await wait(500);

  fireEvent.click(anotherQuote());
  expect(wholeText()).toBe(first);
  expect(typedText()).not.toBe("");

  await untilTyped();
  fireEvent.click(anotherQuote());
  expect(wholeText()).not.toBe(first);
  expect(typedText()).toBe("");
});

test("a new language stops the typing and starts a quote of its own", async () => {
  const { settings: store } = await renderInApp(<Quote />);
  await wait(500);

  await act(() => store.save(settings.language, "ru"));
  expect(wholeText()).toMatch(/^«.*[а-я].*»$/i);
  expect(typedText()).toBe("");
  // Only the new quote is being typed.
  expect(vi.getTimerCount()).toBe(1);

  await untilTyped();
  expect(typedText()).toBe(wholeText());
  expect(vi.getTimerCount()).toBe(0);
});

test("with reduced motion the whole quote is there at once", async () => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: query === "(prefers-reduced-motion: reduce)",
      }) as MediaQueryList,
  );
  await renderInApp(<Quote />);

  expect(typedText()).toBe(wholeText());
  expect(vi.getTimerCount()).toBe(0);
});

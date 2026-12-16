import { settings, type StoragePort } from "@momentum/core";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderInApp } from "../../testing/render-in-app.tsx";
import { Greeting } from "./Greeting.tsx";

const inRussian = { [settings.language.key]: { schema: 1, data: "ru" } };
const nameRecord = (name: string) => ({
  [settings.name.key]: { schema: 1, data: name },
});

const field = () => screen.getByRole<HTMLInputElement>("textbox");
const storedRecords = (storage: StoragePort) =>
  storage.sync.read([settings.name.key]);
const startTyping = () =>
  userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

beforeEach(() => {
  // Typing needs a clock that runs.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 14, 11, 58));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("the greeting changes by itself when the next part of the day begins", async () => {
  await renderInApp(<Greeting />);
  screen.getByText("Good morning,");

  await act(() => vi.advanceTimersByTimeAsync(120_000));

  screen.getByText("Good afternoon,");
});

test("Enter keeps the name without the spaces around it", async () => {
  vi.setSystemTime(new Date(2026, 11, 14, 13, 0));
  const { storage } = await renderInApp(<Greeting />, { stored: inRussian });
  const user = startTyping();

  await user.type(field(), "  Анна  {Enter}");

  screen.getByText("Добрый день,");
  expect(field().value).toBe("Анна");
  expect(document.activeElement).not.toBe(field());
  expect(await storedRecords(storage)).toEqual(nameRecord("Анна"));
});

test("a name is stored when the field is left, and not before", async () => {
  const { storage } = await renderInApp(<Greeting />);
  const user = startTyping();

  await user.type(field(), "Anna");
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(await storedRecords(storage)).toEqual({});

  await user.tab();
  expect(await storedRecords(storage)).toEqual(nameRecord("Anna"));
});

test("the field takes no more than 40 characters", async () => {
  await renderInApp(<Greeting />);

  await startTyping().type(field(), "a".repeat(41));

  expect(field().value).toBe("a".repeat(40));
});

test("an erased name leaves the placeholder and nothing in the storage", async () => {
  const { storage } = await renderInApp(<Greeting />, {
    stored: nameRecord("Anna"),
  });
  const user = startTyping();
  expect(field().value).toBe("Anna");

  await user.clear(field());
  await user.keyboard(" {Enter}");

  expect(field().value).toBe("");
  expect(field().placeholder).toBe("[Enter name]");
  expect(await storedRecords(storage)).toEqual({});
});

test("a name from another tab shows up, but never over what is being typed", async () => {
  const { storage } = await renderInApp(<Greeting />);
  await act(() => storage.sync.write(nameRecord("Anna")));
  expect(field().value).toBe("Anna");

  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value: "Maria" } });
  await act(() => storage.sync.write(nameRecord("Olga")));

  expect(field().value).toBe("Maria");
});

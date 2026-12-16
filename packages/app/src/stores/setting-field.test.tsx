import { settings, type StoragePort } from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Panel } from "../panels/PanelHost.tsx";
import { renderInApp } from "../testing/render-in-app.tsx";
import { useSettingField } from "./setting-field.ts";

const { openverseTags } = settings;

function TagsField() {
  return <input aria-label="Tags" {...useSettingField(openverseTags, 500)} />;
}

const field = () => screen.getByRole<HTMLInputElement>("textbox");
const storedTags = async (storage: StoragePort) =>
  (await storage.sync.read([openverseTags.key]))[openverseTags.key];
const tagsRecord = (data: string) => ({
  [openverseTags.key]: { schema: 1, data },
});

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("text is stored once, half a second after the last key", async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const memory = createMemoryStorage();
  const write = vi.fn(memory.sync.write);
  await renderInApp(<TagsField />, {
    storage: { ...memory, sync: { ...memory.sync, write } },
  });

  await user.type(field(), "for");
  await act(() => vi.advanceTimersByTimeAsync(400));
  await user.type(field(), "est");
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(write).not.toHaveBeenCalled();

  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(write.mock.calls).toEqual([[tagsRecord("forest")]]);
});

test("closing the panel right after typing keeps the text", async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const { storage } = await renderInApp(
    <Panel title="Settings" side="left">
      <TagsField />
    </Panel>,
  );
  await user.click(screen.getByRole("button", { name: "Settings" }));
  await user.type(field(), "sea");
  await user.keyboard("{Escape}");

  expect(screen.queryByRole("textbox")).toBeNull();
  expect(await storedTags(storage)).toEqual({ schema: 1, data: "sea" });
});

test("closing the page right after typing keeps the text", async () => {
  const { storage } = await renderInApp(<TagsField />);
  fireEvent.change(field(), { target: { value: "sea" } });
  await act(async () => {
    window.dispatchEvent(new Event("pagehide"));
  });

  expect(await storedTags(storage)).toEqual({ schema: 1, data: "sea" });
});

test("looking into the field writes nothing", async () => {
  const { storage } = await renderInApp(<TagsField />);
  fireEvent.focus(field());
  fireEvent.blur(field());
  await act(() => vi.advanceTimersByTimeAsync(1000));

  expect(await storedTags(storage)).toBeUndefined();
});

test("a change from another tab waits until the field is left", async () => {
  const { storage } = await renderInApp(<TagsField />, {
    stored: tagsRecord("forest"),
  });
  fireEvent.focus(field());
  await act(() => storage.sync.write(tagsRecord("sea")));
  expect(field().value).toBe("forest");

  fireEvent.blur(field());
  expect(field().value).toBe("sea");
});

test("text the user has typed wins over a change from another tab", async () => {
  const { storage } = await renderInApp(<TagsField />);
  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value: "forest" } });
  await act(() => storage.sync.write(tagsRecord("sea")));
  await act(async () => {
    fireEvent.blur(field());
  });

  expect(field().value).toBe("forest");
  expect(await storedTags(storage)).toEqual({ schema: 1, data: "forest" });
});

test("a refused write brings the previous text back", async () => {
  const memory = createMemoryStorage();
  await memory.sync.write(tagsRecord("forest"));
  const write = () => Promise.reject(new Error("Quota exceeded"));
  await renderInApp(<TagsField />, {
    storage: { ...memory, sync: { ...memory.sync, write } },
  });
  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value: "sea" } });
  await act(async () => {
    fireEvent.blur(field());
  });

  expect(field().value).toBe("forest");
});

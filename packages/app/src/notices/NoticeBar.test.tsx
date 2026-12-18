import {
  localRecords,
  settingRecords,
  settings,
  widgetVisibility,
} from "@momentum/core";
import { createMemoryStorage } from "@momentum/core/testing";
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import english from "../i18n/en.json" with { type: "json" };
import { renderInApp } from "../testing/render-in-app.tsx";
import { createTestFiles } from "../testing/test-files.ts";
import { dataName, NoticeBar } from "./NoticeBar.tsx";

afterEach(cleanup);

const messages = () =>
  screen.queryAllByRole("listitem").map((item) => item.textContent);
const newerLanguage = { [settings.language.key]: { schema: 2, data: "?" } };
const brokenName = { [settings.name.key]: { schema: 1, data: 5 } };

test("the bar is there and empty while all is well", async () => {
  await renderInApp(<NoticeBar />);

  expect(screen.getByRole("status").childNodes).toHaveLength(0);
});

test("settings of a newer version are reported and stay as they are", async () => {
  const { storage, settings: store } = await renderInApp(<NoticeBar />, {
    stored: newerLanguage,
  });
  expect(messages()).toEqual([english.notices.readOnly.settings]);

  await act(() => store.save(widgetVisibility.time, false));

  expect(messages()).toEqual([english.notices.readOnly.settings]);
  expect(await storage.sync.list("")).toEqual(newerLanguage);
});

test("a page that is too old for the photos has to be reloaded", async () => {
  await renderInApp(<NoticeBar />, { files: createTestFiles("outdated") });

  expect(messages()).toEqual([english.notices.outdatedFiles]);
});

describe("a record that cannot be read", () => {
  test("is named once, in the tab that kept the copy", async () => {
    const storage = createMemoryStorage();
    await renderInApp(<NoticeBar />, { storage, stored: brokenName });
    expect(messages()).toEqual([
      "Could not be read: your name. A copy is kept, and the default is used for now.",
    ]);

    cleanup();
    await renderInApp(<NoticeBar />, { storage });
    expect(messages()).toEqual([]);
  });

  test("is named only until the user replaces it", async () => {
    const { settings: store } = await renderInApp(<NoticeBar />, {
      stored: brokenName,
    });
    expect(messages()).toHaveLength(1);

    await act(() => store.save(settings.name, "Ada"));
    expect(messages()).toEqual([]);
  });

  test("comes after the notice about a newer version", async () => {
    await renderInApp(<NoticeBar />, {
      stored: { ...newerLanguage, ...brokenName },
    });

    expect(messages()).toEqual([
      english.notices.readOnly.settings,
      expect.stringContaining("your name"),
    ]);
  });
});

test("a refused write is named until the next one succeeds", async () => {
  const memory = createMemoryStorage();
  let full = true;
  const { settings: store } = await renderInApp(<NoticeBar />, {
    storage: {
      ...memory,
      sync: {
        ...memory.sync,
        write: (entries) =>
          full
            ? Promise.reject(new Error("Quota exceeded"))
            : memory.sync.write(entries),
      },
    },
  });
  await act(() => store.save(settings.name, "Ada"));
  await act(() => store.save(widgetVisibility.time, false));
  await act(() => store.save(widgetVisibility.date, false));
  expect(messages()).toEqual([
    "Not saved: your name and visible widgets. The previous value is back.",
  ]);

  full = false;
  await act(() => store.save(settings.name, "Ada"));
  await act(() => store.save(widgetVisibility.time, false));
  await act(() => store.save(widgetVisibility.date, false));
  expect(messages()).toEqual([]);
});

test("the notice of the page comes last, in a frame of its own", async () => {
  await renderInApp(<NoticeBar notice={<b>This is a demo</b>} />, {
    stored: newerLanguage,
  });

  expect(messages()).toEqual([english.notices.readOnly.settings]);
  expect(screen.getByRole("status").textContent).toBe(
    `${english.notices.readOnly.settings}This is a demo`,
  );
});

test("a notice of the page that draws nothing leaves the bar empty", async () => {
  const Closed = () => null;
  await renderInApp(<NoticeBar notice={<Closed />} />);

  expect(screen.getByRole("status").innerHTML).toBe("");
});

test("the data of this device has notices of its own, after the settings", async () => {
  await renderInApp(<NoticeBar />, {
    stored: newerLanguage,
    storedLocally: {
      "todos/newer": { schema: 2, data: "?" },
      "todos/broken": { schema: 1, data: "Buy milk" },
    },
  });

  expect(messages()).toEqual([
    english.notices.readOnly.settings,
    english.notices.readOnly.localData,
    "Some of your data could not be read: tasks. A copy is kept.",
  ]);
});

test.each([
  ...settingRecords.map(({ key }) => key),
  ...localRecords.map((record) =>
    "key" in record ? record.key : `${record.prefix}some-id`,
  ),
])("%s has a name for the notices", (key) => {
  expect(Object.keys(english.data)).toContain(dataName(key));
});

import { expect, test } from "vitest";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import { settingRecords, settings } from "./settings.ts";
import { createRecordStore } from "./store.ts";

test.each(settingRecords)(
  "the fallback of $key passes its schema",
  (record) => {
    expect(record.data.safeParse(record.fallback).success).toBe(true);
  },
);

test.each([
  { text: "a name", record: settings.name, length: 40, saved: true },
  { text: "a name", record: settings.name, length: 41, saved: false },
  { text: "tags", record: settings.openverseTags, length: 200, saved: true },
  { text: "tags", record: settings.openverseTags, length: 201, saved: false },
])("$text of $length characters: saved is $saved", async (sample) => {
  const { record, length, saved } = sample;
  const port = createMemoryStorage();
  const store = createRecordStore({
    area: port.sync,
    backup: port.local,
    records: settingRecords,
  });
  await store.load();
  const text = "a".repeat(length);

  expect(await store.save(record, text)).toBe(saved);
  expect(await port.sync.list("")).toEqual(
    saved ? { [record.key]: { schema: 1, data: text } } : {},
  );
});

test("the display settings start with the motion on and auto-change off", () => {
  expect(settings.photoMotion.fallback).toBe(true);
  expect(settings.autoChange.fallback).toBe("off");
});

test.each(["off", "5", "15", "60"])(
  "auto-change %s is saved",
  async (value) => {
    const port = createMemoryStorage();
    const store = createRecordStore({
      area: port.sync,
      backup: port.local,
      records: settingRecords,
    });
    await store.load();

    expect(await store.save(settings.autoChange, value)).toBe(true);
    expect(await port.sync.list("")).toEqual({
      [settings.autoChange.key]: { schema: 1, data: value },
    });
  },
);

test("auto-change takes none of the other intervals", async () => {
  const port = createMemoryStorage();
  const store = createRecordStore({
    area: port.sync,
    backup: port.local,
    records: settingRecords,
  });
  await store.load();

  expect(await store.save(settings.autoChange, "10")).toBe(false);
});

import {
  createRecordStore,
  recordValue,
  settings,
  type StorageArea,
  type StoragePort,
} from "@momentum/core";
import { describeStorageContract } from "@momentum/core/testing";
import { beforeEach, expect, test, vi } from "vitest";
import { createWebStorage } from "./web-storage.ts";

/** What the browser tells the other tabs about a change. */
const reportToTabs = (key: string | null) =>
  window.dispatchEvent(
    new StorageEvent("storage", { key, storageArea: localStorage }),
  );

const openSettings = async () => {
  const storage = createWebStorage();
  const store = createRecordStore({
    area: storage.sync,
    backup: storage.local,
    records: [settings.name],
  });
  await store.load();
  return store;
};

beforeEach(() => localStorage.clear());

/**
 * A tab whose changes reach the window, as they reach the other tabs. Both tabs
 * of a test share one window, where the browser itself reports nothing.
 */
const openReportingTab = (): StoragePort => {
  const reporting = (name: "sync" | "local"): StorageArea => {
    const area = createWebStorage()[name];
    const report = (keys: readonly string[]) =>
      keys.forEach((key) => reportToTabs(`momentum:v1:${name}:${key}`));
    return {
      ...area,
      write: (entries) =>
        area.write(entries).then(() => report(Object.keys(entries))),
      remove: (keys) => area.remove(keys).then(() => report(keys)),
    };
  };
  return { sync: reporting("sync"), local: reporting("local") };
};

describeStorageContract("the web storage", () => [
  openReportingTab(),
  openReportingTab(),
]);

test("the keys of the 2021 version on the same address are left alone", async () => {
  const legacy = { name: "Ada", isRussian: "true", todoItems0: "Buy milk" };
  for (const [key, value] of Object.entries(legacy)) {
    localStorage.setItem(key, value);
  }
  const storage = createWebStorage();

  expect(await storage.sync.read(["name"])).toEqual({});
  expect(await storage.sync.list("")).toEqual({});
  expect(await storage.local.list("")).toEqual({});

  await storage.sync.write({ name: "Grace" });
  await storage.sync.remove(["name", "isRussian"]);
  expect({ ...localStorage }).toEqual(legacy);
});

test("a change of a foreign key is not reported", () => {
  const listener = vi.fn();
  createWebStorage().sync.subscribe(listener);
  localStorage.setItem("name", "Ada");
  reportToTabs("name");

  expect(listener).not.toHaveBeenCalled();
});

test("a wiped storage brings every fallback back", async () => {
  const store = await openSettings();
  await store.save(settings.name, "Ada");
  localStorage.clear();
  reportToTabs(null);

  await vi.waitFor(() =>
    expect(recordValue(store.getState(), settings.name)).toBe(""),
  );
});

test("text that is not JSON is set aside as a broken record", async () => {
  localStorage.setItem("momentum:v1:sync:settings/name", "{broken");
  const store = await openSettings();

  expect(recordValue(store.getState(), settings.name)).toBe("");
  expect(store.getState().setAside).toEqual([settings.name.key]);
  expect(
    await createWebStorage().local.read([`backup/${settings.name.key}`]),
  ).toEqual({ [`backup/${settings.name.key}`]: "{broken" });
});

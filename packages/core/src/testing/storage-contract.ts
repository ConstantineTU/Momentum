import { describe, expect, test, vi } from "vitest";
import type { StorageChange, StoragePort } from "../ports/storage.ts";
import {
  createRecordStore,
  recordValue,
  type SingleRecord,
} from "../storage/store.ts";
import { z } from "../zod.ts";

const title: SingleRecord<string> = {
  key: "contract/title",
  fallback: "untitled",
  data: z.string(),
  migrations: [],
};
const size: SingleRecord<number> = {
  key: "contract/size",
  fallback: 0,
  data: z.number(),
  migrations: [],
};

const openStore = async (port: StoragePort) => {
  const store = createRecordStore({
    area: port.sync,
    backup: port.local,
    records: [title, size],
  });
  await store.load();
  return store;
};

/**
 * What every storage adapter has to do. `openTabs` returns two ports on the same
 * empty storage, as two open tabs would have them.
 */
export function describeStorageContract(
  adapter: string,
  openTabs: () => readonly [StoragePort, StoragePort],
): void {
  describe(`storage contract of ${adapter}`, () => {
    test("finds a written entry by its key and by its prefix", async () => {
      const [{ local }] = openTabs();
      await local.write({ "item/1": "one", "item/2": { deep: [2] }, other: 3 });

      expect(await local.read(["item/1", "item/3"])).toEqual({
        "item/1": "one",
      });
      expect(await local.list("item/")).toEqual({
        "item/1": "one",
        "item/2": { deep: [2] },
      });

      await local.remove(["item/1"]);
      expect(await local.list("item/")).toEqual({ "item/2": { deep: [2] } });
    });

    test("keeps the two areas apart", async () => {
      const [writer, reader] = openTabs();
      const changes: StorageChange[] = [];
      reader.sync.subscribe((change) => changes.push(change));
      await writer.local.write({ shared: "local" });
      await writer.sync.write({ shared: "sync" });

      await vi.waitFor(() => expect(changes).toEqual([{ shared: "sync" }]));
      expect(await writer.local.list("")).toEqual({ shared: "local" });
    });

    test("stops reporting once the subscription ends", async () => {
      const [writer, reader] = openTabs();
      const ended = vi.fn();
      const active = vi.fn();
      reader.sync.subscribe(ended)();
      reader.sync.subscribe(active);
      await writer.sync.write({ shared: 1 });

      await vi.waitFor(() => expect(active).toHaveBeenCalled());
      expect(ended).not.toHaveBeenCalled();
    });

    test("shows a save once in its own tab and passes it to the other", async () => {
      const [writer, reader] = openTabs();
      const store = await openStore(writer);
      const otherStore = await openStore(reader);
      const shown: string[] = [];
      store.subscribe(() => shown.push(recordValue(store.getState(), title)));
      await store.save(title, "new");

      await vi.waitFor(() =>
        expect(recordValue(otherStore.getState(), title)).toBe("new"),
      );
      expect(shown).toEqual(["new"]);
    });

    test("brings the fallback back when another tab removes the record", async () => {
      const [writer, reader] = openTabs();
      const store = await openStore(reader);
      await store.save(title, "new");
      await writer.sync.remove([title.key]);

      await vi.waitFor(() =>
        expect(recordValue(store.getState(), title)).toBe("untitled"),
      );
    });

    test("passes on every key of a change", async () => {
      const [writer, reader] = openTabs();
      const store = await openStore(reader);
      await writer.sync.write({
        [title.key]: { schema: 1, data: "new" },
        [size.key]: { schema: 1, data: 3 },
      });

      await vi.waitFor(() => {
        expect(recordValue(store.getState(), title)).toBe("new");
        expect(recordValue(store.getState(), size)).toBe(3);
      });
    });
  });
}

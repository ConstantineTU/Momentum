import { describe, expect, test, vi } from "vitest";
import type { StorageArea, StoragePort } from "../ports/storage.ts";
import { createMemoryStorage } from "../testing/memory-storage.ts";
import { z } from "../zod.ts";
import {
  collectionItems,
  createRecordStore,
  recordValue,
  type RecordCollection,
  type SingleRecord,
} from "./store.ts";

// Schema 1 kept the name in an object, schema 2 keeps it as text.
const nameRecord: SingleRecord<string> = {
  key: "settings/name",
  fallback: "friend",
  data: z.string().max(10),
  migrations: [(data) => z.object({ text: z.string() }).parse(data).text],
};
const soundRecord: SingleRecord<boolean> = {
  key: "settings/sound",
  fallback: true,
  data: z.boolean(),
  migrations: [],
};
const notes: RecordCollection<string> = {
  prefix: "notes/",
  data: z.string(),
  migrations: [],
};

const nameKey = nameRecord.key;
const backupKey = `backup/${nameKey}`;

const createStore = (port: StoragePort, area: StorageArea = port.sync) =>
  createRecordStore({
    area,
    backup: port.local,
    records: [nameRecord, soundRecord, notes],
  });

const openTab = async (port: StoragePort, area?: StorageArea) => {
  const store = createStore(port, area);
  await store.load();
  return store;
};

/** Both ways a record reaches a tab: it was there, or another tab wrote it. */
const arrivals = [
  {
    arrival: "found on load",
    receive: async (port: StoragePort, raw: unknown) => {
      await port.sync.write({ [nameKey]: raw });
      return openTab(port);
    },
  },
  {
    arrival: "changed by another tab",
    receive: async (port: StoragePort, raw: unknown) => {
      const store = await openTab(port);
      await store.save(nameRecord, "Before");
      await port.sync.write({ [nameKey]: raw });
      return store;
    },
  },
];

describe.each(arrivals)("a record $arrival", ({ receive }) => {
  test("of the current schema is used as it is", async () => {
    const port = createMemoryStorage();
    const store = await receive(port, { schema: 2, data: "Ada" });

    expect(recordValue(store.getState(), nameRecord)).toBe("Ada");
    expect(store.getState().setAside).toEqual([]);
  });

  test("of an old schema is migrated and rewritten only by the next save", async () => {
    const port = createMemoryStorage();
    const stored = { schema: 1, data: { text: "Ada" } };
    const store = await receive(port, stored);

    expect(recordValue(store.getState(), nameRecord)).toBe("Ada");
    expect(await port.sync.list("")).toEqual({ [nameKey]: stored });

    expect(await store.save(nameRecord, "Grace")).toBe(true);
    expect(await port.sync.list("")).toEqual({
      [nameKey]: { schema: 2, data: "Grace" },
    });
  });

  test("of a newer schema makes the whole area read-only", async () => {
    const port = createMemoryStorage();
    const stored = { schema: 3, data: ["Ada"] };
    const store = await receive(port, stored);

    expect(recordValue(store.getState(), nameRecord)).toBe("friend");
    expect(store.getState().readOnly).toBe(true);

    expect(await store.save(nameRecord, "Grace")).toBe(false);
    const saving = store.save(soundRecord, false);
    expect(recordValue(store.getState(), soundRecord)).toBe(true);
    expect(await saving).toBe(false);
    expect(await port.sync.list("")).toEqual({ [nameKey]: stored });
    expect(await port.local.list("")).toEqual({});

    await port.sync.remove([nameKey]);
    expect(store.getState().readOnly).toBe(false);
    expect(await store.save(nameRecord, "Grace")).toBe(true);
  });

  test.each([
    ["that fails its schema", { schema: 2, data: "Longer than ten" }],
    ["whose migration throws", { schema: 1, data: "Ada" }],
  ])("%s is copied aside once and stays in place", async (_, stored) => {
    const port = createMemoryStorage();
    const store = await receive(port, stored);

    expect(recordValue(store.getState(), nameRecord)).toBe("friend");
    await vi.waitFor(() =>
      expect(store.getState().setAside).toEqual([nameKey]),
    );
    expect(await port.local.list("")).toEqual({ [backupKey]: stored });
    expect(await port.sync.list("")).toEqual({ [nameKey]: stored });

    const laterTab = await openTab(port);
    expect(recordValue(laterTab.getState(), nameRecord)).toBe("friend");
    expect(laterTab.getState().setAside).toEqual([]);

    expect(await store.save(nameRecord, "Grace")).toBe(true);
    expect(await port.sync.list("")).toEqual({
      [nameKey]: { schema: 2, data: "Grace" },
    });
    expect(await port.local.list("")).toEqual({ [backupKey]: stored });
    expect(store.getState().setAside).toEqual([]);
  });
});

describe("a tab", () => {
  test("uses the fallback for an empty storage and writes nothing", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port);

    expect(recordValue(store.getState(), nameRecord)).toBe("friend");
    expect(await port.sync.list("")).toEqual({});
    expect(await port.local.list("")).toEqual({});
  });

  test("returns to the fallback when another tab removes the record", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port);
    await store.save(nameRecord, "Ada");
    await port.sync.remove([nameKey]);

    expect(recordValue(store.getState(), nameRecord)).toBe("friend");
    expect(await port.sync.list("")).toEqual({});
  });

  test("returns to the fallback when the record is reset", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port);
    await store.save(nameRecord, "Ada");

    expect(await store.reset(nameRecord)).toBe(true);
    expect(recordValue(store.getState(), nameRecord)).toBe("friend");
    expect(await port.sync.list("")).toEqual({});
  });

  test("keeps a change that another tab makes while the area is being read", async () => {
    const port = createMemoryStorage();
    const note = (text: string) => ({ "notes/one": { schema: 1, data: text } });
    await port.sync.write(note("old"));
    // Each answer waits for the test. With several requests the note could be
    // out of date by the time the last answer comes.
    const deliveries: (() => void)[] = [];
    const answerLate = async <Answer>(answer: Promise<Answer>) => {
      const found = await answer;
      await new Promise<void>((resolve) => deliveries.push(resolve));
      return found;
    };
    const everythingReacts = async () => {
      for (let turn = 0; turn < 20; turn += 1) await null;
    };
    const store = createStore(port, {
      ...port.sync,
      read: (keys) => answerLate(port.sync.read(keys)),
      list: (prefix) => answerLate(port.sync.list(prefix)),
    });

    const loading = store.load();
    await everythingReacts();
    deliveries.shift()!();
    await everythingReacts();
    await port.sync.write(note("new"));
    for (const deliver of deliveries) deliver();
    await loading;

    expect([...collectionItems(store.getState(), notes).values()]).toEqual([
      "new",
    ]);
  });

  test("copies a broken record aside even when an older copy differs", async () => {
    const port = createMemoryStorage();
    await port.local.write({ [backupKey]: "first" });
    await port.sync.write({ [nameKey]: "second" });
    const store = await openTab(port);

    expect(store.getState().setAside).toEqual([nameKey]);
    expect(await port.local.list("")).toEqual({ [backupKey]: "second" });
  });

  test("refuses data that fails the schema", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port);

    expect(await store.save(nameRecord, "Longer than ten")).toBe(false);
    expect(recordValue(store.getState(), nameRecord)).toBe("friend");
    expect(store.getState().unsaved).toEqual([nameKey]);
    expect(await port.sync.list("")).toEqual({});
  });

  test("shows a save at once and takes it back when the storage refuses it", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port, {
      ...port.sync,
      write: () => Promise.reject(new Error("Quota exceeded")),
    });

    const saving = store.save(nameRecord, "Ada");
    expect(recordValue(store.getState(), nameRecord)).toBe("Ada");

    expect(await saving).toBe(false);
    expect(recordValue(store.getState(), nameRecord)).toBe("friend");
    expect(store.getState().unsaved).toEqual([nameKey]);
  });

  test("forgets a refused save once the next one succeeds", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port);
    await store.save(nameRecord, "Ada");
    await store.save(nameRecord, "Longer than ten");
    await store.save(nameRecord, "Ada");

    expect(store.getState().unsaved).toEqual([]);
  });

  test("forgets a refused item once another one of its collection is saved", async () => {
    const port = createMemoryStorage();
    const write = vi.fn(port.sync.write);
    write.mockRejectedValueOnce(new Error("Quota exceeded"));
    const store = await openTab(port, { ...port.sync, write });
    await store.saveItem(notes, "refused", "Buy milk");
    await store.save(soundRecord, false);
    expect(store.getState().unsaved).toEqual(["notes/refused"]);

    // A new try gets an ID of its own.
    await store.saveItem(notes, "next try", "Buy milk");
    expect(store.getState().unsaved).toEqual([]);
  });

  test("keeps showing its latest save while earlier ones are reported back", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port);
    const shown: string[] = [];
    store.subscribe(() =>
      shown.push(recordValue(store.getState(), nameRecord)),
    );

    await Promise.all([
      store.save(nameRecord, "first"),
      store.save(nameRecord, "second"),
    ]);

    expect(shown).toEqual(["first", "second"]);
  });

  test("shows what another tab wrote after its own save is refused", async () => {
    const port = createMemoryStorage();
    const refusal = Promise.withResolvers<void>();
    const store = await openTab(port, {
      ...port.sync,
      write: () => refusal.promise,
    });

    const saving = store.save(nameRecord, "Ada");
    await port.sync.write({ [nameKey]: { schema: 2, data: "Grace" } });
    expect(recordValue(store.getState(), nameRecord)).toBe("Ada");
    refusal.reject(new Error("Quota exceeded"));
    await saving;

    expect(recordValue(store.getState(), nameRecord)).toBe("Grace");
  });

  test("keeps a later change of another tab when its own save ends last", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port, {
      ...port.sync,
      write: async (entries) => {
        await port.sync.write(entries);
        await port.sync.write({ [nameKey]: { schema: 2, data: "Grace" } });
      },
    });
    await store.save(nameRecord, "Ada");

    expect(recordValue(store.getState(), nameRecord)).toBe("Grace");
  });

  test("shows its saves on a platform that does not report them back", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port, {
      ...port.sync,
      subscribe: () => () => {},
    });

    await Promise.all([
      store.save(nameRecord, "first"),
      store.save(nameRecord, "second"),
    ]);

    expect(recordValue(store.getState(), nameRecord)).toBe("second");
  });

  test("does not replace a broken record while its copy cannot be made", async () => {
    const port = createMemoryStorage();
    await port.sync.write({ [nameKey]: "broken" });
    const fullDisk = {
      ...port.local,
      write: () => Promise.reject(new Error("Disk full")),
    };
    const store = await openTab({ sync: port.sync, local: fullDisk });

    expect(await store.save(nameRecord, "Ada")).toBe(false);
    expect(await port.sync.list("")).toEqual({ [nameKey]: "broken" });
    expect(store.getState().unsaved).toEqual([nameKey]);
  });

  test("sends a save without reading first, as its page may be closing", async () => {
    const port = createMemoryStorage();
    const read = vi.fn(port.sync.read);
    const store = await openTab(port, { ...port.sync, read });
    read.mockReturnValue(new Promise(() => {}));

    void store.save(nameRecord, "Ada");

    await vi.waitFor(async () =>
      expect(await port.sync.list("")).toEqual({
        [nameKey]: { schema: 2, data: "Ada" },
      }),
    );
  });

  test("does not replace a newer record that arrives during a save", async () => {
    const port = createMemoryStorage();
    await port.sync.write({ [nameKey]: "broken" });
    const local = { ...port.local };
    const store = await openTab({ sync: port.sync, local });
    const newer = { [nameKey]: { schema: 3, data: ["Ada"] } };
    // A save over a broken record first looks for its copy.
    vi.spyOn(local, "read").mockImplementationOnce(async (keys) => {
      await port.sync.write(newer);
      return port.local.read(keys);
    });

    expect(await store.save(nameRecord, "Grace")).toBe(false);
    expect(await port.sync.list("")).toEqual(newer);
  });

  test("names its problems only until another tab replaces the records", async () => {
    const port = createMemoryStorage();
    await port.sync.write({ [nameKey]: "broken" });
    const store = await openTab(port, {
      ...port.sync,
      write: () => Promise.reject(new Error("Quota exceeded")),
    });
    await store.save(soundRecord, false);
    expect(store.getState().setAside).toEqual([nameKey]);
    expect(store.getState().unsaved).toEqual([soundRecord.key]);

    await port.sync.write({
      [nameKey]: { schema: 2, data: "Grace" },
      [soundRecord.key]: { schema: 1, data: false },
    });
    expect(store.getState().setAside).toEqual([]);
    expect(store.getState().unsaved).toEqual([]);
  });

  test("hides removed items at once and brings them back when the storage refuses", async () => {
    const port = createMemoryStorage();
    const store = await openTab(port, {
      ...port.sync,
      remove: () => Promise.reject(new Error("Disk error")),
    });
    await store.saveItem(notes, "one", "Buy milk");

    const removing = store.removeItems(notes, ["one"]);
    expect([...collectionItems(store.getState(), notes)]).toEqual([]);

    expect(await removing).toBe(false);
    expect([...collectionItems(store.getState(), notes)]).toEqual([
      ["one", "Buy milk"],
    ]);
    expect(store.getState().unsaved).toEqual(["notes/one"]);
  });

  test("keeps the object of a record that is stored again unchanged", async () => {
    const placeRecord: SingleRecord<{ city: string }> = {
      key: "settings/place",
      fallback: { city: "" },
      data: z.object({ city: z.string() }),
      migrations: [],
    };
    const port = createMemoryStorage();
    const store = createRecordStore({
      area: port.sync,
      backup: port.local,
      records: [placeRecord, soundRecord],
    });
    await store.load();
    const stored = { schema: 1, data: { city: "Minsk" } };
    await port.sync.write({ [placeRecord.key]: stored });
    const before = recordValue(store.getState(), placeRecord);

    await port.sync.write({ [placeRecord.key]: stored });
    await store.save(soundRecord, false);

    // A new object would redraw everything that shows the place.
    expect(recordValue(store.getState(), placeRecord)).toBe(before);
  });

  test("reads everything again after the area was wiped from outside", async () => {
    const port = createMemoryStorage();
    const wipes = new Set<() => void>();
    const store = await openTab(port, {
      ...port.sync,
      subscribe: (listener) => {
        const report = () => listener("everything");
        wipes.add(report);
        return () => wipes.delete(report);
      },
    });
    await store.save(nameRecord, "Ada");
    await store.saveItem(notes, "one", "Buy milk");
    await port.sync.remove([nameKey, "notes/one"]);
    await port.sync.write({ "notes/two": { schema: 1, data: "Call home" } });
    for (const report of wipes) report();

    await vi.waitFor(() =>
      expect(recordValue(store.getState(), nameRecord)).toBe("friend"),
    );
    expect([...collectionItems(store.getState(), notes)]).toEqual([
      ["two", "Call home"],
    ]);
  });
});

describe("a tab that could not read the area when it opened", () => {
  const openTabBlind = async (port: StoragePort, list: StorageArea["list"]) => {
    const store = createStore(port, { ...port.sync, list });
    await expect(store.load()).rejects.toThrow("Not ready");
    return store;
  };
  const failure = new Error("Not ready");
  const failingOnce = ({ sync }: StoragePort) =>
    vi.fn(sync.list).mockRejectedValueOnce(failure);

  test("finds what is stored there with its first save", async () => {
    const port = createMemoryStorage();
    await port.sync.write({ [soundRecord.key]: { schema: 1, data: false } });
    const store = await openTabBlind(port, failingOnce(port));
    expect(store.getState().loaded).toBe(false);
    expect(recordValue(store.getState(), soundRecord)).toBe(true);

    expect(await store.save(nameRecord, "Ada")).toBe(true);
    expect(store.getState().loaded).toBe(true);
    expect(recordValue(store.getState(), soundRecord)).toBe(false);
  });

  test("does not replace a record of a newer schema", async () => {
    const port = createMemoryStorage();
    const newer = { [nameKey]: { schema: 3, data: ["Ada"] } };
    await port.sync.write(newer);
    const store = await openTabBlind(port, failingOnce(port));

    expect(await store.save(nameRecord, "Grace")).toBe(false);
    expect(store.getState().readOnly).toBe(true);
    expect(await port.sync.list("")).toEqual(newer);
  });

  test("copies a broken record before it replaces it", async () => {
    const port = createMemoryStorage();
    await port.sync.write({ [nameKey]: "broken" });
    const store = await openTabBlind(port, failingOnce(port));

    expect(await store.save(nameRecord, "Ada")).toBe(true);
    expect(await port.local.list("")).toEqual({ [backupKey]: "broken" });
  });

  test("writes nothing while it still cannot read", async () => {
    const port = createMemoryStorage();
    const store = await openTabBlind(port, () => Promise.reject(failure));

    expect(await store.save(nameRecord, "Ada")).toBe(false);
    expect(store.getState().unsaved).toEqual([nameKey]);
    expect(await port.sync.list("")).toEqual({});
  });
});

describe("two tabs", () => {
  test("keep each other's items when both edit a collection", async () => {
    const port = createMemoryStorage();
    const first = await openTab(port, port.local);
    await first.saveItem(notes, "old", "Buy milk");
    const second = await openTab(port, port.local);

    await Promise.all([
      first.saveItem(notes, "new", "Call home"),
      second.removeItems(notes, ["old"]),
    ]);

    for (const tab of [first, second, await openTab(port, port.local)]) {
      expect([...collectionItems(tab.getState(), notes)]).toEqual([
        ["new", "Call home"],
      ]);
    }
  });

  test("lose only the broken item of a collection", async () => {
    const port = createMemoryStorage();
    await port.local.write({
      "notes/bad": { schema: 1, data: 5 },
      "notes/good": { schema: 1, data: "Call home" },
    });
    const store = await openTab(port, port.local);

    expect([...collectionItems(store.getState(), notes)]).toEqual([
      ["good", "Call home"],
    ]);
    expect(store.getState().setAside).toEqual(["notes/bad"]);
  });
});

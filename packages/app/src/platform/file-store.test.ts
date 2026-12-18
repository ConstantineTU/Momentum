// @vitest-environment node
import type { StoredFile, TabChannel, TabMessage } from "@momentum/core";
import { forceCloseDatabase, IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createFileStore } from "./file-store.ts";

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Channels that reach each other, one for every tab. */
function createTabs() {
  const tabs = new Set<(message: TabMessage) => void>();
  return (): TabChannel => {
    let own: (message: TabMessage) => void = () => {};
    return {
      send(message) {
        for (const listener of tabs) if (listener !== own) listener(message);
      },
      subscribe(listener) {
        own = listener;
        tabs.add(listener);
        return () => tabs.delete(listener);
      },
    };
  };
}
const openTab = createTabs();
const open = (options: { isPrivate?: boolean; channel?: TabChannel } = {}) =>
  createFileStore({ channel: openTab(), isPrivate: false, ...options });

const photo = (name: string, createdAt = 1): StoredFile => ({
  id: name,
  name: `${name}.jpg`,
  size: name.length,
  createdAt,
  preview: "data:image/jpeg;base64,AA==",
});
const contentOf = async (store: ReturnType<typeof open>, fileId: string) =>
  (await store.read(fileId))?.text();

test("files stay in the browser, the oldest first", async () => {
  const store = open();
  await store.add(photo("lake", 2), new Blob(["2"], { type: "image/webp" }));
  await store.add(photo("sea", 1), new Blob(["1"]));

  const nextTab = open();
  expect(await nextTab.list()).toEqual([photo("sea", 1), photo("lake", 2)]);
  expect(await contentOf(nextTab, "lake")).toBe("2");
  expect((await nextTab.read("lake"))!.type).toBe("image/webp");
  expect(nextTab.getState()).toBe("lasting");
});

test("nothing is left of a removed file", async () => {
  const store = open();
  await store.add(photo("lake"), new Blob(["1"]));

  await store.remove("lake");

  expect(await store.list()).toEqual([]);
  expect(await store.read("lake")).toBeNull();
});

describe("a file that does not fit", () => {
  const add = IDBObjectStore.prototype.add;

  test.each([
    {
      moment: "at once",
      fail: () => {
        throw new DOMException("Full", "QuotaExceededError");
      },
    },
    {
      moment: "later",
      fail(this: IDBObjectStore, ...args: Parameters<typeof add>) {
        add.apply(this, args);
        // The same key twice is an error that comes with the answer.
        return add.apply(this, args);
      },
    },
  ])("leaves nothing behind when it fails $moment", async ({ fail }) => {
    const store = open();
    await store.add(photo("lake"), new Blob(["1"]));
    vi.spyOn(IDBObjectStore.prototype, "add")
      .mockImplementationOnce(add)
      .mockImplementationOnce(fail);

    await expect(store.add(photo("sea"), new Blob(["2"]))).rejects.toThrow();

    expect(await store.list()).toEqual([photo("lake")]);
    expect(await store.read("sea")).toBeNull();
  });
});

test("every tab learns of a change, after it has been made", async () => {
  const [store, otherTab] = [open(), open()];
  const seen = { here: vi.fn(), there: vi.fn() };
  const look = (tab: typeof store, note: (count: number) => void) => () =>
    void tab.list().then(({ length }) => note(length));
  store.subscribe(look(store, seen.here));
  const unsubscribe = otherTab.subscribe(look(otherTab, seen.there));

  await store.add(photo("lake"), new Blob(["1"]));
  await vi.waitFor(() => expect(seen.here.mock.calls).toEqual([[1]]));
  await vi.waitFor(() => expect(seen.there.mock.calls).toEqual([[1]]));

  unsubscribe();
  await store.remove("lake");
  await vi.waitFor(() => expect(seen.here.mock.calls).toEqual([[1], [0]]));
  expect(seen.there).toHaveBeenCalledOnce();
});

describe("without a place to keep files", () => {
  test.each([
    {
      reason: "the browser has no database",
      prepare: () => {
        vi.stubGlobal("indexedDB", undefined);
        return open();
      },
    },
    {
      reason: "the database does not open",
      prepare: () => {
        vi.spyOn(indexedDB, "open").mockImplementation(() => {
          throw new DOMException("Not here", "InvalidStateError");
        });
        return open();
      },
    },
    {
      reason: "the window is private",
      prepare: () => {
        vi.spyOn(indexedDB, "open");
        return open({ isPrivate: true });
      },
    },
  ])("they live until the tab closes: $reason", async ({ prepare }) => {
    const store = prepare();
    const notice = vi.fn();
    store.subscribe(notice);
    expect(await store.list()).toEqual([]);
    expect(store.getState()).toBe("temporary");
    expect(notice).toHaveBeenCalledOnce();

    await store.add(photo("lake"), new Blob(["1"]));
    await store.add(photo("sea"), new Blob(["2"]));
    await store.remove("lake");

    expect(await store.list()).toEqual([photo("sea")]);
    expect(await contentOf(store, "sea")).toBe("2");
    expect(await store.read("lake")).toBeNull();
    expect(await open({ isPrivate: true }).list()).toEqual([]);
  });

  test("a private window does not touch the disk", async () => {
    const opening = vi.spyOn(indexedDB, "open");
    await open({ isPrivate: true }).list();
    expect(opening).not.toHaveBeenCalled();
  });
});

describe("a newer version of the app", () => {
  const openNewer = () =>
    new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("momentum", 2);
      request.onsuccess = () => resolve(request.result);
    });

  test("gets the files at once, and this tab has to be reloaded", async () => {
    const store = open();
    await store.add(photo("lake"), new Blob(["1"]));
    const notice = vi.fn();
    store.subscribe(notice);

    await openNewer();

    expect(store.getState()).toBe("outdated");
    expect(notice).toHaveBeenCalledOnce();
    await expect(store.list()).rejects.toThrow();
  });

  test("is not taken for a browser without a database", async () => {
    await openNewer();
    const store = open();

    await expect(store.list()).rejects.toThrow();
    expect(store.getState()).toBe("outdated");
  });
});

test("the database that the browser has cleared is made anew", async () => {
  const store = open();
  await store.add(photo("lake"), new Blob(["1"]));
  const notice = vi.fn();
  store.subscribe(notice);

  await new Promise((resolve) => {
    indexedDB.deleteDatabase("momentum").onsuccess = resolve;
  });

  expect(notice).toHaveBeenCalledOnce();
  expect(await store.list()).toEqual([]);
  expect(store.getState()).toBe("lasting");
  await store.add(photo("sea"), new Blob(["2"]));
  expect(await open().list()).toEqual([photo("sea")]);
});

test("a lost connection is opened again", async () => {
  const opening = vi.spyOn(indexedDB, "open");
  const store = open();
  await store.add(photo("lake"), new Blob(["1"]));
  const request = opening.mock.results[0]!.value as IDBOpenDBRequest;

  forceCloseDatabase(request.result as never);

  await vi.waitFor(async () =>
    expect(await store.list()).toEqual([photo("lake")]),
  );
});

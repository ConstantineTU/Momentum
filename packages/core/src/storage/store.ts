import type { StorageArea, StorageEntries } from "../ports/storage.ts";
import {
  currentSchema,
  readRecord,
  type RecordFormat,
  type RecordReading,
} from "./record.ts";

/** One record under a fixed key. */
export interface SingleRecord<Data> extends RecordFormat<Data> {
  readonly key: string;
  /** Used while nothing readable is stored. It is never written. */
  readonly fallback: Data;
}

/** Items of one format under a key each, so tabs never overwrite each other's. */
export interface RecordCollection<Data> extends RecordFormat<Data> {
  readonly prefix: string;
}

export interface StoreState {
  /** Readable data by key. */
  readonly values: ReadonlyMap<string, unknown>;
  /** A newer version of the app wrote to this area, so this one must not. */
  readonly readOnly: boolean;
  /** Unreadable records that this tab, and not an earlier one, copied aside. */
  readonly setAside: readonly string[];
  /** Keys whose last write was refused; they show the previous value again. */
  readonly unsaved: readonly string[];
}

export interface RecordStore {
  getState(): StoreState;
  subscribe(listener: () => void): () => void;
  /** Reads the area and keeps following its changes. Call it once. */
  load(): Promise<void>;
  /** Each write resolves to whether it reached the storage. */
  save<Data>(record: SingleRecord<Data>, data: Data): Promise<boolean>;
  saveItem<Data>(
    collection: RecordCollection<Data>,
    itemId: string,
    data: Data,
  ): Promise<boolean>;
  removeItems(
    collection: RecordCollection<unknown>,
    itemIds: readonly string[],
  ): Promise<boolean>;
}

export function recordValue<Data>(
  state: StoreState,
  record: SingleRecord<Data>,
): Data {
  // The store keeps only data that has passed this record's schema.
  return state.values.has(record.key)
    ? (state.values.get(record.key) as Data)
    : record.fallback;
}

export function collectionItems<Data>(
  state: StoreState,
  collection: RecordCollection<Data>,
): ReadonlyMap<string, Data> {
  return new Map(
    [...state.values]
      .filter(([key]) => key.startsWith(collection.prefix))
      .map(([key, data]) => [
        key.slice(collection.prefix.length),
        data as Data,
      ]),
  );
}

const sameJson = (left: unknown, right: unknown): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

const union = (keys: readonly string[], added: readonly string[]) => [
  ...new Set([...keys, ...added]),
];

export function createRecordStore(options: {
  readonly area: StorageArea;
  /** Where unreadable records are copied. */
  readonly backup: StorageArea;
  readonly records: readonly (
    SingleRecord<unknown> | RecordCollection<unknown>
  )[];
}): RecordStore {
  const { area, backup, records } = options;
  const singles = records.filter((record) => "key" in record);
  const collections = records.filter((record) => "prefix" in record);
  const formatOf = (key: string): RecordFormat<unknown> | undefined =>
    singles.find((record) => record.key === key) ??
    collections.find((record) => key.startsWith(record.prefix));

  /** What the area holds, as this version reads it. */
  const stored = new Map<string, RecordReading<unknown>>();
  /** Own changes on their way to the area. They hide what is stored. */
  const pending = new Map<string, RecordReading<unknown>>();
  const listeners = new Set<() => void>();
  let state: StoreState = {
    values: new Map(),
    readOnly: false,
    setAside: [],
    unsaved: [],
  };

  function publish(
    notices: Partial<Pick<StoreState, "setAside" | "unsaved">> = {},
  ): void {
    const shown = [...new Map([...stored, ...pending])];
    const next: StoreState = {
      ...state,
      ...notices,
      values: new Map(
        shown.flatMap(([key, reading]) =>
          reading.kind === "value" ? [[key, reading.data] as const] : [],
        ),
      ),
      readOnly: [...stored.values()].some(({ kind }) => kind === "newer"),
    };
    const unchanged = sameJson(
      { ...state, values: [...state.values] },
      { ...next, values: [...next.values] },
    );
    if (unchanged) return;
    state = next;
    for (const listener of listeners) listener();
  }

  /**
   * Copies an unreadable record to the backup, unless an equal copy is already
   * there. The record itself stays until the user saves a new value.
   */
  async function copyAside(key: string): Promise<void> {
    const reading = stored.get(key);
    if (reading?.kind !== "broken") return;
    const backupKey = `backup/${key}`;
    const copies = await backup.read([backupKey]);
    if (sameJson(copies[backupKey], reading.raw)) return;
    await backup.write({ [backupKey]: reading.raw });
    publish({ setAside: union(state.setAside, [key]) });
  }

  /** Takes over what the area holds under the keys; absent ones are removed. */
  async function accept(
    keys: readonly string[],
    entries: StorageEntries,
  ): Promise<void> {
    for (const key of keys) {
      const format = formatOf(key);
      if (!format) continue;
      const reading = readRecord(format, entries[key]);
      if (!sameJson(stored.get(key), reading)) stored.set(key, reading);
    }
    publish();
    // A copy that fails now is tried again before a save replaces the record.
    await Promise.allSettled(keys.map(copyAside));
  }

  async function readAll(): Promise<void> {
    const found = await Promise.all([
      area.read(singles.map((record) => record.key)),
      ...collections.map((record) => area.list(record.prefix)),
    ]);
    const entries: StorageEntries = Object.assign({}, ...found);
    await accept(union([...stored.keys()], Object.keys(entries)), entries);
  }

  async function commit(
    changes: ReadonlyMap<string, RecordReading<unknown>>,
    send: () => Promise<void>,
  ): Promise<boolean> {
    const keys = [...changes.keys()];
    if (state.readOnly) return refuse(keys);
    for (const [key, change] of changes) pending.set(key, change);
    publish();

    const saved = await Promise.all(keys.map(copyAside))
      .then(send)
      // Not every platform reports own writes, and another tab may have
      // written since, so only the area knows what it holds now.
      .then(() => area.read(keys))
      .then((entries) => accept(keys, entries))
      .then(
        () => true,
        () => false,
      );
    for (const [key, change] of changes) {
      if (pending.get(key) === change) pending.delete(key);
    }
    if (!saved) return refuse(keys);
    publish({ unsaved: state.unsaved.filter((key) => !changes.has(key)) });
    return true;
  }

  function refuse(keys: readonly string[]): false {
    publish({ unsaved: union(state.unsaved, keys) });
    return false;
  }

  async function saveAt(
    key: string,
    format: RecordFormat<unknown>,
    data: unknown,
  ): Promise<boolean> {
    const checked = format.data.safeParse(data);
    if (!checked.success) return refuse([key]);
    const record = { schema: currentSchema(format), data: checked.data };
    return commit(new Map([[key, { kind: "value", data: checked.data }]]), () =>
      area.write({ [key]: record }),
    );
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async load() {
      area.subscribe((change) => {
        void (change === "everything"
          ? readAll()
          : accept(Object.keys(change), change));
      });
      await readAll();
    },
    save: (record, data) => saveAt(record.key, record, data),
    saveItem: (collection, itemId, data) =>
      saveAt(collection.prefix + itemId, collection, data),
    removeItems(collection, itemIds) {
      const keys = itemIds.map((itemId) => collection.prefix + itemId);
      return commit(
        new Map(keys.map((key) => [key, { kind: "missing" }])),
        () => area.remove(keys),
      );
    },
  };
}

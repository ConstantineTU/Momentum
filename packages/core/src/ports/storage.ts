export type StorageEntries = Readonly<Record<string, unknown>>;

/**
 * New values by key, with undefined for a removed key. "everything" means the
 * area was wiped from outside, so every key has to be read again.
 */
export type StorageChange = StorageEntries | "everything";

export interface StorageArea {
  /** Keys that are not stored are absent from the result. */
  read(keys: readonly string[]): Promise<StorageEntries>;
  list(prefix: string): Promise<StorageEntries>;
  /** Stores all entries, or rejects. */
  write(entries: StorageEntries): Promise<void>;
  remove(keys: readonly string[]): Promise<void>;
  /**
   * Reports changes made in any tab. Some platforms report the caller's own
   * writes too. Returns a function that ends the subscription.
   */
  subscribe(listener: (change: StorageChange) => void): () => void;
}

export interface StoragePort {
  /** Settings the browser syncs between the user's devices. */
  readonly sync: StorageArea;
  /** Data that stays on this device. */
  readonly local: StorageArea;
}

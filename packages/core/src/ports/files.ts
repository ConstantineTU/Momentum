/** What the app knows about a file of the user without reading it. */
export interface StoredFile {
  readonly id: string;
  /** Photos of the first version have none. */
  readonly kind?: "photo" | "track";
  readonly name: string;
  /** In bytes. */
  readonly size: number;
  readonly createdAt: number;
  /** For a photo: the address of a small copy for lists, with the copy in it. */
  readonly preview?: string;
}

export interface FileArea {
  /** The oldest first. */
  list(): Promise<readonly StoredFile[]>;
  read(id: string): Promise<Blob | null>;
  /** Stores the file and what is known about it, or neither of them. */
  add(file: StoredFile, content: Blob): Promise<void>;
  remove(id: string): Promise<void>;
}

/**
 * - "lasting": the files stay in the browser.
 * - "temporary": the browser keeps nothing, so they are gone with the tab.
 * - "outdated": a newer version of the app has taken over the files, and this
 *   page has to be reloaded to get at them.
 */
export type FileStoreState = "lasting" | "temporary" | "outdated";

/** The files that the user has added. They never leave the browser. */
export interface FileStore extends FileArea {
  getState(): FileStoreState;
  /** Reports a change of the files, made in any tab, and of the state. */
  subscribe(listener: () => void): () => void;
}

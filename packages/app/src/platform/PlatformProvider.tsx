import {
  collectionItems,
  type FileStore,
  type FileStoreState,
  type PhotoCache,
  type RecordCollection,
  recordValue,
  type RecordStore,
  type SingleRecord,
  type StorageArea,
  type TabChannel,
} from "@momentum/core";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import type { ShellCapabilities } from "./shell-capabilities.ts";

export interface Platform {
  readonly shell: ShellCapabilities;
  readonly settings: RecordStore;
  /** What the user keeps on this device. */
  readonly localData: RecordStore;
  /** Answers of the network, kept for all tabs. */
  readonly cache: StorageArea;
  /** The photos that the user has added. */
  readonly files: FileStore;
  /** Pictures downloaded ahead, for the next tabs. */
  readonly photos: PhotoCache;
  /**
   * Whether the window forgets everything when it closes. A private window of
   * the extension shares the local storage with the other windows, but not
   * their cache of pictures.
   */
  readonly isPrivate: boolean;
  /** Reaches the other open tabs of the app. */
  readonly channel: TabChannel;
}

const PlatformContext = createContext<Platform | null>(null);

export function PlatformProvider({
  platform,
  children,
}: {
  readonly platform: Platform;
  readonly children: ReactNode;
}) {
  return <PlatformContext value={platform}>{children}</PlatformContext>;
}

function usePlatform(): Platform {
  const platform = useContext(PlatformContext);
  if (!platform) throw new Error("PlatformProvider is missing.");
  return platform;
}

export const useShell = (): ShellCapabilities => usePlatform().shell;

export const useSettings = (): RecordStore => usePlatform().settings;

export const useLocalData = (): RecordStore => usePlatform().localData;

export const useCache = (): StorageArea => usePlatform().cache;

export const useFiles = (): FileStore => usePlatform().files;

export const usePhotoCache = (): PhotoCache => usePlatform().photos;

export const useIsPrivate = (): boolean => usePlatform().isPrivate;

export const useTabChannel = (): TabChannel => usePlatform().channel;

/** Whether the files stay, also when that turns out later. */
export function useFileState(): FileStoreState {
  const files = useFiles();
  return useSyncExternalStore(files.subscribe, files.getState);
}

function useRecordValue<Data>(
  store: RecordStore,
  record: SingleRecord<Data>,
): Data {
  return useSyncExternalStore(store.subscribe, () =>
    recordValue(store.getState(), record),
  );
}

/** The current value of a setting, also when another tab changes it. */
export function useSetting<Data>(record: SingleRecord<Data>): Data {
  return useRecordValue(useSettings(), record);
}

/** A record of this device, also when another tab changes it. */
export function useLocalValue<Data>(record: SingleRecord<Data>): Data {
  return useRecordValue(useLocalData(), record);
}

/** The items of a collection by ID, also when another tab changes them. */
export function useItems<Data>(
  collection: RecordCollection<Data>,
): ReadonlyMap<string, Data> {
  const { subscribe, getState } = useLocalData();
  const state = useSyncExternalStore(subscribe, getState);
  return useMemo(() => collectionItems(state, collection), [state, collection]);
}

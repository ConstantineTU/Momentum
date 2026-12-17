import {
  collectionItems,
  type RecordCollection,
  recordValue,
  type RecordStore,
  type SingleRecord,
} from "@momentum/core";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import type { ShellCapabilities } from "./shell-capabilities.ts";

interface Platform {
  readonly shell: ShellCapabilities;
  readonly settings: RecordStore;
  /** What the user keeps on this device. */
  readonly localData: RecordStore;
}

const PlatformContext = createContext<Platform | null>(null);

export function PlatformProvider({
  shell,
  settings,
  localData,
  children,
}: Platform & { readonly children: ReactNode }) {
  const platform = useMemo(
    () => ({ shell, settings, localData }),
    [shell, settings, localData],
  );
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

/** The current value of a setting, also when another tab changes it. */
export function useSetting<Data>(record: SingleRecord<Data>): Data {
  const settings = useSettings();
  return useSyncExternalStore(settings.subscribe, () =>
    recordValue(settings.getState(), record),
  );
}

/** The items of a collection by ID, also when another tab changes them. */
export function useItems<Data>(
  collection: RecordCollection<Data>,
): ReadonlyMap<string, Data> {
  const { subscribe, getState } = useLocalData();
  const state = useSyncExternalStore(subscribe, getState);
  return useMemo(() => collectionItems(state, collection), [state, collection]);
}

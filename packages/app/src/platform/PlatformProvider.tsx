import {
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
}

const PlatformContext = createContext<Platform | null>(null);

export function PlatformProvider({
  shell,
  settings,
  children,
}: Platform & { readonly children: ReactNode }) {
  const platform = useMemo(() => ({ shell, settings }), [shell, settings]);
  return <PlatformContext value={platform}>{children}</PlatformContext>;
}

function usePlatform(): Platform {
  const platform = useContext(PlatformContext);
  if (!platform) throw new Error("PlatformProvider is missing.");
  return platform;
}

export const useShell = (): ShellCapabilities => usePlatform().shell;

export const useSettings = (): RecordStore => usePlatform().settings;

/** The current value of a setting, also when another tab changes it. */
export function useSetting<Data>(record: SingleRecord<Data>): Data {
  const settings = useSettings();
  return useSyncExternalStore(settings.subscribe, () =>
    recordValue(settings.getState(), record),
  );
}

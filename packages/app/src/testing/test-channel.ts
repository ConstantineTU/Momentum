import type { TabChannel, TabMessage } from "@momentum/core";

/**
 * Channels that reach each other like those of open tabs: each one created
 * by the returned function is a tab of its own.
 */
export function createTestTabs(): () => TabChannel {
  const tabs = new Set<(message: TabMessage) => void>();
  return () => {
    const own = new Set<(message: TabMessage) => void>();
    return {
      send(message) {
        for (const listener of tabs) if (!own.has(listener)) listener(message);
      },
      subscribe(listener) {
        own.add(listener);
        tabs.add(listener);
        return () => {
          own.delete(listener);
          tabs.delete(listener);
        };
      },
    };
  };
}

import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { LocaleProvider } from "./i18n/LocaleProvider.tsx";
import { PanelHost } from "./panels/PanelHost.tsx";
import {
  type Platform,
  PlatformProvider,
} from "./platform/PlatformProvider.tsx";

function createClient(): QueryClient {
  // The library takes every new page for online and would not notice that the
  // network has come back to one that was opened without it.
  onlineManager.setOnline(navigator.onLine);
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Some answers come from the cache in the storage, also without a
        // network, and a failure is worth a message rather than a wait.
        networkMode: "always",
        refetchOnReconnect: true,
        retry: false,
      },
    },
  });
}

export function AppProviders({
  platform,
  children,
}: {
  readonly platform: Platform;
  readonly children: ReactNode;
}) {
  const [client] = useState(createClient);

  return (
    <PlatformProvider platform={platform}>
      <QueryClientProvider client={client}>
        <LocaleProvider>
          <PanelHost>{children}</PanelHost>
        </LocaleProvider>
      </QueryClientProvider>
    </PlatformProvider>
  );
}

import {
  fetchForecast,
  type Forecast,
  forecastCacheKey,
  isFresh,
  type Place,
  readForecast,
} from "@momentum/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { useCache } from "../../platform/PlatformProvider.tsx";
import { useTime } from "../clock/use-time.ts";

const cacheQuery = ["forecast cache"];

function subscribeToVisibility(listener: () => void): () => void {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}
const useVisible = () =>
  useSyncExternalStore(
    subscribeToVisibility,
    () => document.visibilityState === "visible",
  );

/** The last forecast that any tab has stored. */
function useCachedForecast() {
  const cache = useCache();
  const client = useQueryClient();

  useEffect(
    () =>
      cache.subscribe((change) => {
        if (change === "everything" || forecastCacheKey in change) {
          void client.invalidateQueries({ queryKey: cacheQuery });
        }
      }),
    [cache, client],
  );
  return useQuery({
    queryKey: cacheQuery,
    queryFn: async () =>
      readForecast((await cache.read([forecastCacheKey]))[forecastCacheKey]),
    staleTime: Infinity,
  });
}

/**
 * The forecast for the place: from the cache while that is fresh, otherwise from
 * the network, but only for a tab that the user can see.
 */
export function useForecast(place: Place): {
  /** May be old when there is no network. */
  readonly forecast: Forecast | null;
  readonly minutesOld: number;
  readonly failed: boolean;
} {
  const cache = useCache();
  const client = useQueryClient();
  const visible = useVisible();
  const cached = useCachedForecast();
  const known = cached.data?.placeId === place.id ? cached.data : null;
  const fresh = useTime(
    (time) => known !== null && isFresh(known, time.getTime()),
  );

  const request = useQuery({
    queryKey: ["forecast", place.id],
    queryFn: async ({ signal }) => {
      const answer = await fetchForecast(place, (address) =>
        fetch(address, { signal }),
      );
      // If it cannot be stored, the next tab asks again, and that is all.
      await cache.write({ [forecastCacheKey]: answer }).catch(() => {});
      await client.invalidateQueries({ queryKey: cacheQuery });
      return answer;
    },
    enabled: !cached.isPending && !fresh && visible,
  });

  const answer = request.data ?? null;
  const forecast =
    known && answer && answer.fetchedAt > known.fetchedAt
      ? answer
      : (known ?? answer);
  const minutesOld = useTime((time) =>
    forecast ? Math.floor((time.getTime() - forecast.fetchedAt) / 60_000) : 0,
  );
  return { forecast, minutesOld, failed: request.isError && !fresh };
}

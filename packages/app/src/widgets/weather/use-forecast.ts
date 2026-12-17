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
import { fetchInTime } from "../../platform/fetch-in-time.ts";
import { useCache } from "../../platform/PlatformProvider.tsx";
import { useTime } from "../clock/use-time.ts";

const knownForecastKey = (place: Place) => ["known forecast", place.id];
const pauseAfterFailure = 60_000;

function subscribeToVisibility(listener: () => void): () => void {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}
const useVisible = () =>
  useSyncExternalStore(
    subscribeToVisibility,
    () => document.visibilityState === "visible",
  );

/** The last forecast for the place, from this tab or from any other one. */
function useKnownForecast(place: Place) {
  const cache = useCache();
  const client = useQueryClient();

  useEffect(
    () =>
      cache.subscribe((change) => {
        if (change === "everything" || forecastCacheKey in change) {
          void client.invalidateQueries({ queryKey: knownForecastKey(place) });
        }
      }),
    [cache, client, place],
  );
  return useQuery({
    queryKey: knownForecastKey(place),
    queryFn: async () => {
      const entries = await cache.read([forecastCacheKey]);
      const stored = readForecast(entries[forecastCacheKey]);
      const known =
        client.getQueryData<Forecast | null>(knownForecastKey(place)) ?? null;
      // The cache holds one forecast. It can be for another place, or older
      // than one that this tab got and could not store.
      return stored?.placeId === place.id &&
        stored.fetchedAt >= (known?.fetchedAt ?? 0)
        ? stored
        : known;
    },
    staleTime: Infinity,
  });
}

/**
 * The forecast for the place: the known one while that is fresh, otherwise from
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
  const known = useKnownForecast(place);
  const forecast = known.data ?? null;
  const fresh = useTime(
    (time) => forecast !== null && isFresh(forecast, time.getTime()),
  );

  const request = useQuery({
    // Every known forecast gets a request of its own once it is old, so that a
    // failure ends with the forecast that it could not replace.
    queryKey: ["forecast", place.id, forecast?.fetchedAt],
    queryFn: async ({ signal }) => {
      const answer = await fetchForecast(place, fetchInTime(signal));
      client.setQueryData(knownForecastKey(place), answer);
      // If it cannot be stored, the next tab asks again, and that is all.
      await cache.write({ [forecastCacheKey]: answer }).catch(() => {});
      return answer;
    },
    // Where there is any data, an error lasts until a later try succeeds.
    initialData: null,
    enabled: !known.isPending && !fresh && visible,
    // Matters after a failure only: a fresh forecast disables the request.
    refetchInterval: pauseAfterFailure,
  });

  const minutesOld = useTime((time) =>
    forecast
      ? Math.max(0, Math.floor((time.getTime() - forecast.fetchedAt) / 60_000))
      : 0,
  );
  return { forecast, minutesOld, failed: request.isError };
}

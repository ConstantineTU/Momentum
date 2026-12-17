import { readCachedFeed, refreshFeed } from "@momentum/core";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchInTime } from "../../platform/fetch-in-time.ts";
import { useCache } from "../../platform/PlatformProvider.tsx";
import { findPhoto, type ShownPhoto } from "./find-photo.ts";

/** The feed as it was when this tab opened. A newer one is for the next tab. */
function useFeed() {
  const cache = useCache();
  const feed = useQuery({
    queryKey: ["feed"],
    queryFn: () => readCachedFeed(cache),
    staleTime: Infinity,
  });
  useQuery({
    queryKey: ["next feed"],
    queryFn: async ({ signal }) => {
      await refreshFeed(cache, fetchInTime(signal), new Date());
      return null;
    },
    enabled: !feed.isPending,
    staleTime: Infinity,
  });
  return feed;
}

interface Turns {
  readonly count: number;
  readonly step: 1 | -1;
  readonly from?: ShownPhoto | undefined;
}

export function useBackground(): {
  /** The photo on the page. It stays until the next one can be drawn. */
  readonly shown: ShownPhoto | undefined;
  readonly loading: boolean;
  readonly turn: (step: 1 | -1) => void;
} {
  const feed = useFeed();
  const [turns, setTurns] = useState<Turns>({ count: 0, step: 1 });
  const photo = useQuery({
    queryKey: ["background", turns.count],
    queryFn: () => findPhoto(feed.data ?? null, turns.from, turns.step),
    enabled: !feed.isPending,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  });

  return {
    shown: photo.data,
    loading: photo.isPending || photo.isFetching,
    turn: (step) =>
      setTurns(({ count }) => ({ count: count + 1, step, from: photo.data })),
  };
}

import { readCachedFeed, refreshFeed, settings } from "@momentum/core";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchInTime } from "../../platform/fetch-in-time.ts";
import {
  useCache,
  useFiles,
  useSetting,
} from "../../platform/PlatformProvider.tsx";
import { findPhoto, type ShownPhoto } from "./find-photo.ts";
import { useOwnPhotos } from "./use-own-photos.ts";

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
  const files = useFiles();
  const feed = useFeed();
  const ownWanted = useSetting(settings.backgroundSource) === "own-photos";
  const own = useOwnPhotos({ enabled: ownWanted });
  // Until the user has added one, the page shows the feed.
  const ownPhotos = (ownWanted && own.data) || [];

  const [turns, setTurns] = useState<Turns>({ count: 0, step: 1 });
  const photo = useQuery({
    queryKey: ["background", ownPhotos.length > 0, turns.count],
    queryFn: () =>
      findPhoto(
        { ownPhotos, files, feed: feed.data ?? null },
        turns.from,
        turns.step,
      ),
    enabled: !feed.isPending && !(ownWanted && own.isPending),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    // The address of an own photo ends with its picture.
    gcTime: 0,
  });

  const shown = photo.data;
  const loading = photo.isPending || photo.isFetching;
  const turn = (step: 1 | -1) =>
    setTurns(({ count }) => ({ count: count + 1, step, from: shown }));

  const isDeleted =
    shown?.credit === "own" &&
    ownPhotos.length > 0 &&
    !ownPhotos.some((file) => file.id === shown.origin);
  if (isDeleted && !loading) turn(1);

  return { shown, loading, turn };
}

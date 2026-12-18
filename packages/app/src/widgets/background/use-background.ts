import { readCachedFeed, refreshFeed, settings } from "@momentum/core";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchInTime } from "../../platform/fetch-in-time.ts";
import {
  useCache,
  useFiles,
  useSetting,
} from "../../platform/PlatformProvider.tsx";
import {
  findPhoto,
  foundPhoto,
  ownPhoto,
  type PhotoSet,
  type ShownPhoto,
} from "./find-photo.ts";
import { useFoundPhotos } from "./use-found-photos.ts";
import { useOwnFiles } from "../../platform/use-own-files.ts";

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

/** The photos that the user has chosen, as far as there are any. */
function useChosenPhotos(): PhotoSet & { readonly isPending: boolean } {
  const files = useFiles();
  const source = useSetting(settings.backgroundSource);
  const tags = useSetting(settings.openverseTags);
  const own = useOwnFiles("photo", { enabled: source === "own-photos" });
  const found = useFoundPhotos(source === "openverse" ? tags : "");

  switch (source) {
    case "feed":
      return { name: source, photos: [], isPending: false };
    case "own-photos":
      return {
        name: source,
        photos: (own.data ?? []).map(ownPhoto(files)),
        isPending: own.isPending,
      };
    case "openverse":
      return {
        name: `${source} ${tags}`,
        photos: found.photos.map(foundPhoto),
        isPending: found.isPending,
      };
  }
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
  const chosen = useChosenPhotos();
  const [turns, setTurns] = useState<Turns>({ count: 0, step: 1 });
  const photo = useQuery({
    queryKey: [
      "background",
      chosen.photos.length > 0 && chosen.name,
      turns.count,
    ],
    queryFn: () => findPhoto(chosen, feed.data ?? null, turns.from, turns.step),
    enabled: !feed.isPending && !chosen.isPending,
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
    shown.set === chosen.name &&
    !chosen.photos.some(({ origin }) => origin === shown.origin);
  if (isDeleted && !loading) turn(1);

  return { shown, loading, turn };
}

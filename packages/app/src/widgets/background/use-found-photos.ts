import {
  type FoundPhotos,
  type Photo,
  readFoundPhotos,
  searchPhotos,
} from "@momentum/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchInTime } from "../../platform/fetch-in-time.ts";
import { useCache } from "../../platform/PlatformProvider.tsx";
import { useVisible } from "../../platform/use-visible.ts";

/**
 * What Openverse has for the tags: at first from the last search of any tab,
 * and then from a new one if that is too old. Without tags nobody is asked.
 */
export function useFoundPhotos(tags: string): {
  readonly photos: readonly Photo[];
  /** Whether the last search is still being read. */
  readonly isPending: boolean;
  readonly isSearching: boolean;
  /** Whether Openverse has answered the last search. */
  readonly answered: boolean;
} {
  const cache = useCache();
  const client = useQueryClient();
  const visible = useVisible();
  const hasTags = tags !== "";
  const knownKey = ["found photos", tags];

  const known = useQuery<FoundPhotos | null>({
    queryKey: knownKey,
    queryFn: () => readFoundPhotos(cache, tags),
    enabled: hasTags,
    staleTime: Infinity,
  });
  const search = useQuery({
    queryKey: ["search for photos", tags],
    // Goes on when nobody waits any more: Openverse counts it all the same.
    queryFn: async () => {
      const found = await searchPhotos(cache, fetchInTime(), tags, new Date());
      client.setQueryData(knownKey, found);
      return found;
    },
    // Every open tab learns of new tags, and one search is enough.
    enabled: hasTags && !known.isPending && visible,
    // A failure keeps every tab from asking for an hour, and to have no
    // network is none.
    networkMode: "online",
    staleTime: Infinity,
  });

  return {
    photos: known.data?.photos ?? [],
    isPending: hasTags && known.isPending,
    isSearching: search.isFetching,
    answered: known.data?.answered ?? false,
  };
}

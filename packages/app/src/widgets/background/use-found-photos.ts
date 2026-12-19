import {
  type FoundPhotos,
  type Photo,
  readFoundPhotos,
  searchPhotos,
} from "@momentum/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchWithin } from "../../platform/fetch-in-time.ts";
import { useCache } from "../../platform/PlatformProvider.tsx";
import { useVisible } from "../../platform/use-visible.ts";

// Openverse can take several seconds to search, and it counts a search that is
// cut short all the same.
const searchTimeLimit = 30_000;
// An interval of 0 means none to TanStack.
const soonest = 1_000;

/** When a tab asks again for what has had no answer, or false if nothing waits. */
const nextTry = (found: FoundPhotos | undefined): number | false =>
  found !== undefined && !found.answered
    ? Math.max(found.retryAt - Date.now(), soonest)
    : false;

/**
 * What Openverse has for the tags: at first from the last search of any tab,
 * and then from a new one if that is too old. Without tags nobody is asked.
 */
export function useFoundPhotos(tags: string): {
  readonly photos: readonly Photo[];
  /** What the last search has come to, unless there has been none. */
  readonly outcome: FoundPhotos | null;
  /** Whether the last search is still being read. */
  readonly isPending: boolean;
  readonly isSearching: boolean;
} {
  const cache = useCache();
  const client = useQueryClient();
  const visible = useVisible();
  const hasTags = tags !== "";
  const knownKey = ["found photos", tags];

  const known = useQuery<FoundPhotos | null>({
    queryKey: knownKey,
    queryFn: () => readFoundPhotos(cache, tags, new Date()),
    enabled: hasTags,
    staleTime: Infinity,
  });
  const search = useQuery({
    queryKey: ["search for photos", tags],
    // Goes on when nobody waits any more: Openverse counts it all the same.
    queryFn: async () => {
      const found = await searchPhotos(
        cache,
        fetchWithin(searchTimeLimit),
        tags,
        new Date(),
      );
      client.setQueryData(knownKey, found);
      return found;
    },
    // Every open tab learns of new tags, and one search is enough.
    enabled: hasTags && !known.isPending && visible,
    // A failure keeps every tab from asking for a while, and to have no
    // network is none.
    networkMode: "online",
    staleTime: Infinity,
    // The tab asks again by itself once the wait is over.
    refetchInterval: ({ state }) => nextTry(state.data),
  });

  return {
    photos: known.data?.photos ?? [],
    outcome: known.data ?? null,
    isPending: hasTags && known.isPending,
    isSearching: search.isFetching,
  };
}

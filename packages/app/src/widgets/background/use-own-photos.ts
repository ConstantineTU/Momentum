import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useFiles } from "../../platform/PlatformProvider.tsx";

const ownPhotosKey = ["own photos"];

/** The photos of the user, also when another tab changes them. */
export function useOwnPhotos({ enabled = true } = {}) {
  const store = useFiles();
  const client = useQueryClient();

  useEffect(
    () =>
      store.subscribe(
        () => void client.invalidateQueries({ queryKey: ownPhotosKey }),
      ),
    [client, store],
  );
  return useQuery({
    queryKey: ownPhotosKey,
    queryFn: () => store.list(),
    enabled,
  });
}

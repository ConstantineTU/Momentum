import type { StoredFile } from "@momentum/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useFiles } from "./PlatformProvider.tsx";

const ownFilesKey = ["own files"];

/** The photos or the tracks of the user, also when another tab changes them. */
export function useOwnFiles(
  kind: NonNullable<StoredFile["kind"]>,
  { enabled = true } = {},
) {
  const store = useFiles();
  const client = useQueryClient();

  useEffect(
    () =>
      store.subscribe(
        () => void client.invalidateQueries({ queryKey: ownFilesKey }),
      ),
    [client, store],
  );
  return useQuery({
    queryKey: ownFilesKey,
    queryFn: () => store.list(),
    enabled,
    select: (files) => files.filter((file) => (file.kind ?? "photo") === kind),
  });
}

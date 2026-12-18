import { ListPlusIcon } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { StorageUnavailableNotice } from "../../../notices/StorageUnavailableNotice.tsx";
import { maxFileMegabytes } from "../../../platform/own-files.ts";
import { receivePageDrops } from "../../../platform/page-drop-guard.ts";
import { useFiles } from "../../../platform/PlatformProvider.tsx";
import {
  addOwnTracks,
  type ImportSummary,
  trackProblems,
} from "./import-tracks.ts";

/** Adds music from the computer, by the button or dropped on the page. */
export function AddMusic() {
  const [translate] = useTranslation();
  const store = useFiles();
  const [underWay, setUnderWay] = useState(0);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const hint = translate("player.dropHint", { limit: maxFileMegabytes });

  const add = async (files: readonly File[]) => {
    setUnderWay((count) => count + 1);
    setSummary(await addOwnTracks(store, files));
    setUnderWay((count) => count - 1);
  };
  const takeDropped = useEffectEvent(
    (files: readonly File[]) => void add(files),
  );
  useEffect(() => receivePageDrops(takeDropped), []);

  return (
    <>
      <label
        title={hint}
        className="relative -ml-2 flex h-11 items-center gap-2 self-start rounded-md px-2 font-medium transition-colors hover:bg-accent sm:h-7"
      >
        <ListPlusIcon aria-hidden="true" className="size-4" />
        {translate(underWay > 0 ? "player.adding" : "player.add")}
        <span className="sr-only">{hint}</span>
        {/* Lies over the whole label, so that files can be dropped on it. */}
        <input
          type="file"
          multiple
          accept="audio/*"
          aria-busy={underWay > 0}
          className="absolute inset-0 cursor-pointer rounded-md text-transparent file:hidden"
          onChange={({ currentTarget }) => {
            void add([...currentTarget.files!]);
            // The same file can be chosen again.
            currentTarget.value = "";
          }}
        />
      </label>
      <p role="status" className="text-xs empty:hidden">
        {summary && describe(summary, translate)}
      </p>
      <StorageUnavailableNotice className="text-xs empty:hidden" />
    </>
  );
}

/** "Added 3 of 5: 2 files cannot be played here." */
function describe(
  { total, refused }: ImportSummary,
  translate: ReturnType<typeof useTranslation>[0],
): string {
  const added = translate("player.added", {
    added: total - refused.length,
    total,
  });
  const reasons = trackProblems
    .map((problem) => ({
      problem,
      count: refused.filter((refusal) => refusal === problem).length,
    }))
    .filter(({ count }) => count > 0)
    .map(({ problem, count }) =>
      translate(`player.problems.${problem}`, {
        count,
        limit: maxFileMegabytes,
      }),
    );
  return reasons.length > 0 ? `${added}: ${reasons.join("; ")}.` : `${added}.`;
}

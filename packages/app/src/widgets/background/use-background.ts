import {
  collectionItems,
  history,
  photoPool,
  type PoolChoice,
  readCachedFeed,
  recordShown,
  refreshFeed,
  settings,
  shownPhotos,
  stepsBack,
  stepsForward,
  timeOfDay,
  type Trail,
} from "@momentum/core";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { fetchInTime } from "../../platform/fetch-in-time.ts";
import {
  useCache,
  useFiles,
  useIsPrivate,
  useItems,
  useLocalData,
  usePhotoCache,
  useSetting,
} from "../../platform/PlatformProvider.tsx";
import { useOwnFiles } from "../../platform/use-own-files.ts";
import { useVisible } from "../../platform/use-visible.ts";
import {
  findNewPhoto,
  isInPackage,
  offersOther,
  type ShownPhoto,
  takeStep,
} from "./find-photo.ts";
import { preparePhotos } from "./prepare.ts";
import { useFoundPhotos } from "./use-found-photos.ts";

/**
 * The feed as it was when this tab opened, and the first check for a newer
 * one, which is for the next tab.
 */
function useFeed() {
  const cache = useCache();
  const feed = useQuery({
    queryKey: ["feed"],
    queryFn: () => readCachedFeed(cache),
    staleTime: Infinity,
  });
  const check = useQuery({
    queryKey: ["next feed"],
    queryFn: async ({ signal }) => {
      await refreshFeed(cache, fetchInTime(signal), new Date());
      return null;
    },
    enabled: !feed.isPending,
    staleTime: Infinity,
  });
  const [checked] = useState(() => Promise.withResolvers<void>());
  useEffect(() => {
    if (check.isFetched) checked.resolve();
  }, [check.isFetched, checked]);

  return { feed, checked: checked.promise };
}

/** What the photos to show depend on, apart from the feed. */
function useChoice(): {
  readonly choice: Omit<PoolChoice, "feed">;
  readonly isPending: boolean;
} {
  const source = useSetting(settings.backgroundSource);
  const tags = useSetting(settings.openverseTags);
  const own = useOwnFiles("photo", { enabled: source === "own-photos" });
  const found = useFoundPhotos(source === "openverse" ? tags : "");

  return {
    choice: {
      source,
      tags,
      ownPhotos: (own.data ?? []).map(({ id: fileId }) => fileId),
      foundPhotos: found.photos,
    },
    isPending: (source === "own-photos" && own.isPending) || found.isPending,
  };
}

/** Where the tab stands: the photo on the page and the way forward from it. */
interface Place {
  readonly shown: ShownPhoto | undefined;
  readonly trail: Trail;
}

interface Change {
  readonly shown: ShownPhoto;
  readonly trail: Trail;
  /** A new photo goes into the history; a step along it changes nothing there. */
  readonly isNew: boolean;
}

/**
 * The photo behind the page and the arrows. Back goes through the history of
 * all tabs, forward goes the same way back and then brings a new photo: a
 * prepared one at once, or else one of the set over the network.
 */
export function useBackground(): {
  /** The photo on the page. It stays until the next one can be drawn. */
  readonly shown: ShownPhoto | undefined;
  /** Whether a picture is on its way over the network. */
  readonly loading: boolean;
  readonly canGoBack: boolean;
  readonly canGoForward: boolean;
  readonly back: () => void;
  readonly forward: () => void;
} {
  const cache = useCache();
  const photos = usePhotoCache();
  const files = useFiles();
  const localData = useLocalData();
  const isPrivate = useIsPrivate();
  const visible = useVisible();
  const { feed, checked } = useFeed();
  const { choice, isPending } = useChoice();
  const entries = useItems(history);
  const [{ shown, trail }, setPlace] = useState<Place>({
    shown: undefined,
    trail: [],
  });
  const [loading, setLoading] = useState(false);
  /** Grows with each change, so that one overtaken by another is not shown. */
  const lastChange = useRef(0);
  /** The set that the last new photo has been asked of, once there is one. */
  const shownFor = useRef<string | null>(null);

  const time = timeOfDay(new Date());
  const pool = photoPool({ ...choice, feed: feed.data ?? null }, time);
  const setName = `${pool.set} ${pool.signature}`;
  const shownList = shownPhotos(entries, isInPackage);
  const canGoBack =
    shown !== undefined && stepsBack(shownList, shown, trail).length > 0;
  const canGoForward =
    trail.length > 0 || !shown || offersOther(pool, time, shown.key);

  /** The history as it is now, also before this tab renders it. */
  const shownNow = () =>
    shownPhotos(collectionItems(localData.getState(), history), isInPackage);

  /** A new photo goes to the top of the history, and the next ones are prepared. */
  function keep(photo: ShownPhoto) {
    const known = collectionItems(localData.getState(), history);
    const { save, remove } = recordShown(
      known,
      photo.key,
      photo.photo,
      new Date(photo.shownAt),
    );
    void localData.saveItem(history, save.itemId, save.data);
    if (remove.length > 0) void localData.removeItems(history, remove);
    const others = shownPhotos(known, isInPackage)
      .map(({ id: key }) => key)
      .filter((key) => key !== photo.key);
    void preparePhotos({
      cache,
      photos,
      isPrivate,
      choice,
      feedChecked: checked,
      shown: photo.key,
      history: [photo.key, ...others],
    });
  }

  /**
   * Shows what the change finds, unless a later change has begun in the
   * meantime: then its picture is let go.
   */
  async function change(
    find: (onDemand: () => void) => Promise<Change | null>,
  ): Promise<void> {
    lastChange.current += 1;
    const number = lastChange.current;
    const isLast = () => number === lastChange.current;
    const found = await find(() => {
      if (isLast()) setLoading(true);
    });
    if (isLast()) setLoading(false);
    if (!found) return;
    if (!isLast()) return URL.revokeObjectURL(found.shown.url);
    setPlace(found);
    if (found.isNew) keep(found.shown);
  }

  const sources = (onDemand: () => void) => ({ photos, files, onDemand });

  const newPhoto = async (
    from: ShownPhoto | undefined,
    onDemand: () => void,
  ): Promise<Change> => {
    // The set of the time of day now, which the tab may have been open over.
    const now = timeOfDay(new Date());
    const photo = await findNewPhoto(
      { cache, isPrivate, ...sources(onDemand) },
      photoPool({ ...choice, feed: feed.data ?? null }, now),
      now,
      { shown: from?.key, history: shownNow().map(({ id: key }) => key) },
    );
    return {
      // Later than the photo before it, which back has to find, also where
      // the browser rounds the time, as Firefox does against fingerprinting.
      shown: {
        ...photo,
        shownAt: Math.max(Date.now(), (from?.shownAt ?? 0) + 1),
      },
      trail: [],
      isNew: true,
    };
  };

  const back = () => {
    if (!shown || !canGoBack) return;
    void change(async (onDemand) => {
      const step = await takeStep(
        stepsBack(shownNow(), shown, trail),
        sources(onDemand),
      );
      return step && { ...step, isNew: false };
    });
  };

  const forward = () => {
    if (!canGoForward) return;
    void change(async (onDemand) => {
      const step = await takeStep(stepsForward(trail), sources(onDemand));
      return step ? { ...step, isNew: false } : await newPhoto(shown, onDemand);
    });
  };

  // The first photo of the tab, and one of every other set that the user can
  // see: other settings, the first answers for the tags, the first own photo.
  // An own photo on the page that has been deleted gives way as well.
  const ready = !feed.isPending && !isPending;
  const isDeleted =
    shown?.photo.from === "own" &&
    choice.source === "own-photos" &&
    !choice.ownPhotos.includes(shown.photo.fileId);
  const showForSet = useEffectEvent(() => {
    shownFor.current = setName;
    void change((onDemand) => newPhoto(shown, onDemand));
  });
  useEffect(() => {
    if (!ready) return;
    const isFirst = shownFor.current === null;
    if (isFirst || (visible && (shownFor.current !== setName || isDeleted))) {
      showForSet();
    }
  }, [ready, visible, setName, isDeleted]);

  return { shown, loading, canGoBack, canGoForward, back, forward };
}

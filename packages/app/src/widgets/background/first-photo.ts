import {
  collectionItems,
  history,
  isUsable,
  photoPool,
  pickNewPhoto,
  type Pool,
  type PoolChoice,
  poolPhotoKey,
  type PreparedPhoto,
  readFoundPhotos,
  readPrepared,
  recordShown,
  type RecordStore,
  recordValue,
  removePrepared,
  settings,
  shownPhotos,
  type StorageArea,
  type TimeOfDay,
  timeOfDay,
} from "@momentum/core";
import { createContext } from "react";
import type { Platform } from "../../platform/PlatformProvider.tsx";
import {
  isInPackage,
  loaded,
  type LoadedPhoto,
  packageChoices,
  packageUrl,
  type ShownPhoto,
} from "./find-photo.ts";
import { loadImage } from "./image-loader.ts";
import { preparePhotos } from "./prepare.ts";

/**
 * How long the first frame waits for its photo once the stores are read. A
 * picture of the cache is read and decoded in tens of milliseconds; the limit
 * cuts off a cache that hangs and a tab that nobody sees, where Chrome puts
 * off decoding.
 */
const waitLimit = 300;

/** What the photos to show depend on, apart from the feed. */
type Choice = Omit<PoolChoice, "feed">;

/** What the background of a tab begins with. It never changes. */
export interface FirstPhoto {
  /** The photo of the first frame, decoded already. */
  readonly shown: ShownPhoto;
  /**
   * Settles once the tab has checked the feed for the first time. Without a
   * feed in the cache, the first photos to prepare wait for it.
   */
  readonly feedChecked: PromiseWithResolvers<void>;
}

/**
 * The first photo of the tab, chosen before its first render. A page rendered
 * without one brings its first photo like any later one.
 */
export const FirstPhotoContext = createContext<FirstPhoto | null>(null);

/** The photo of the first frame, and what the tab does with it once drawn. */
interface OpenedPhoto {
  readonly shown: ShownPhoto;
  /** Whether it has come out of a slot, which it leaves once it is drawn. */
  readonly isPrepared: boolean;
  /** The set that the next photos are prepared from. */
  readonly choice: Promise<Choice>;
}

/**
 * A prepared photo with its picture on the way: its bytes or its file, which
 * are null once they have gone and undefined when they cannot be read, or else
 * the address that it comes by.
 */
interface Candidate {
  readonly entry: PreparedPhoto;
  readonly picture: Promise<Blob | null | undefined> | string;
}

/**
 * The prepared photos, whose bytes and files are being read already. Only a
 * picture of another site has none: it comes by its address, from the cache
 * of the browser.
 */
async function readCandidates({
  cache,
  photos,
  files,
}: Platform): Promise<Candidate[]> {
  const unreadable = () => undefined;
  return [...(await readPrepared(cache)).values()].map((entry) => ({
    entry,
    picture: !("copy" in entry)
      ? files.read(entry.photo.fileId).catch(unreadable)
      : entry.isCached
        ? photos.get(entry.copy).catch(unreadable)
        : entry.copy,
  }));
}

/** What the set is, as the hook of the background knows it once rendered. */
async function readChoice({
  settings: store,
  files,
  cache,
}: Platform): Promise<Choice> {
  const source = recordValue(store.getState(), settings.backgroundSource);
  const tags = recordValue(store.getState(), settings.openverseTags);
  const [own, found] = await Promise.all([
    source === "own-photos" ? files.list().catch(() => []) : [],
    source === "openverse" && tags !== ""
      ? readFoundPhotos(cache, tags, new Date()).catch(() => null)
      : null,
  ]);
  return {
    source,
    tags,
    // Photos of the first version have no kind.
    ownPhotos: own
      .filter(({ kind }) => (kind ?? "photo") === "photo")
      .map(({ id: fileId }) => fileId),
    foundPhotos: found?.photos ?? [],
  };
}

/** Resolves as the promise does, or to null once it fails or time is up. */
const inTime = <Value>(
  promise: Promise<Value>,
  deadline: AbortSignal,
): Promise<Value | null> =>
  new Promise((resolve) => {
    if (deadline.aborted) resolve(null);
    deadline.addEventListener("abort", () => resolve(null), { once: true });
    promise.then(resolve, () => resolve(null));
  });

/** The address of the bytes once they can be drawn in time, or else null. */
async function openBytes(
  bytes: Blob,
  deadline: AbortSignal,
): Promise<string | null> {
  if (deadline.aborted) return null;
  const url = URL.createObjectURL(bytes);
  const isReady = await inTime(
    loadImage(url, waitLimit).then(() => true),
    deadline,
  );
  // Lets go of bytes that have come too late.
  if (!isReady) URL.revokeObjectURL(url);
  return isReady ? url : null;
}

/**
 * Opens the picture of a prepared photo in time, or resolves to null. A photo
 * whose bytes or file have gone is thrown out. So is one that comes by its
 * address and is late in a tab that the user sees; a hidden tab leaves it,
 * because Chrome puts off decoding there.
 */
async function openCandidate(
  cache: StorageArea,
  { entry, picture }: Candidate,
  deadline: AbortSignal,
): Promise<string | null> {
  const throwOut = () =>
    void removePrepared(cache, poolPhotoKey(entry.photo)).catch(() => {});
  if (typeof picture === "string") {
    const url = await inTime(
      loadImage(picture, waitLimit).then(() => picture),
      deadline,
    );
    if (!url && document.visibilityState === "visible") throwOut();
    return url;
  }
  const bytes = await picture;
  if (bytes === null) throwOut();
  return bytes ? openBytes(bytes, deadline) : null;
}

/** The first prepared photo for the set and the time of day that comes in time. */
async function firstPrepared(
  cache: StorageArea,
  candidates: Promise<readonly Candidate[]>,
  pool: Promise<Pool>,
  time: TimeOfDay,
  deadline: AbortSignal,
): Promise<LoadedPhoto | null> {
  for (const candidate of await candidates) {
    if (deadline.aborted) return null;
    if (!isUsable(candidate.entry, await pool, time)) continue;
    const url = await openCandidate(cache, candidate, deadline);
    if (url) return loaded(candidate.entry.photo, url);
  }
  return null;
}

/** The keys of the history, the newest first. */
const shownKeys = (localData: RecordStore): string[] =>
  shownPhotos(collectionItems(localData.getState(), history), isInPackage).map(
    ({ id: key }) => key,
  );

/**
 * A photo of the user from the chosen set, other than those shown lately, or
 * any of them once all are. It needs no network, so a tab opens with one also
 * when none is prepared.
 */
async function ownPhoto(
  { files, localData }: Platform,
  pool: Promise<Pool>,
  deadline: AbortSignal,
): Promise<LoadedPhoto | null> {
  const picked = pickNewPhoto((await pool).photos, {
    shown: undefined,
    prepared: [],
    history: shownKeys(localData),
  });
  // A chosen set of photos from the network has none of the user.
  if (picked?.from !== "own") return null;
  const file = await files.read(picked.fileId).catch(() => null);
  const url = file && (await openBytes(file, deadline));
  return url ? loaded(picked, url) : null;
}

/** A picture of the package for the time of day, other than those shown lately. */
function packagePhoto(time: TimeOfDay, localData: RecordStore): LoadedPhoto {
  const choices = packageChoices(time);
  const picked = pickNewPhoto(
    choices.map(({ pick }) => pick),
    { shown: undefined, prepared: [], history: shownKeys(localData) },
  );
  const { photo } = choices.find(({ pick }) => pick === picked)!;
  return loaded(photo, packageUrl(photo));
}

/**
 * Chooses the photo of the first frame and decodes it: the first prepared one
 * for the set and the time of day, or else one of the photos of the user if
 * they are the set, or else a picture of the package for the time of day. The
 * slots and the bytes are read at once, along with the stores, and checked
 * once the settings are there. The wait beyond the stores is limited, and a
 * prepared photo that misses it stays for the next tab. A private window of
 * the extension leaves the slots alone: it shares them with the other windows,
 * but not their cache of pictures.
 */
export async function openFirstPhoto(
  platform: Platform,
  storesLoaded: Promise<unknown>,
): Promise<OpenedPhoto> {
  const time = timeOfDay(new Date());
  const candidates = platform.isPrivate
    ? Promise.resolve([])
    : readCandidates(platform).catch(() => []);
  await storesLoaded;
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), waitLimit);
  const choice = readChoice(platform);
  // The feed does not matter here: only the settings of the set, and whether
  // the chosen set has photos, which puts those of the spare feed out of date.
  const pool = choice.then((chosen) =>
    photoPool({ ...chosen, feed: null }, time),
  );
  const prepared = await inTime(
    firstPrepared(platform.cache, candidates, pool, time, deadline.signal),
    deadline.signal,
  );
  const found =
    prepared ??
    (await inTime(ownPhoto(platform, pool, deadline.signal), deadline.signal));
  const photo = found ?? packagePhoto(time, platform.localData);
  if (!found) await inTime(loadImage(photo.url, waitLimit), deadline.signal);
  clearTimeout(timer);
  return {
    shown: { ...photo, shownAt: Date.now() },
    isPrepared: prepared !== null,
    choice,
  };
}

/**
 * A new photo goes to the top of the history, and the next ones are prepared.
 * The change that brings the photo does this, once: an effect would run twice
 * in StrictMode, and again after every write of another tab.
 */
export function keepShown(
  {
    localData,
    cache,
    photos,
    isPrivate,
  }: Pick<Platform, "localData" | "cache" | "photos" | "isPrivate">,
  shown: ShownPhoto,
  choice: Choice,
  feedChecked: Promise<unknown>,
): void {
  const known = collectionItems(localData.getState(), history);
  const { save, remove } = recordShown(
    known,
    shown.key,
    shown.photo,
    new Date(shown.shownAt),
  );
  void localData.saveItem(history, save.itemId, save.data);
  if (remove.length > 0) void localData.removeItems(history, remove);
  const others = shownPhotos(known, isInPackage)
    .map(({ id: key }) => key)
    .filter((key) => key !== shown.key);
  void preparePhotos({
    cache,
    photos,
    isPrivate,
    choice,
    feedChecked,
    shown: shown.key,
    history: [shown.key, ...others],
  });
}

/**
 * What a tab does with its first photo once the first frame is drawn: takes it
 * out of its slot, records it and prepares the next ones.
 */
export async function keepFirstPhoto(
  platform: Platform,
  { shown, isPrepared, choice }: OpenedPhoto,
  feedChecked: Promise<unknown>,
): Promise<void> {
  // Before the slots to fill are counted.
  if (isPrepared) {
    await removePrepared(platform.cache, shown.key).catch(() => {});
  }
  keepShown(platform, shown, await choice, feedChecked);
}

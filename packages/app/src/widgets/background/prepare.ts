import {
  type Feed,
  type PhotoCache,
  photoPool,
  pickNewPhoto,
  type Pool,
  type PoolChoice,
  type PoolPhoto,
  poolPhotoKey,
  type PreparedPhoto,
  readCachedFeed,
  readPrepared,
  slotsToFill,
  type StorageArea,
  type TimeOfDay,
  timeOfDay,
} from "@momentum/core";
import { chooseForWindow } from "./find-photo.ts";
import { loadImage } from "./image-loader.ts";

/**
 * Nobody waits for a photo that is being prepared, and a copy of 3840 px takes
 * long on a slow network.
 */
const downloadTimeLimit = 2 * 60_000;
/** A tab may have stored the bytes and not yet written their slot. */
const claimTime = 10 * 60_000;
/** The only site that lets the page read its pictures. */
const readableHost = "thumb.wikimedia.org";

type Choice = Omit<PoolChoice, "feed">;
type WebPhoto = Extract<PoolPhoto, { readonly from: "web" }>;
interface Target {
  readonly key: string;
  readonly set: Pool;
  readonly photo: PoolPhoto;
}

/**
 * The feed in the cache. Without one, a set that needs it waits for the first
 * check of this tab, so that the slots get photos of the feed: pictures of the
 * package never go there, since the package has them already.
 */
async function feedFor(
  cache: StorageArea,
  choice: Choice,
  time: TimeOfDay,
  feedChecked: Promise<unknown>,
): Promise<Feed | null> {
  const feed = await readCachedFeed(cache);
  if (feed || photoPool({ ...choice, feed }, time).set !== "package") {
    return feed;
  }
  await feedChecked.catch(() => {});
  return readCachedFeed(cache);
}

/** The photo for each slot to fill, each other than those before it. */
function choosePhotos(
  slots: ReadonlyMap<string, PreparedPhoto>,
  poolAt: (time: TimeOfDay) => Pool,
  time: TimeOfDay,
  {
    shown,
    history,
  }: {
    readonly shown: string | undefined;
    readonly history: readonly string[];
  },
): Target[] {
  const pool = poolAt(time);
  const prepared = [...slots.values()].map(({ photo }) => poolPhotoKey(photo));
  return slotsToFill(slots, pool, time).reduce<Target[]>((chosen, target) => {
    const set =
      target.time === "any" || target.time === pool.time
        ? pool
        : poolAt(target.time);
    const photo = pickNewPhoto(set.photos, {
      shown,
      history,
      prepared: [
        ...prepared,
        ...chosen.map(({ photo: before }) => poolPhotoKey(before)),
      ],
    });
    return photo ? [...chosen, { key: target.key, set, photo }] : chosen;
  }, []);
}

async function download(url: string): Promise<Blob> {
  const answer = await fetch(url, {
    signal: AbortSignal.timeout(downloadTimeLimit),
  });
  if (!answer.ok) throw new Error(`${url} answers ${answer.status}.`);
  return answer.blob();
}

/**
 * Brings the copy for the screen close: its bytes into the cache of pictures
 * where the site lets the page read them, and elsewhere into the cache of the
 * browser.
 */
async function readyCopy(
  photos: PhotoCache,
  { credit, isFound }: WebPhoto,
): Promise<{ readonly copy: string; readonly isCached: boolean }> {
  const { url, width } = chooseForWindow(credit);
  if (new URL(url).hostname === readableHost) {
    return { copy: url, isCached: await photos.put(url, await download(url)) };
  }
  // Some sites that Openverse finds promise the original and send a preview.
  await loadImage(url, downloadTimeLimit, isFound ? Math.min(width, 1920) : 0);
  return { copy: url, isCached: false };
}

/** Removes the bytes that no slot claims, unless a tab may still claim them. */
async function removeUnclaimed(cache: StorageArea, photos: PhotoCache) {
  const copies = [...(await readPrepared(cache)).values()].flatMap((entry) =>
    "copy" in entry ? [entry.copy] : [],
  );
  await photos.removeExcept(copies, Date.now() - claimTime);
}

async function fill(
  cache: StorageArea,
  photos: PhotoCache,
  { key, set, photo }: Target,
): Promise<void> {
  const slot = {
    time: set.time,
    signature: set.signature,
    isSpare: set.set === "spare",
  };
  // The file store keeps the bytes of an own photo.
  const entry: PreparedPhoto =
    photo.from === "own"
      ? { ...slot, photo }
      : { ...slot, photo, ...(await readyCopy(photos, photo)) };
  await cache.write({ [key]: entry });
  await removeUnclaimed(cache, photos);
}

/**
 * Prepares photos for the next changes in any tab: picks them from the set,
 * downloads them and writes them into the free slots. A photo that does not
 * come leaves its slot empty, and the next change tries again.
 */
export async function preparePhotos({
  cache,
  photos,
  isPrivate,
  choice,
  feedChecked,
  ...exclusions
}: {
  readonly cache: StorageArea;
  readonly photos: PhotoCache;
  /**
   * A private window of the extension shares the local storage with the other
   * windows, but not their cache of pictures.
   */
  readonly isPrivate: boolean;
  /** The set, apart from the feed, which comes from the cache. */
  readonly choice: Choice;
  /** The first check of the feed in this tab. */
  readonly feedChecked: Promise<unknown>;
  /** The key of the photo on the screen, if there is one. */
  readonly shown: string | undefined;
  /** The keys of the history, the newest first. */
  readonly history: readonly string[];
}): Promise<void> {
  if (isPrivate) return;
  const time = timeOfDay(new Date());
  const feed = await feedFor(cache, choice, time, feedChecked);
  const poolAt = (partOfDay: TimeOfDay) =>
    photoPool({ ...choice, feed }, partOfDay);
  const slots = await readPrepared(cache);
  for (const target of choosePhotos(slots, poolAt, time, exclusions)) {
    // A 404, no network or no room: no slot, and no retry.
    await fill(cache, photos, target).catch(() => {});
  }
}

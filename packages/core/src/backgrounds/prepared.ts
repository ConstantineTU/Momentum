import type { FileArea } from "../ports/files.ts";
import type { PhotoCache } from "../ports/photo-cache.ts";
import type { StorageArea } from "../ports/storage.ts";
import { type TimeOfDay, timesOfDay } from "../time/time-of-day.ts";
import { z } from "../zod.ts";
import { keptPhotoSchema } from "./history.ts";
import { type Pool, poolPhotoKey } from "./pool.ts";

/**
 * The queue of prepared photos, one in each key. A tab that takes a photo and
 * one that adds another write different keys, and reading three keys does not
 * read the whole area, as a list does in the extension.
 */
const slotKeys = ["cache/prepared/0", "cache/prepared/1", "cache/prepared/2"];

// The history also keeps pictures of the package, which are never prepared:
// the package has them already.
const [webPhotoSchema, , ownPhotoSchema] = keptPhotoSchema.options;

const slotFields = {
  /** The time of day that the photo was chosen for, or "any". */
  time: z.enum(["any", ...timesOfDay] as const),
  /** That of the set it was chosen from. */
  signature: z.string(),
  /** Whether the feed stood in for a chosen set without photos. */
  isSpare: z.boolean(),
};

/**
 * A photo that a tab has prepared for the next one. Like the other caches, the
 * slots live outside the versions of the stored data: a slot that holds no
 * such record counts as empty.
 */
const preparedSchema = z.union([
  z.object({
    ...slotFields,
    photo: webPhotoSchema,
    /** The address of the copy that was chosen for the screen. */
    copy: z.url({ protocol: /^https$/ }),
    /**
     * Whether its bytes wait in the cache of pictures that every tab reads.
     * Without them the picture comes by its address, from the cache of the
     * browser.
     */
    isCached: z.boolean(),
  }),
  z.object({ ...slotFields, photo: ownPhotoSchema }),
]);
export type PreparedPhoto = z.infer<typeof preparedSchema>;

/** The prepared photos by the key of their slot. */
export async function readPrepared(
  cache: StorageArea,
): Promise<ReadonlyMap<string, PreparedPhoto>> {
  const stored = await cache.read(slotKeys);
  return new Map(
    slotKeys.flatMap((key) => {
      const entry = preparedSchema.safeParse(stored[key]).data;
      return entry ? [[key, entry] as const] : [];
    }),
  );
}

const nextTime = (time: TimeOfDay): TimeOfDay =>
  timesOfDay[(timesOfDay.indexOf(time) + 1) % timesOfDay.length]!;

/**
 * Whether the photo was prepared for the set: under the same settings, and
 * not by the feed standing in once the chosen set has photos.
 */
const isOfSet = (
  entry: PreparedPhoto,
  pool: Pick<Pool, "signature" | "set">,
): boolean =>
  entry.signature === pool.signature &&
  !(entry.isSpare && pool.set === "chosen");

export const isUsable = (
  entry: PreparedPhoto,
  pool: Pick<Pool, "signature" | "set">,
  time: TimeOfDay,
): boolean =>
  isOfSet(entry, pool) && (entry.time === "any" || entry.time === time);

/**
 * The slots that a tab fills, each with the time of day of its photo: up to
 * two photos for the set and the time of day now, and one for the next time
 * of day if the set depends on it. A slot whose photo is out of date, for
 * other settings or a time of day that is past, counts as free.
 */
export function slotsToFill(
  slots: ReadonlyMap<string, PreparedPhoto>,
  pool: Pick<Pool, "signature" | "set" | "time">,
  time: TimeOfDay,
): { readonly key: string; readonly time: TimeOfDay | "any" }[] {
  const next = nextTime(time);
  const entries = [...slots];
  const current = entries.filter(([, entry]) => isUsable(entry, pool, time));
  const later =
    pool.time === "any"
      ? []
      : entries.filter(
          ([, entry]) => isOfSet(entry, pool) && entry.time === next,
        );
  const taken = [...current, ...later].map(([key]) => key);
  const wanted = [
    ...Array<TimeOfDay | "any">(Math.max(0, 2 - current.length)).fill(
      pool.time,
    ),
    ...(pool.time === "any"
      ? []
      : Array<TimeOfDay>(Math.max(0, 1 - later.length)).fill(next)),
  ];
  return slotKeys
    .filter((key) => !taken.includes(key))
    .slice(0, wanted.length)
    .map((key, index) => ({ key, time: wanted[index]! }));
}

/**
 * The first prepared photo for the set and the time of day, with its bytes,
 * or with null for a picture that comes by its address. A photo whose bytes or
 * file have gone, as when the browser has cleared its cache, is thrown out,
 * so that the queue does not get stuck. The photo on the screen, which another
 * tab may have prepared, is passed over and stays for the other tabs.
 */
export async function findPrepared(
  {
    cache,
    photos,
    files,
  }: {
    readonly cache: StorageArea;
    readonly photos: Pick<PhotoCache, "get">;
    readonly files: Pick<FileArea, "read">;
  },
  pool: Pick<Pool, "signature" | "set">,
  time: TimeOfDay,
  shown?: string,
): Promise<{
  readonly entry: PreparedPhoto;
  readonly picture: Blob | null;
} | null> {
  for (const [key, entry] of await readPrepared(cache)) {
    if (!isUsable(entry, pool, time)) continue;
    if (poolPhotoKey(entry.photo) === shown) continue;
    if ("copy" in entry && !entry.isCached) return { entry, picture: null };
    const picture =
      "copy" in entry
        ? await photos.get(entry.copy)
        : await files.read(entry.photo.fileId);
    if (picture) return { entry, picture };
    await cache.remove([key]);
  }
  return null;
}

/**
 * Takes a photo out of the slots once a tab shows it. A slot that another tab
 * has filled anew in the meantime keeps its photo.
 */
export async function removePrepared(
  cache: StorageArea,
  photoKey: string,
): Promise<void> {
  const taken = [...(await readPrepared(cache))]
    .filter(([, entry]) => poolPhotoKey(entry.photo) === photoKey)
    .map(([key]) => key);
  if (taken.length > 0) await cache.remove(taken);
}

import { foundPhotoSchema, type Photo, usablePhotos } from "../photos/photo.ts";
import { fillsScreen, wikimediaCopies } from "../photos/screen-copies.ts";
import type { Fetch } from "../ports/fetch.ts";
import type { StorageArea } from "../ports/storage.ts";
import { z } from "../zod.ts";

const cacheKey = "cache/openverse";
const hour = 3_600_000;

const licenseNames = {
  by: "CC BY",
  "by-sa": "CC BY-SA",
  cc0: "CC0",
  pdm: "Public domain",
};
const filters = {
  aspect_ratio: "wide",
  size: "large",
  license: "cc0,pdm,by,by-sa",
  // They promise the original and send a picture a thousand pixels wide.
  excluded_source: "stocksnap,rawpixel",
};

/**
 * The copies of a picture. Openverse knows the originals of Wikimedia, which can
 * take up sixty megabytes.
 */
function copiesOf(url: string, originalWidth: number): Photo["images"] {
  const [, path, name] =
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(\w\/\w\w\/([^/]+))$/.exec(
      url,
    ) ?? [];
  return path === undefined
    ? [{ width: originalWidth, url }]
    : wikimediaCopies(
        originalWidth,
        (width) =>
          `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/${width}px-${name}`,
      );
}

const answerSchema = z.object({ results: z.array(z.unknown()) });

/** Makes a photo of a result that has all it takes. */
const resultSchema = z
  .object({
    creator: z.string(),
    // Nobody is left out for a broken link to their page.
    creator_url: z
      .url({ protocol: /^https$/ })
      .optional()
      .catch(undefined),
    license: z.enum(["by", "by-sa", "cc0", "pdm"]),
    license_version: z.string(),
    license_url: z.string(),
    foreign_landing_url: z.string(),
    url: z.string(),
    width: z.int(),
    height: z.int(),
  })
  .refine(fillsScreen)
  .transform((result): z.input<typeof foundPhotoSchema> => {
    const { license, license_version: version, width, height } = result;
    return {
      author: { name: result.creator, url: result.creator_url },
      license: {
        name:
          license === "pdm"
            ? licenseNames.pdm
            : `${licenseNames[license]} ${version}`,
        url: result.license_url,
      },
      source: result.foreign_landing_url,
      width,
      height,
      images: copiesOf(result.url, width),
    };
  })
  .pipe(foundPhotoSchema);

const cacheSchema = z.object({
  words: z.string(),
  /** When a tab last asked, in milliseconds since 1970. */
  askedAt: z.int(),
  answered: z.boolean(),
  photos: z.array(z.unknown()),
});

export interface FoundPhotos {
  readonly photos: readonly Photo[];
  /** Whether Openverse has answered. If not, the photos are from before. */
  readonly answered: boolean;
}

/** The same words for "Mountains, lake" and "mountains  lake,". */
const toWords = (tags: string): string =>
  tags
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
    .join(" ");

async function ask(
  fetch: Fetch,
  query: Readonly<Record<string, string>>,
): Promise<Photo[]> {
  const answer = await fetch(
    `https://api.openverse.org/v1/images/?${new URLSearchParams(query)}`,
  );
  const { results } = answerSchema.parse(await answer.json());
  return usablePhotos(resultSchema, results);
}

/**
 * Looks among the photographs first: those have been tagged with care. Nothing
 * from Wikimedia is in that category, so rare things turn up without it.
 */
async function findPhotos(fetch: Fetch, words: string): Promise<Photo[]> {
  const query = { q: words, ...filters };
  const photographs = await ask(fetch, { ...query, category: "photograph" });
  return photographs.length > 0 ? photographs : ask(fetch, query);
}

async function readEntry(cache: StorageArea) {
  const { [cacheKey]: stored } = await cache.read([cacheKey]);
  return cacheSchema.safeParse(stored).data ?? null;
}

async function readCache(cache: StorageArea, words: string) {
  const known = await readEntry(cache);
  return known?.words === words
    ? { ...known, photos: usablePhotos(foundPhotoSchema, known.photos) }
    : null;
}

type CacheEntry = z.infer<typeof cacheSchema>;

/**
 * Whether what a search has come to belongs in the cache: a later search has
 * the last word, but an answer is worth more than a search under way.
 */
const replaces = (entry: CacheEntry, latest: CacheEntry | null) =>
  !latest ||
  entry.askedAt >= latest.askedAt ||
  (entry.words === latest.words && entry.answered && !latest.answered);

async function store(cache: StorageArea, entry: CacheEntry) {
  if (!replaces(entry, await readEntry(cache))) return;
  // If it cannot be stored, the next tab asks again, and that is all.
  await cache.write({ [cacheKey]: entry }).catch(() => {});
}

/** What the last search for the tags has found, if it was the last of all. */
export async function readFoundPhotos(
  cache: StorageArea,
  tags: string,
): Promise<FoundPhotos | null> {
  const known = await readCache(cache, toWords(tags));
  return known && { photos: known.photos, answered: known.answered };
}

/**
 * Photos for the tags. Openverse answers ten searches a day, so an answer is
 * good for a day, also when nothing has been found, and after a failure the next
 * try is an hour later.
 */
export async function searchPhotos(
  cache: StorageArea,
  fetch: Fetch,
  tags: string,
  now: Date,
): Promise<FoundPhotos> {
  const words = toWords(tags);
  const known = await readCache(cache, words);
  const age = known ? now.getTime() - known.askedAt : Infinity;
  if (known && age >= 0 && age < (known.answered ? 24 * hour : hour)) {
    return { photos: known.photos, answered: known.answered };
  }

  // Commas alone are no tags.
  if (words === "") return { photos: [], answered: true };

  const askedAt = now.getTime();
  // A search counts as a failure until its answer is in: Openverse has counted
  // it, also when the tab closes before the answer.
  await store(cache, {
    words,
    askedAt,
    answered: false,
    photos: known?.photos ?? [],
  });
  const photos = await findPhotos(fetch, words).catch(() => null);
  const found = {
    // Another tab may have had more luck in the meantime.
    photos: photos ?? (await readCache(cache, words))?.photos ?? [],
    answered: photos !== null,
  };
  await store(cache, { words, askedAt, ...found });
  return found;
}

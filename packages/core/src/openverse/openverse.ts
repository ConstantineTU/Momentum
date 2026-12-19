import { foundPhotoSchema, type Photo, usablePhotos } from "../photos/photo.ts";
import { fillsScreen, wikimediaCopies } from "../photos/screen-copies.ts";
import type { Fetch } from "../ports/fetch.ts";
import type { StorageArea } from "../ports/storage.ts";
import { z } from "../zod.ts";

const cacheKey = "cache/openverse";
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
/**
 * As many sets of tags as Openverse searches a day for one address, so that
 * going back to any of them costs no search.
 */
const keptSearches = 10;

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
/** A refusal says in words when Openverse searches again. */
const refusalSchema = z.object({ detail: z.string() });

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

const searchSchema = z.object({
  words: z.string(),
  /** When a tab asked, in milliseconds since 1970. */
  askedAt: z.int(),
  answered: z.boolean(),
  photos: z.array(z.unknown()),
});
const cacheSchema = z.object({
  /** The newest first. */
  searches: z.array(searchSchema),
  /** Until when Openverse refuses every search, in milliseconds since 1970. */
  limitedUntil: z.int().optional(),
});

type Search = z.infer<typeof searchSchema>;
type CacheEntry = z.infer<typeof cacheSchema>;

export type FoundPhotos = { readonly photos: readonly Photo[] } & (
  | { readonly answered: true }
  | {
      /** Openverse has not answered: the photos are from before. */
      readonly answered: false;
      /** When a tab asks again, in milliseconds since 1970. */
      readonly retryAt: number;
      /** Whether Openverse refuses to search until then. */
      readonly limited: boolean;
    }
);

/** Openverse refuses to search for a while: the address has used its searches. */
class LimitReached extends Error {
  /** In milliseconds. */
  readonly wait: number;

  constructor(wait: number) {
    super(`Openverse searches again in ${wait} ms`);
    this.name = "LimitReached";
    this.wait = wait;
  }
}

/** How long Openverse refuses to search: the last number in its message. */
async function waitOf(refusal: { json(): Promise<unknown> }): Promise<number> {
  const body = refusalSchema.safeParse(await refusal.json().catch(() => null));
  const [, seconds] = /(\d+)\D*$/.exec(body.data?.detail ?? "") ?? [];
  return seconds === undefined ? hour : Number(seconds) * 1000;
}

/** The time on the next full minute: shown as it is, and never too early. */
const nextMinute = (time: number) => Math.ceil(time / minute) * minute;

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
  // Too many requests: the address has made all the searches it may.
  if (answer.status === 429) throw new LimitReached(await waitOf(answer));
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

async function readEntry(cache: StorageArea): Promise<CacheEntry> {
  const { [cacheKey]: stored } = await cache.read([cacheKey]);
  return cacheSchema.safeParse(stored).data ?? { searches: [] };
}

async function update(
  cache: StorageArea,
  change: (entry: CacheEntry) => CacheEntry,
) {
  const entry = await readEntry(cache);
  const changed = change(entry);
  if (changed === entry) return;
  // If it cannot be stored, the next tab asks again, and that is all.
  await cache.write({ [cacheKey]: changed }).catch(() => {});
}

const searchFor = (entry: CacheEntry, words: string) =>
  entry.searches.find((search) => search.words === words);

/**
 * Whether what a search has come to belongs in the cache: a later search has
 * the last word, but an answer is worth more than a search under way.
 */
const replaces = (search: Search, known: Search | undefined) =>
  !known ||
  search.askedAt >= known.askedAt ||
  (search.answered && !known.answered);

/** The cache with a search: the newest first, the oldest go when there are too many. */
function withSearch(entry: CacheEntry, search: Search): CacheEntry {
  if (!replaces(search, searchFor(entry, search.words))) return entry;
  const others = entry.searches.filter(({ words }) => words !== search.words);
  return { ...entry, searches: [search, ...others].slice(0, keptSearches) };
}

/**
 * The cache as it was before a search that Openverse has refused: a refusal
 * does not count, so it holds back no tab. Another tab may have searched since.
 */
function withoutSearch(
  entry: CacheEntry,
  refused: Search,
  before: Search | undefined,
): CacheEntry {
  if (searchFor(entry, refused.words)?.askedAt !== refused.askedAt) {
    return entry;
  }
  const others = entry.searches.filter(({ words }) => words !== refused.words);
  return { ...entry, searches: before ? [before, ...others] : others };
}

/**
 * When the limit of Openverse ends, unless it has. A limit that ends more than
 * a day away comes from a clock that has been set back.
 */
function limitOf(entry: CacheEntry, now: number): number | undefined {
  const until = entry.limitedUntil ?? 0;
  return until > now && until - now <= day ? until : undefined;
}

/** What is known about the words, and whether it is time to search for them. */
function stateOf(
  entry: CacheEntry,
  words: string,
  now: number,
):
  | { readonly due: false; readonly found: FoundPhotos }
  | { readonly due: true; readonly found: FoundPhotos | null } {
  // Commas alone are no tags.
  if (words === "") {
    return { due: false, found: { photos: [], answered: true } };
  }
  const search = searchFor(entry, words);
  const photos = usablePhotos(foundPhotoSchema, search?.photos ?? []);
  // A clock that has been set back makes every search old.
  const age = search ? now - search.askedAt : Infinity;
  const isWithin = (span: number) => age >= 0 && age < span;

  if (search?.answered && isWithin(day)) {
    return { due: false, found: { photos, answered: true } };
  }
  const limitedUntil = limitOf(entry, now);
  if (limitedUntil !== undefined) {
    return {
      due: false,
      found: { photos, answered: false, retryAt: limitedUntil, limited: true },
    };
  }
  if (!search) return { due: true, found: null };
  if (search.answered) return { due: true, found: { photos, answered: true } };
  const found: FoundPhotos = {
    photos,
    answered: false,
    retryAt: search.askedAt + hour,
    limited: false,
  };
  return isWithin(hour) ? { due: false, found } : { due: true, found };
}

/** The photos of the words that the cache has now: another tab may have had more luck. */
const latestPhotos = async (cache: StorageArea, words: string) =>
  usablePhotos(
    foundPhotoSchema,
    searchFor(await readEntry(cache), words)?.photos ?? [],
  );

/** What the last search for the tags has come to, as far as there has been one. */
export async function readFoundPhotos(
  cache: StorageArea,
  tags: string,
  now: Date,
): Promise<FoundPhotos | null> {
  return stateOf(await readEntry(cache), toWords(tags), now.getTime()).found;
}

/**
 * Photos for the tags. Openverse answers ten searches a day for one address and
 * then refuses for a while. So an answer is good for a day, also when nothing
 * has been found, a refusal holds back every search until the time it names,
 * and after any other failure the next try is an hour later.
 */
export async function searchPhotos(
  cache: StorageArea,
  fetch: Fetch,
  tags: string,
  now: Date,
): Promise<FoundPhotos> {
  const words = toWords(tags);
  const askedAt = now.getTime();
  const entry = await readEntry(cache);
  const known = stateOf(entry, words, askedAt);
  if (!known.due) return known.found;

  const before = searchFor(entry, words);
  const asked = {
    words,
    askedAt,
    answered: false,
    photos: before?.photos ?? [],
  };
  // A search counts as a failure until its answer is in: Openverse has counted
  // it, also when the tab closes before the answer.
  await update(cache, (latest) => withSearch(latest, asked));
  try {
    const photos = await findPhotos(fetch, words);
    await update(cache, (latest) =>
      withSearch(latest, { ...asked, answered: true, photos }),
    );
    return { photos, answered: true };
  } catch (error) {
    if (error instanceof LimitReached) {
      // Openverse counts the searches of a day, so it never asks for longer.
      const limitedUntil = Math.min(
        nextMinute(askedAt + error.wait),
        askedAt + day,
      );
      await update(cache, (latest) => ({
        ...withoutSearch(latest, asked, before),
        limitedUntil: Math.max(limitOf(latest, askedAt) ?? 0, limitedUntil),
      }));
      const photos = await latestPhotos(cache, words);
      return { photos, answered: false, retryAt: limitedUntil, limited: true };
    }
    const photos = await latestPhotos(cache, words);
    await update(cache, (latest) => withSearch(latest, { ...asked, photos }));
    return { photos, answered: false, retryAt: askedAt + hour, limited: false };
  }
}

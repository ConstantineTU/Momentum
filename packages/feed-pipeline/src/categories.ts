import type { TimeOfDay } from "@momentum/core/feed";

// The community of Commons has voted every file in these categories one of its
// best. They say what is in a photo; its other categories say when it was taken.
const landscapes = [
  "landscapes",
  "mountains",
  "lakes",
  "beaches",
  "coasts",
  "forests",
  "waterfalls",
  "fog",
  "clouds",
  "snow",
  "volcanoes",
].map((subject) => `Featured pictures of ${subject}`);

// A night sky is in too few of them, so it is looked for where it is.
const nightSkies = [
  "Milky Way Galaxy and a place on Earth",
  "Aurora borealis",
  "Aurora australis",
];
const praised =
  'incategory:"Featured pictures on Wikimedia Commons|Quality images|Valued images"';

/** What to look for on Commons, in the words of its search. */
export const searches: readonly string[] = [
  `incategory:"${landscapes.join("|")}"`,
  ...nightSkies.map((sky) => `deepcat:"${sky}" ${praised}`),
];

const marks: Readonly<Record<Exclude<TimeOfDay, "afternoon">, RegExp>> = {
  night: /\b(?:nights?|milky way|auroras?|aurorae|starry|moonlight)\b/i,
  morning: /\b(?:sunrises?|dawns?|mornings?)\b/i,
  evening: /\b(?:sunsets?|dusks?|evenings?)\b/i,
};
/** Not the day any more, or not yet. */
const halfLight = /\b(?:twilights?|blue hour|golden hour)\b/i;

/**
 * The time of day that the categories of a photo speak of, or the afternoon
 * when they speak of none. Null when they leave a doubt.
 */
export function timeShown(categories: readonly string[]): TimeOfDay | null {
  const spoken = categories.map((name) =>
    (["night", "morning", "evening"] as const).filter((time) =>
      marks[time].test(name),
    ),
  );
  // "Sunsets and sunrises" is about both and tells nothing.
  const certain = new Set(
    spoken.filter((times) => times.length === 1).map(([time]) => time!),
  );
  if (certain.size > 1) return null;

  const [time] = certain;
  if (time) return time;
  const inDoubt =
    spoken.some((times) => times.length > 1) ||
    categories.some((name) => halfLight.test(name));
  return inDoubt ? null : "afternoon";
}

const unwanted = [
  // Not a landscape, although a category says so: an airliner with an aurora
  // painted on it, a car under a sunset, a painting, nine photos in one.
  /\b(?:aircraft|automobiles?|artworks?|paintings?|montages?)\b/i,
  /\bblack and white photographs?\b/i,
  // Free because its author died long ago, like a star chart or a lithograph.
  /^PD-(?:old|art)\b/i,
  // Somebody can be recognized, and has a say in where the photo is shown.
  /^personality rights warning$/i,
  // Commons may delete it soon.
  /^(?:deletion requests|candidates for speedy deletion|copyright violations)\b/i,
  /^media (?:missing permission|without a)\b/i,
];

export const isUnwanted = (categories: readonly string[]): boolean =>
  categories.some((name) => unwanted.some((words) => words.test(name)));

import { createHash } from "node:crypto";
import {
  fillsScreen,
  type Photo,
  photoSchema,
  wikimediaCopies,
} from "@momentum/core/feed";
import { isUnwanted } from "./categories.ts";
import type { CommonsFile } from "./commons-client.ts";
import { findAuthorPage, readText } from "./credits.ts";
import { findLicense } from "./licenses.ts";

const twoWeeks = 14 * 86_400_000;

const isPraised = ({ assessments }: CommonsFile): boolean =>
  ["featured", "quality", "valued"].some((name) => assessments.includes(name));

/**
 * Anybody can change a file or its page. After two weeks others have seen the
 * change, and have taken it back if it was bad.
 */
const isSettled = ({ uploadedAt, editedAt }: CommonsFile, day: Date): boolean =>
  [uploadedAt, editedAt].every(
    (date) => day.getTime() - date.getTime() >= twoWeeks,
  );

const pageOf = (title: string): string =>
  `https://commons.wikimedia.org/wiki/${encodeURIComponent(
    title.replaceAll(" ", "_"),
  ).replace("%3A", ":")}`;

/** The file as a photo for the feed, or null if it breaks one of the rules. */
export function toPhoto(file: CommonsFile, day: Date): Photo | null {
  const name = readText(file.attribution) || readText(file.artist);
  const usable =
    file.mime === "image/jpeg" &&
    fillsScreen(file) &&
    isPraised(file) &&
    isSettled(file, day) &&
    !isUnwanted(file.categories) &&
    !/^unknown author/i.test(name);
  if (!usable) return null;

  const photo = {
    author: { name, url: findAuthorPage(file.artist) },
    license: findLicense(file.license),
    source: pageOf(file.title),
    width: file.width,
    height: file.height,
    images: wikimediaCopies(file.width, (width) =>
      file.thumbnail.replace("/1920px-", `/${width}px-`),
    ),
  };
  // Turns down what a client would turn down, such as a credit without end.
  return photoSchema.safeParse(photo).data ?? null;
}

/** Always the same photos for a day, and others for the next one. */
export function chooseForDay(
  photos: readonly Photo[],
  day: string,
  amount: number,
): Photo[] {
  const rank = ({ source }: Photo) =>
    createHash("sha256").update(`${day} ${source}`).digest("hex");
  return photos
    .map((photo) => ({ photo, rank: rank(photo) }))
    .sort((left, right) => (left.rank < right.rank ? -1 : 1))
    .slice(0, amount)
    .map(({ photo }) => photo);
}

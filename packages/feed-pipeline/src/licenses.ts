import type { Photo } from "@momentum/core/feed";

const home = "https://creativecommons.org";

/**
 * The licence behind a code of Commons such as "cc-by-sa-4.0", if it lets
 * anybody show the photo in an app. The link is made here: the one in the data
 * of a file is written by its uploader.
 */
export function findLicense(code: string): Photo["license"] | null {
  if (code === "cc0") {
    return { name: "CC0 1.0", url: `${home}/publicdomain/zero/1.0/` };
  }
  if (code === "pd") {
    return { name: "Public domain", url: `${home}/publicdomain/mark/1.0/` };
  }

  const [, ...parts] =
    /^cc-(by|by-sa)-(\d\.\d)(?:-([a-z]+))?$/.exec(code) ?? [];
  const given = parts.filter((part) => part !== undefined);
  if (given.length === 0) return null;
  return {
    name: `CC ${given.join(" ").toUpperCase()}`,
    url: `${home}/licenses/${given.join("/")}/`,
  };
}

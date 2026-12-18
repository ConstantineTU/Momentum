// Puts together what GitHub Pages serves: the version of 2021, just as it was
// built then, and the feed of backgrounds beside it.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { parseArgs } from "node:util";

/** The last commit of the branch gh-pages, which nobody is to change. */
const commitOf2021 = "8fddecabafcc2db8924926be9a3e43a7645033b6";

function checkCopy(folder, commit) {
  const git = (...args) =>
    execFileSync("git", ["-C", folder, ...args], { encoding: "utf8" }).trim();

  const found = git("rev-parse", "HEAD");
  if (found !== commit) {
    throw new Error(`The version of 2021 is at ${found}, not at ${commit}.`);
  }
  const changes = git("status", "--porcelain", "--ignored");
  if (changes) {
    throw new Error(`The version of 2021 has been changed:\n${changes}`);
  }
}

// The songs of 2021 are not free to publish, so its player stays silent.
const isPublic = (path) =>
  basename(path) !== ".git" && extname(path).toLowerCase() !== ".mp3";

/** Makes the folder `out`, which must not be there yet. */
export async function assembleSite({ oldSite, commit, feed, out }) {
  checkCopy(oldSite, commit);
  await mkdir(out);
  await cp(oldSite, out, { recursive: true, filter: isPublic });

  const hasFeed = existsSync(feed);
  // Installed copies ask for this very address.
  if (hasFeed) await cp(feed, join(out, "feed", "v1", "feed.json"));
  return { hasFeed };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      old: { type: "string" },
      feed: { type: "string" },
      out: { type: "string" },
    },
  });
  const { hasFeed } = await assembleSite({
    oldSite: values.old,
    commit: commitOf2021,
    feed: values.feed,
    out: values.out,
  });
  console.log(hasFeed ? "The site is ready." : "The site has no feed today.");
}

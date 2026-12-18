// Puts together what GitHub Pages serves: the web demo at the root, the
// version of 2021 under /2021/ just as it was built then, and the feed of
// backgrounds beside them.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile } from "node:fs/promises";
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

/** The version of 2021 moves to a folder, so its page must not ask for /. */
async function checkRelativePaths(folder) {
  const page = await readFile(join(folder, "index.html"), "utf8");
  const fromRoot = page.match(/(?:src|href)="\/(?!\/)[^"]*"/g);
  if (fromRoot) {
    throw new Error(`The version of 2021 asks for the root: ${fromRoot}`);
  }
}

// The songs and one font of 2021 are not free to publish, so its player stays
// silent and some of its text takes another font.
const notFree = new Set(["arial-mt.woff"]);
const isPublic = (path) =>
  basename(path) !== ".git" &&
  extname(path).toLowerCase() !== ".mp3" &&
  !notFree.has(basename(path).toLowerCase());

/** Makes the folder `out`, which must not be there yet. */
export async function assembleSite({ demo, oldSite, commit, feed, out }) {
  if (!existsSync(join(demo, "index.html"))) {
    throw new Error(`There is no built demo in ${demo}.`);
  }
  checkCopy(oldSite, commit);
  await checkRelativePaths(oldSite);
  await mkdir(out);
  await cp(demo, out, { recursive: true });
  await cp(oldSite, join(out, "2021"), { recursive: true, filter: isPublic });

  const hasFeed = existsSync(feed);
  // Installed copies ask for this very address.
  if (hasFeed) await cp(feed, join(out, "feed", "v1", "feed.json"));
  return { hasFeed };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      demo: { type: "string" },
      old: { type: "string" },
      feed: { type: "string" },
      out: { type: "string" },
    },
  });
  const { hasFeed } = await assembleSite({
    demo: values.demo,
    oldSite: values.old,
    commit: commitOf2021,
    feed: values.feed,
    out: values.out,
  });
  console.log(hasFeed ? "The site is ready." : "The site has no feed today.");
}

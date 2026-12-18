import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import {
  appendFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, test } from "vitest";
import { assembleSite } from "./assemble-site.mjs";

let folder: string;
let commit: string;
const inFolder = (...parts: readonly string[]) => join(folder, ...parts);
const git = (...args: readonly string[]) =>
  execFileSync(
    "git",
    [
      ...["-C", inFolder("old")],
      ...["-c", "user.name=Test", "-c", "user.email=test@example.com"],
      ...args,
    ],
    { encoding: "utf8" },
  ).trim();
const put = async (name: string, text: string) => {
  await mkdir(dirname(inFolder(name)), { recursive: true });
  await writeFile(inFolder(name), text);
};

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "momentum-site-"));
  await put("old/index.html", "The version of 2021");
  await put("old/js/app.min.js", "play()");
  await put("old/assets/sounds/Redial.mp3", "a song");
  await put("old/assets/sounds/LOUD.MP3", "another song");
  await put("old/assets/fonts/Arial-MT.woff", "a font of Monotype");
  git("init", "--quiet");
  git("add", ".");
  git("commit", "--quiet", "--message", "Build");
  commit = git("rev-parse", "HEAD");
  await put("feed/feed.json", '{"version":1}');
  await put("demo/index.html", "The demo");
  await put("demo/assets/app.js", "start()");
});

const assemble = () =>
  assembleSite({
    demo: inFolder("demo"),
    oldSite: inFolder("old"),
    commit,
    feed: inFolder("feed", "feed.json"),
    out: inFolder("site"),
  });
const siteFiles = async () =>
  (await readdir(inFolder("site"), { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => path.slice(inFolder("site").length + 1))
    .map((path) => path.replaceAll("\\", "/"))
    .sort();

test("the demo is at the root, the version of 2021 under /2021/ without its songs, and the feed beside them", async () => {
  expect(await assemble()).toEqual({ hasFeed: true });

  expect(await siteFiles()).toEqual([
    "2021/index.html",
    "2021/js/app.min.js",
    "assets/app.js",
    "feed/v1/feed.json",
    "index.html",
  ]);
  const read = (name: string) => readFile(inFolder("site", name), "utf8");
  expect(await read("index.html")).toBe("The demo");
  expect(await read("2021/index.html")).toBe("The version of 2021");
  expect(await read("feed/v1/feed.json")).toBe('{"version":1}');
});

test("a day without a feed has a site without one", async () => {
  await writeFile(inFolder("feed", "other.json"), "{}");

  const outcome = await assembleSite({
    demo: inFolder("demo"),
    oldSite: inFolder("old"),
    commit,
    feed: inFolder("feed", "missing.json"),
    out: inFolder("site"),
  });

  expect(outcome).toEqual({ hasFeed: false });
  expect(await siteFiles()).toEqual([
    "2021/index.html",
    "2021/js/app.min.js",
    "assets/app.js",
    "index.html",
  ]);
});

test("there is no site without a built demo", async () => {
  const outcome = assembleSite({
    demo: inFolder("missing"),
    oldSite: inFolder("old"),
    commit,
    feed: inFolder("feed", "feed.json"),
    out: inFolder("site"),
  });

  await expect(outcome).rejects.toThrow(/demo/);
  expect(existsSync(inFolder("site"))).toBe(false);
});

describe("there is no site when the version of 2021", () => {
  test("is at another commit", async () => {
    await appendFile(inFolder("old", "index.html"), "!");
    git("commit", "--quiet", "--all", "--message", "Change");

    await expect(assemble()).rejects.toThrow(commit);
    expect(existsSync(inFolder("site"))).toBe(false);
  });

  test("asks for the root, which it would not find under /2021/", async () => {
    await put("old/index.html", '<script src="/js/app.min.js"></script>');
    git("commit", "--quiet", "--all", "--message", "Absolute");

    const outcome = assembleSite({
      demo: inFolder("demo"),
      oldSite: inFolder("old"),
      commit: git("rev-parse", "HEAD"),
      feed: inFolder("feed", "feed.json"),
      out: inFolder("site"),
    });

    await expect(outcome).rejects.toThrow("/js/app.min.js");
    expect(existsSync(inFolder("site"))).toBe(false);
  });

  test.each([
    { change: "has a changed file", name: "old/index.html" },
    { change: "has a file of its own", name: "old/new.html" },
  ])("$change", async ({ name }) => {
    await put(name, "Something else");

    await expect(assemble()).rejects.toThrow(/changed/);
    expect(existsSync(inFolder("site"))).toBe(false);
  });
});

test("a folder that is there already is left alone", async () => {
  await put("site/index.html", "Something of mine");

  await expect(assemble()).rejects.toThrow();
  expect(await siteFiles()).toEqual(["index.html"]);
});

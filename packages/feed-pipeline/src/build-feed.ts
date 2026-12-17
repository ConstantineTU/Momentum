import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { type Feed, readFeed, type TimeOfDay } from "@momentum/core/feed";
import { searches, timeShown } from "./categories.ts";
import { type CommonsFile, createCommons } from "./commons-client.ts";
import { chooseForDay, toPhoto } from "./select.ts";

/** As many as the version of 2021 had. */
const photosPerTime = 20;

function assemble(files: readonly CommonsFile[], date: string): Feed {
  const day = new Date(date);
  const candidates = files.flatMap((file) => {
    const time = timeShown(file.categories);
    const photo = toPhoto(file, day);
    return time && photo ? [{ time, photo }] : [];
  });
  const choose = (time: TimeOfDay) => {
    const photos = candidates
      .filter((candidate) => candidate.time === time)
      .map(({ photo }) => photo);
    if (photos.length < photosPerTime) {
      throw new Error(
        `Only ${photos.length} photos show the ${time}, and a feed needs ${photosPerTime}.`,
      );
    }
    console.log(`${time}: ${photosPerTime} of ${photos.length} photos`);
    return chooseForDay(photos, date, photosPerTime);
  };

  return {
    version: 1,
    date,
    photos: {
      night: choose("night"),
      morning: choose("morning"),
      afternoon: choose("afternoon"),
      evening: choose("evening"),
    },
  };
}

/** Writes feed.json into the folder, or throws and writes nothing. */
export async function run(
  args: readonly string[],
  access: Pick<Parameters<typeof createCommons>[0], "fetch" | "wait">,
): Promise<void> {
  const { values } = parseArgs({
    args: [...args],
    options: {
      out: { type: "string" },
      date: { type: "string", default: new Date().toISOString().slice(0, 10) },
      contact: { type: "string" },
    },
  });
  const { out, date, contact } = values;
  if (!out) throw new Error("--out has to name the folder for feed.json.");
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new Error("--date has to look like 2026-12-17.");
  }

  const commons = createCommons({ ...access, contact });
  const files = new Map<string, CommonsFile>();
  for (const search of searches) {
    for (const file of await commons.search(search)) {
      files.set(file.title, file);
    }
  }
  const feed = assemble([...files.values()], date);
  if (!isDeepStrictEqual(readFeed(feed), feed)) {
    throw new Error("A client would not take the whole feed.");
  }

  await mkdir(out, { recursive: true });
  await writeFile(join(out, "feed.json"), JSON.stringify(feed));
}

if (import.meta.main) {
  await run(process.argv.slice(2), { fetch, wait: (time) => wait(time) });
}

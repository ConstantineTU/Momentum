import type { FileStore } from "@momentum/core";
import {
  isTooBig,
  type KeepProblem,
  keepFile,
} from "../../../platform/own-files.ts";
import { playsHere } from "./plays-here.ts";

export const trackProblems = [
  "notPlayable",
  "tooBig",
  "noRoom",
  "notSaved",
] as const satisfies readonly ("tooBig" | "notPlayable" | KeepProblem)[];

export type TrackProblem = (typeof trackProblems)[number];

/** How a batch of files went. */
export interface ImportSummary {
  readonly total: number;
  /** What kept a file out, for each file that stayed out. */
  readonly refused: readonly TrackProblem[];
}

async function addOwnTrack(
  store: FileStore,
  file: File,
): Promise<TrackProblem | null> {
  if (isTooBig(file)) return "tooBig";
  if (!(await playsHere(file))) return "notPlayable";
  return keepFile(store, { kind: "track", name: file.name }, file);
}

/** Copies the music of the user into the browser. */
export async function addOwnTracks(
  store: FileStore,
  files: readonly File[],
): Promise<ImportSummary> {
  const problems: (TrackProblem | null)[] = [];
  // One by one: a file is read whole to be copied.
  for (const file of files) problems.push(await addOwnTrack(store, file));
  return {
    total: files.length,
    refused: problems.filter((problem) => problem !== null),
  };
}

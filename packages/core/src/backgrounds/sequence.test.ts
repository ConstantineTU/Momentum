import { expect, test } from "vitest";
import type { WithId } from "../storage/by-age.ts";
import type { HistoryEntry, KeptPhoto } from "./history.ts";
import { type Stop, stepsBack, stepsForward, type Trail } from "./sequence.ts";

const kept = (fileId: string): KeptPhoto => ({ from: "own", fileId });
/** A record of the history under the name of its photo. */
const entry = (name: string, shownAt: number): WithId<HistoryEntry> => ({
  id: name,
  photo: kept(name),
  shownAt,
});
const stop = (name: string, shownAt: number): Stop => ({
  key: name,
  photo: kept(name),
  shownAt,
});
/** The history, the photo shown last first, as the app reads it. */
const historyOf = (...entries: WithId<HistoryEntry>[]) =>
  entries.toSorted((left, right) => right.shownAt - left.shownAt);
const names = (steps: readonly { readonly stop: Stop }[]) =>
  steps.map(({ stop: { key } }) => key);

test("back from a tab brings the photo that a closed tab showed before", () => {
  // Tab A showed X and is closed; tab B shows Y.
  const history = historyOf(entry("X", 1000), entry("Y", 2000));

  const [step] = stepsBack(history, stop("Y", 2000), []);

  expect(step).toEqual({ stop: stop("X", 1000), trail: [stop("Y", 2000)] });
});

test("two steps back and two forward come to the start, and the third brings a new photo", () => {
  const history = historyOf(
    entry("A", 1000),
    entry("B", 2000),
    entry("C", 3000),
  );
  let place: Stop = stop("C", 3000);
  let trail: Trail = [];
  const take = (steps: readonly { stop: Stop; trail: Trail }[]) => {
    ({ stop: place, trail } = steps[0]!);
  };

  take(stepsBack(history, place, trail));
  take(stepsBack(history, place, trail));
  expect(place).toEqual(stop("A", 1000));

  take(stepsForward(trail));
  expect(place).toEqual(stop("B", 2000));
  take(stepsForward(trail));
  expect(place).toEqual(stop("C", 3000));

  expect(stepsForward(trail)).toEqual([]);
});

test("the photos that back may bring come nearest first, so that one that fails gives way to the one before it", () => {
  const history = historyOf(
    entry("A", 1000),
    entry("B", 2000),
    entry("C", 3000),
  );
  const trail = [stop("D", 4000)];

  const steps = stepsBack(history, stop("C", 3000), trail);

  expect(names(steps)).toEqual(["B", "A"]);
  for (const step of steps) {
    expect(step.trail).toEqual([stop("D", 4000), stop("C", 3000)]);
  }
});

test("forward goes along the trail, nearest first, and leaves the stops before the one it brings", () => {
  const trail = [stop("C", 3000), stop("B", 2000)];

  expect(stepsForward(trail)).toEqual([
    { stop: stop("B", 2000), trail: [stop("C", 3000)] },
    { stop: stop("C", 3000), trail: [] },
  ]);
});

test("back has nowhere to go from the oldest photo", () => {
  const history = historyOf(entry("A", 1000), entry("B", 2000));

  expect(stepsBack(history, stop("A", 1000), [])).toEqual([]);
});

test("records that another tab adds do not move this tab along its trail", () => {
  const before = historyOf(entry("A", 1000), entry("B", 2000));
  const [{ stop: place, trail }] = stepsBack(before, stop("B", 2000), []) as [
    { stop: Stop; trail: Trail },
  ];

  // Another tab shows two new photos and A again.
  const after = historyOf(
    entry("A", 5000),
    entry("B", 2000),
    entry("E", 3000),
    entry("F", 4000),
  );

  expect(names(stepsForward(trail))).toEqual(["B"]);
  expect(stepsBack(after, place, trail)).toEqual([]);
});

test("back goes on from the time that this tab showed the photo, also after another tab shows it again", () => {
  // This tab showed X at 2000. Another tab showed Z, and then X again.
  const history = historyOf(
    entry("W", 1000),
    entry("Z", 2500),
    entry("X", 3000),
  );

  expect(names(stepsBack(history, stop("X", 2000), []))).toEqual(["W"]);
});

import type { WithId } from "../storage/by-age.ts";
import type { HistoryEntry, KeptPhoto } from "./history.ts";

/** A photo where a tab stands or has stood. */
export interface Stop {
  /** The key of the photo, as the history knows it. */
  readonly key: string;
  readonly photo: KeptPhoto;
  /**
   * When this tab showed the photo, in milliseconds since 1970. Back goes on
   * from here, also once another tab shows the photo again and moves its
   * record to the top.
   */
  readonly shownAt: number;
}

/**
 * The photos that a tab has gone back from, the nearest last. Forward goes
 * along them before it brings a new photo. Each tab keeps its own, so that
 * the photos of other tabs do not move it.
 */
export type Trail = readonly Stop[];

/** Where a step may go, and the trail that it leaves. */
export interface Step {
  readonly stop: Stop;
  readonly trail: Trail;
}

/**
 * Where back may go from the photo on the screen, the nearest first: the
 * records of the history shown before this tab showed it. A photo that cannot
 * be shown gives way to the one after it in the list. Going back changes no
 * record, so the history keeps its order.
 *
 * @param history The records, the photo shown last first.
 */
export const stepsBack = (
  history: readonly WithId<HistoryEntry>[],
  from: Stop,
  trail: Trail,
): Step[] =>
  history
    .filter(
      ({ id: key, shownAt }) => key !== from.key && shownAt < from.shownAt,
    )
    .map(({ id: key, photo, shownAt }) => ({
      stop: { key, photo, shownAt },
      trail: [...trail, from],
    }));

/**
 * Where forward may go along the trail, the nearest first. When there is
 * nowhere, or no photo there can be shown, a new photo comes.
 */
export const stepsForward = (trail: Trail): Step[] =>
  trail
    .map((stop, index) => ({ stop, trail: trail.slice(0, index) }))
    .reverse();

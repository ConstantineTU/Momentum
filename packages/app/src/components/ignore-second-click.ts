import type { MouseEvent } from "react";

/**
 * For `onClickCapture` of a list whose items move when one of them goes away:
 * by the second click of a double or triple click another item is under the
 * pointer, so only the first click of a burst counts.
 */
export function ignoreSecondClick(event: MouseEvent): void {
  if (event.detail < 2) return;
  event.preventDefault();
  event.stopPropagation();
}

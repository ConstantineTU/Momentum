import type { MouseEvent } from "react";

/**
 * For `onClickCapture` of a list whose items move when one of them goes away:
 * by the second click of a double click another item is under the pointer.
 */
export function ignoreSecondClick(event: MouseEvent): void {
  if (event.detail !== 2) return;
  event.preventDefault();
  event.stopPropagation();
}

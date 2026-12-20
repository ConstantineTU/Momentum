import { settings } from "@momentum/core";
import { useEffect, useEffectEvent, useRef } from "react";
import { useSetting } from "../../platform/PlatformProvider.tsx";
import { useVisible } from "../../platform/use-visible.ts";

const minute = 60_000;

/**
 * Goes forward by itself after the chosen time that the user has seen this
 * tab. A hidden tab stops the count and goes on from what was left. Any change
 * of the photo, `photoKey` being the one on the page, starts the count again.
 * Where there is no way forward, `forward` does nothing and the count begins
 * anew. With the setting off, no timer is kept.
 */
export function useAutoChange(
  forward: () => void,
  photoKey: string | undefined,
): void {
  const choice = useSetting(settings.autoChange);
  const visible = useVisible();
  const interval = choice === "off" ? 0 : Number(choice) * minute;
  const left = useRef(interval);
  const goForward = useEffectEvent(forward);

  useEffect(() => {
    left.current = interval;
  }, [interval, photoKey]);

  useEffect(() => {
    if (interval === 0 || !visible) return;
    let timer: ReturnType<typeof setTimeout>;
    let due = 0;
    const wait = (time: number) => {
      due = Date.now() + time;
      timer = setTimeout(() => {
        goForward();
        wait(interval);
      }, time);
    };
    wait(left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(due - Date.now(), 0);
    };
  }, [interval, visible, photoKey]);
}

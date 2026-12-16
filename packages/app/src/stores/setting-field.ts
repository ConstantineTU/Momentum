import type { SingleRecord } from "@momentum/core";
import { type ChangeEvent, useEffect, useState } from "react";
import { useSetting, useSettings } from "../platform/PlatformProvider.tsx";

/**
 * Keeps the latest text until `flush` hands it to `save`. With a delay a pause
 * of that length in typing does the same.
 */
function createPendingSave(save: (text: string) => void, delay?: number) {
  let waiting: {
    readonly text: string;
    readonly timer: ReturnType<typeof setTimeout> | undefined;
  } | null = null;

  const flush = () => {
    if (!waiting) return;
    const { text, timer } = waiting;
    clearTimeout(timer);
    waiting = null;
    save(text);
  };
  const schedule = (text: string) => {
    clearTimeout(waiting?.timer);
    const timer = delay === undefined ? undefined : setTimeout(flush, delay);
    waiting = { text, timer };
  };
  return { flush, schedule };
}

/**
 * Props for a text field that edits a setting. The text is stored, without the
 * spaces around it, when the field is left or goes away with its panel or page;
 * with a `saveDelay` in milliseconds also after a pause in typing. Without any
 * text the setting returns to its default.
 */
export function useSettingField(
  record: SingleRecord<string>,
  saveDelay?: number,
) {
  const settings = useSettings();
  const stored = useSetting(record);
  // While the field has focus it shows the draft, whatever other tabs store.
  const [draft, setDraft] = useState<string | null>(null);
  const [pendingSave] = useState(() =>
    createPendingSave((text) => {
      const trimmed = text.trim();
      void (trimmed ? settings.save(record, trimmed) : settings.reset(record));
    }, saveDelay),
  );

  useEffect(() => {
    window.addEventListener("pagehide", pendingSave.flush);
    return () => {
      window.removeEventListener("pagehide", pendingSave.flush);
      pendingSave.flush();
    };
  }, [pendingSave]);

  return {
    value: draft ?? stored,
    onFocus: () => setDraft(stored),
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setDraft(event.target.value);
      pendingSave.schedule(event.target.value);
    },
    onBlur: () => {
      pendingSave.flush();
      setDraft(null);
    },
  };
}

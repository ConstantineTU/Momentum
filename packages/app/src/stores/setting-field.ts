import type { SingleRecord } from "@momentum/core";
import { type ChangeEvent, useEffect, useState } from "react";
import { useSetting, useSettings } from "../platform/PlatformProvider.tsx";

const saveDelay = 500;

/** Calls `save` with the latest text after a pause, or at once on `flush`. */
function createDelayedSave(save: (text: string) => void) {
  let waiting: { text: string; timer: ReturnType<typeof setTimeout> } | null =
    null;

  const flush = () => {
    if (!waiting) return;
    const { text, timer } = waiting;
    clearTimeout(timer);
    waiting = null;
    save(text);
  };
  const schedule = (text: string) => {
    clearTimeout(waiting?.timer);
    waiting = { text, timer: setTimeout(flush, saveDelay) };
  };
  return { flush, schedule };
}

/**
 * Props for a text field that edits a setting. Text is stored after a pause in
 * typing, or at once when the field is left or goes away with its panel or page.
 */
export function useSettingField(record: SingleRecord<string>) {
  const settings = useSettings();
  const stored = useSetting(record);
  // While the field has focus it shows the draft, whatever other tabs store.
  const [draft, setDraft] = useState<string | null>(null);
  const [delayedSave] = useState(() =>
    createDelayedSave((text) => void settings.save(record, text)),
  );

  useEffect(() => {
    window.addEventListener("pagehide", delayedSave.flush);
    return () => {
      window.removeEventListener("pagehide", delayedSave.flush);
      delayedSave.flush();
    };
  }, [delayedSave]);

  return {
    value: draft ?? stored,
    onFocus: () => setDraft(stored),
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setDraft(event.target.value);
      delayedSave.schedule(event.target.value);
    },
    onBlur: () => {
      delayedSave.flush();
      setDraft(null);
    },
  };
}

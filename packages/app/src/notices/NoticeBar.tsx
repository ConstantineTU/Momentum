import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type english from "../i18n/en.json";
import { useSettings, useShell } from "../platform/PlatformProvider.tsx";

/**
 * What the notices call a stored record: the part of its key after the area,
 * which is the same for a group of records such as the widget switches.
 */
export const dataName = (key: string) =>
  key.split("/")[1] as keyof typeof english.data;

/** Everything the app has to say about itself, the most important first. */
export function NoticeBar({ className }: { readonly className?: string }) {
  const [translate, i18n] = useTranslation();
  const { notice } = useShell();
  const settings = useSettings();
  const { loaded, readOnly, setAside, unsaved } = useSyncExternalStore(
    settings.subscribe,
    settings.getState,
  );

  const listNames = (keys: readonly string[]) => {
    const names = new Set(
      keys.map((key) => translate(`data.${dataName(key)}`)),
    );
    return new Intl.ListFormat(i18n.language).format(names);
  };
  const messages = [
    !loaded && translate("notices.notLoaded"),
    readOnly && translate("notices.readOnly"),
    setAside.length > 0 &&
      translate("notices.setAside", { names: listNames(setAside) }),
    // While the area is read-only, its own notice says why nothing is saved.
    unsaved.length > 0 &&
      !readOnly &&
      translate("notices.unsaved", { names: listNames(unsaved) }),
    notice,
  ].filter(Boolean);

  // The region stays when it is empty, so that screen readers announce what
  // appears in it.
  return (
    <div role="status" className={className}>
      {messages.length > 0 && (
        <ul className="mx-auto flex scrim w-fit max-w-2xl flex-col gap-2 rounded-xl px-4 py-3 text-sm">
          {messages.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

import type { RecordStore } from "@momentum/core";
import { type ReactNode, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type english from "../i18n/en.json";
import {
  useFileState,
  useLocalData,
  useSettings,
} from "../platform/PlatformProvider.tsx";

/**
 * What the notices call a stored record. Settings have names of their own;
 * tasks go by the name of their list, and so do the widget switches.
 */
export function dataName(key: string) {
  const [group, name] = key.split("/");
  return (group === "settings" ? name : group) as keyof typeof english.data;
}

/** What the app has to say about one of its stores, the most important first. */
function useStoreNotices(
  store: RecordStore,
  data: "settings" | "localData",
): readonly (string | false)[] {
  const [translate, i18n] = useTranslation();
  const { loaded, readOnly, setAside, unsaved } = useSyncExternalStore(
    store.subscribe,
    store.getState,
  );

  const listNames = (keys: readonly string[]) => {
    const names = new Set(
      keys.map((key) => translate(`data.${dataName(key)}`)),
    );
    return new Intl.ListFormat(i18n.language).format(names);
  };
  return [
    !loaded && translate(`notices.notLoaded.${data}`),
    readOnly && translate(`notices.readOnly.${data}`),
    setAside.length > 0 &&
      translate(`notices.setAside.${data}`, { names: listNames(setAside) }),
    // While the area is read-only, its own notice says why nothing is saved.
    unsaved.length > 0 &&
      !readOnly &&
      translate("notices.unsaved", { names: listNames(unsaved) }),
  ];
}

export function NoticeBar({
  notice,
  className,
}: {
  /** Comes after what the stores have to say, and draws its own frame. */
  readonly notice?: ReactNode;
  readonly className?: string;
}) {
  const aboutSettings = useStoreNotices(useSettings(), "settings");
  const aboutLocalData = useStoreNotices(useLocalData(), "localData");
  const [translate] = useTranslation();
  const isOutdated = useFileState() === "outdated";
  const messages = [
    ...aboutSettings,
    ...aboutLocalData,
    isOutdated && translate("notices.outdatedFiles"),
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
      {/* It may draw nothing, as once it has been closed. */}
      {notice}
    </div>
  );
}

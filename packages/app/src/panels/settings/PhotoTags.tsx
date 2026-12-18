import { formatTime, maxTagsLength, settings } from "@momentum/core";
import { Input } from "@momentum/ui";
import { useTranslation } from "react-i18next";
import { useLocale } from "../../i18n/use-locale.ts";
import { useSetting } from "../../platform/PlatformProvider.tsx";
import { useSettingField } from "../../stores/setting-field.ts";
import { useFoundPhotos } from "../../widgets/background/use-found-photos.ts";

/** The tags to look for photos with, and what comes of it. */
export function PhotoTags() {
  const [translate] = useTranslation();
  // Stored when the field is left: every search counts, see searchPhotos.
  const field = useSettingField(settings.openverseTags);

  return (
    <div className="flex flex-col gap-2">
      <Input
        aria-label={translate("tags.label")}
        placeholder={translate("tags.placeholder")}
        maxLength={maxTagsLength}
        autoComplete="off"
        onKeyDown={({ key, currentTarget }) => {
          if (key === "Enter") currentTarget.blur();
        }}
        {...field}
      />
      <p role="status">{useSearchMessage()}</p>
      <p className="mt-2 text-muted-foreground">{translate("tags.about")}</p>
    </div>
  );
}

const isToday = (time: Date) =>
  time.toDateString() === new Date().toDateString();

function useSearchMessage(): string {
  const [translate] = useTranslation();
  const locale = useLocale();
  const tags = useSetting(settings.openverseTags);
  const { photos, outcome, isPending, isSearching } = useFoundPhotos(tags);

  if (tags === "") return translate("tags.none");
  if (photos.length > 0) {
    return translate("tags.found", { count: photos.length });
  }
  // Without an outcome, the search waits for the tab to be seen or for a network.
  if (isPending || isSearching || outcome === null) {
    return translate("tags.searching");
  }
  if (outcome.answered) return translate("tags.nothing");
  const retryAt = new Date(outcome.retryAt);
  const when = translate(isToday(retryAt) ? "tags.today" : "tags.tomorrow", {
    time: formatTime(retryAt, locale),
  });
  return translate(outcome.limited ? "tags.limited" : "tags.failed", { when });
}

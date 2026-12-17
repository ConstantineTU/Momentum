import { maxTagsLength, settings } from "@momentum/core";
import { Input } from "@momentum/ui";
import { useTranslation } from "react-i18next";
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

function useSearchMessage(): string {
  const [translate] = useTranslation();
  const tags = useSetting(settings.openverseTags);
  const { photos, isPending, isSearching, answered } = useFoundPhotos(tags);

  if (tags === "") return translate("tags.none");
  if (photos.length > 0) {
    return translate("tags.found", { count: photos.length });
  }
  if (isPending || isSearching) return translate("tags.searching");
  return translate(answered ? "tags.nothing" : "tags.unavailable");
}

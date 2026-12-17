import { settings } from "@momentum/core";
import { useTranslation } from "react-i18next";
import { Segments } from "../../components/Segments.tsx";
import { useSetting, useSettings } from "../../platform/PlatformProvider.tsx";
import { OwnPhotos } from "./OwnPhotos.tsx";
import { PhotoTags } from "./PhotoTags.tsx";

const sources = ["feed", "own-photos", "openverse"] as const;

/** Where the photos behind the page come from. */
export function ImagesSection() {
  const [translate] = useTranslation();
  const store = useSettings();
  const source = useSetting(settings.backgroundSource);

  return (
    <>
      <Segments
        legend={translate("images.source")}
        name="background source"
        options={sources.map((name) => ({
          value: name,
          label: translate(`images.${name}`),
        }))}
        value={source}
        onChange={(next) => void store.save(settings.backgroundSource, next)}
      />
      {source === "feed" && (
        <p className="text-muted-foreground">{translate("images.aboutFeed")}</p>
      )}
      {source === "own-photos" && <OwnPhotos />}
      {source === "openverse" && <PhotoTags />}
    </>
  );
}

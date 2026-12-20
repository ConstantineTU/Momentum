import { autoChangeChoices, settings } from "@momentum/core";
import { Switch } from "@momentum/ui";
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
  const motion = useSetting(settings.photoMotion);
  const autoChange = useSetting(settings.autoChange);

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
      <div>
        <label className="flex h-11 cursor-pointer items-center justify-between gap-4 sm:h-9">
          {translate("images.motion")}
          <Switch
            aria-describedby="photo-motion-hint"
            checked={motion}
            onCheckedChange={(checked) =>
              void store.save(settings.photoMotion, checked)
            }
          />
        </label>
        <p id="photo-motion-hint" className="text-muted-foreground">
          {translate("images.motionHint")}
        </p>
      </div>
      <Segments
        legend={translate("images.autoChange")}
        name="automatic photo change"
        options={autoChangeChoices.map((choice) => ({
          value: choice,
          label:
            choice === "off"
              ? translate("images.autoOff")
              : translate("images.autoMinutes", { minutes: choice }),
        }))}
        value={autoChange}
        onChange={(next) => void store.save(settings.autoChange, next)}
      />
    </>
  );
}

import { settings } from "@momentum/core";
import { Button } from "@momentum/ui";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { retroIcon, retroIconButton } from "../../components/retro.ts";
import { useSetting } from "../../platform/PlatformProvider.tsx";
import { Attribution } from "./Attribution.tsx";
import type { ShownPhoto } from "./find-photo.ts";
import { useBackground } from "./use-background.ts";

const arrows = [
  {
    name: "previous",
    way: "back",
    icon: ChevronLeftIcon,
    side: "roomy:left-4",
  },
  {
    name: "next",
    way: "forward",
    icon: ChevronRightIcon,
    side: "roomy:right-4",
  },
] as const;

/** The photo behind the page, its credit and the arrows to other photos. */
export function Background() {
  const [translate] = useTranslation();
  const background = useBackground();
  const { shown, loading } = background;
  const isOpen = {
    back: background.canGoBack,
    forward: background.canGoForward,
  };

  return (
    <>
      {shown && <Picture shown={shown} />}
      <div className="flex items-center gap-2">
        {arrows.map(({ name, way, icon: Icon, side }) => (
          <Button
            key={name}
            variant="scrim"
            size="icon"
            className={`aria-disabled:opacity-50 roomy:fixed roomy:top-1/2 roomy:-translate-y-1/2 ${side} ${retroIconButton}`}
            aria-label={translate(`background.${name}`)}
            aria-busy={loading}
            // Not the disabled attribute, which would take the focus away.
            aria-disabled={!isOpen[way]}
            onClick={() => background[way]()}
          >
            <Icon className={retroIcon} />
          </Button>
        ))}
        {shown && <Attribution {...shown} />}
      </div>
    </>
  );
}

/**
 * The slow drift of a photo, one name for each corner. Whole class names, so
 * that Tailwind finds them. The keyframes are in the styles of the app.
 */
const drifts = [
  "motion-safe:animate-[photo-drift-0_40s_ease-out_forwards]",
  "motion-safe:animate-[photo-drift-1_40s_ease-out_forwards]",
  "motion-safe:animate-[photo-drift-2_40s_ease-out_forwards]",
  "motion-safe:animate-[photo-drift-3_40s_ease-out_forwards]",
] as const;

/** The same photo always drifts the same way: a corner from its key. */
const driftOf = (key: string) =>
  drifts[
    [...key].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) %
      drifts.length
  ];

/**
 * Fades every new picture in over the ones before, which then go. The first
 * one is there with the page. Each picture drifts slowly inside its layer, so
 * that the end of the drift is not taken for the end of the fade.
 */
function Picture({ shown }: { readonly shown: ShownPhoto }) {
  const { url, key: photoKey } = shown;
  const hasMotion = useSetting(settings.photoMotion);
  const [layers, setLayers] = useState([{ key: 0, url, photoKey }]);
  const top = layers.at(-1)!;
  if (top.url !== url) {
    setLayers([...layers, { key: top.key + 1, url, photoKey }]);
  }
  const removeBelow = (upper: number) => {
    for (const { key, url: covered } of layers) {
      // Lets go of an own photo. Other addresses do not mind.
      if (key < upper) URL.revokeObjectURL(covered);
    }
    setLayers((all) => all.filter(({ key }) => key >= upper));
  };

  return (
    <div className="fixed inset-0 -z-10">
      {layers.map((layer) => (
        <div
          key={layer.key}
          className={`absolute inset-0 overflow-hidden ${layer.key > 0 ? "animate-in duration-1000 fade-in-0" : ""}`}
          onAnimationEnd={(event) => {
            // The drift of the picture inside ends too, and covers nothing.
            if (event.target === event.currentTarget) removeBelow(layer.key);
          }}
        >
          <img
            src={layer.url}
            alt=""
            className={`size-full object-cover ${hasMotion ? driftOf(layer.photoKey) : ""}`}
          />
        </div>
      ))}
    </div>
  );
}

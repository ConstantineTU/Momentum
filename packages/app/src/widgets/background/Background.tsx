import { Button } from "@momentum/ui";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { retroIcon, retroIconButton } from "../../components/retro.ts";
import { Attribution } from "./Attribution.tsx";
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
      {shown && <Picture url={shown.url} />}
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
 * Fades every new picture in over the ones before, which then go. The first
 * one is there with the page.
 */
function Picture({ url }: { readonly url: string }) {
  const [layers, setLayers] = useState([{ key: 0, url }]);
  const top = layers.at(-1)!;
  if (top.url !== url) setLayers([...layers, { key: top.key + 1, url }]);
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
        <img
          key={layer.key}
          src={layer.url}
          alt=""
          className={`absolute inset-0 size-full object-cover ${layer.key > 0 ? "animate-in duration-1000 fade-in-0" : ""}`}
          onAnimationEnd={() => removeBelow(layer.key)}
        />
      ))}
    </div>
  );
}

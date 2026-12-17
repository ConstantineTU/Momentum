import {
  completePlace,
  findPlaces,
  type Place,
  type PlaceSuggestion,
  settings,
} from "@momentum/core";
import {
  Button,
  Command,
  CommandInput,
  CommandItem,
  CommandList,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@momentum/ui";
import { useQuery } from "@tanstack/react-query";
import { MapPinIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocale } from "../../i18n/use-locale.ts";
import { useSettings } from "../../platform/PlatformProvider.tsx";

/** Shows the city and opens the search for another one. */
export function CityPicker({ place }: { readonly place: Place }) {
  const [translate] = useTranslation();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const name = place.name[locale];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="-mx-2 -my-1 max-w-full self-start px-2 text-base sm:px-2"
          aria-label={translate("weather.place", { name })}
        >
          <MapPinIcon />
          <span className="truncate">{name}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={translate("weather.city")}>
        <CitySearch onChosen={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

/** How long the user has to stop typing before the name is looked up. */
const pause = 300;

function CitySearch({ onChosen }: { readonly onChosen: () => void }) {
  const [translate] = useTranslation();
  const locale = useLocale();
  const store = useSettings();
  const [typed, setTyped] = useState("");
  const [wanted, setWanted] = useState("");
  const [nothingTyped, setNothingTyped] = useState(false);
  const name = typed.trim();

  useEffect(() => {
    const timer = setTimeout(() => setWanted(name), pause);
    return () => clearTimeout(timer);
  }, [name]);

  const search = useQuery({
    queryKey: ["places", locale, wanted],
    queryFn: ({ signal }) =>
      findPlaces(wanted, locale, (address) => fetch(address, { signal })),
    enabled: wanted !== "",
    staleTime: Infinity,
  });
  // The answer to what stands in the field, not to what stood there before.
  const places = (wanted === name && search.data) || [];

  const choose = async (suggestion: PlaceSuggestion) => {
    onChosen();
    const place = await completePlace(suggestion, fetch);
    await store.save(settings.weatherPlace, place);
  };

  const problem =
    (nothingTyped && "enterCity") ||
    (wanted === name && search.isError && "offline") ||
    (wanted === name && search.data?.length === 0 && "notFound");

  return (
    <Command shouldFilter={false} label={translate("weather.city")}>
      <CommandInput
        value={typed}
        onValueChange={(text) => {
          setTyped(text);
          setNothingTyped(false);
        }}
        onKeyDown={({ key }) => {
          if (key !== "Enter") return;
          setNothingTyped(name === "");
          setWanted(name);
        }}
        placeholder={translate("weather.enterCity")}
        aria-expanded={places.length > 0}
        maxLength={100}
      />
      <CommandList label={translate("weather.places")}>
        {places.map((suggestion) => (
          <CommandItem
            key={suggestion.id}
            value={String(suggestion.id)}
            className="first:mt-2"
            onSelect={() => void choose(suggestion)}
          >
            {suggestion.label}
          </CommandItem>
        ))}
      </CommandList>
      {problem && (
        <p role="alert" className="px-3 pt-3 pb-1">
          {translate(`weather.${problem}`)}
        </p>
      )}
    </Command>
  );
}

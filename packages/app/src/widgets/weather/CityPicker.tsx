import {
  completePlace,
  findPlaces,
  type Place,
  type PlaceSuggestion,
  recordValue,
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
import { fetchInTime } from "../../platform/fetch-in-time.ts";
import { useSettings } from "../../platform/PlatformProvider.tsx";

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
          // 2021: a field with a line under it, as wide as the widget.
          className="-mx-2 -my-1 max-w-full self-start px-2 text-base sm:px-2 retro:mx-0 retro:justify-start retro:self-stretch retro:rounded-none retro:border-b retro:border-foreground retro:px-1 retro:text-xl retro:font-light retro:hover:bg-transparent retro:sm:px-1"
          aria-label={translate("weather.place", { name })}
        >
          <MapPinIcon className="retro:hidden" />
          <span className="truncate">{name}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={translate("weather.city")}>
        <CitySearch onChosen={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

const typingPause = 300;

function CitySearch({ onChosen }: { readonly onChosen: () => void }) {
  const [translate] = useTranslation();
  const locale = useLocale();
  const store = useSettings();
  const [typed, setTyped] = useState("");
  const [wanted, setWanted] = useState("");
  const [nothingTyped, setNothingTyped] = useState(false);
  const name = typed.trim();

  useEffect(() => {
    const timer = setTimeout(() => setWanted(name), typingPause);
    return () => clearTimeout(timer);
  }, [name]);

  const search = useQuery({
    queryKey: ["places", locale, wanted],
    queryFn: ({ signal }) => findPlaces(wanted, locale, fetchInTime(signal)),
    enabled: wanted !== "",
    staleTime: Infinity,
  });
  // The last answer may still be about what stood in the field before.
  const upToDate = wanted === name;
  const places = (upToDate && search.data) || [];

  const choose = async (suggestion: PlaceSuggestion) => {
    onChosen();
    await store.save(settings.weatherPlace, suggestion.place);

    const place = await completePlace(suggestion, fetchInTime());
    // Another place may have been chosen by now, in any of the tabs.
    const current = recordValue(store.getState(), settings.weatherPlace);
    if (current.id === place.id) await store.save(settings.weatherPlace, place);
  };

  const problem =
    (nothingTyped && "enterCity") ||
    (upToDate && search.isError && "offline") ||
    (upToDate && search.data?.length === 0 && "notFound");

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
          if (upToDate && search.isError) void search.refetch();
        }}
        placeholder={translate("weather.enterCity")}
        aria-expanded={places.length > 0}
        maxLength={100}
      />
      <CommandList label={translate("weather.places")}>
        {places.map((suggestion) => (
          <CommandItem
            key={suggestion.place.id}
            value={String(suggestion.place.id)}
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

import {
  type Bookmark,
  bookmarks,
  maxBookmarkTitleLength,
  parseAddress,
} from "@momentum/core";
import {
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@momentum/ui";
import { PlusIcon } from "lucide-react";
import { type SubmitEvent, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocalData } from "../../platform/PlatformProvider.tsx";

/** The last tile of the bookmarks: opens the form for a new one. */
export function NewBookmark() {
  const [translate] = useTranslation();
  const [open, setOpen] = useState(false);
  const [openings, setOpenings] = useState(0);

  const change = (opens: boolean) => {
    setOpen(opens);
    if (opens) setOpenings((count) => count + 1);
  };

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-full min-h-28 w-full rounded-lg border-dashed sm:h-full"
          aria-label={translate("links.new")}
        >
          <PlusIcon className="size-6" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-4" aria-label={translate("links.new")}>
        {/* A new form every time, also while the last one is fading out. */}
        <BookmarkForm key={openings} onSaved={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

function BookmarkForm({ onSaved }: { readonly onSaved: () => void }) {
  const [translate] = useTranslation();
  const localData = useLocalData();
  const addressField = useRef<HTMLInputElement>(null);
  const [refused, setRefused] = useState(false);
  const messageId = useId();
  // Stays true after a save: the form takes clicks until it has faded out.
  const busy = useRef(false);

  const save = async (bookmark: Bookmark) => {
    if (busy.current) return;
    busy.current = true;
    const saved = await localData.saveItem(
      bookmarks,
      crypto.randomUUID(),
      bookmark,
    );
    if (saved) onSaved();
    else busy.current = false;
  };
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const address = parseAddress(fields.get("address") as string);
    if (!address) {
      setRefused(true);
      addressField.current?.focus();
      return;
    }
    const title = (fields.get("title") as string).trim();
    void save({ title, address, createdAt: Date.now() });
  };

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <Input
        name="title"
        aria-label={translate("links.title")}
        placeholder={translate("links.title")}
        maxLength={maxBookmarkTitleLength}
        autoComplete="off"
      />
      <div>
        <Input
          ref={addressField}
          name="address"
          aria-label={translate("links.address")}
          placeholder={translate("links.address")}
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={refused}
          aria-describedby={refused ? messageId : undefined}
          onChange={() => setRefused(false)}
        />
        {refused && (
          <p id={messageId} role="alert" className="mt-2 text-destructive">
            {translate("links.badAddress")}
          </p>
        )}
      </div>
      <Button type="submit">{translate("links.save")}</Button>
    </form>
  );
}

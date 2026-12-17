import {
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

  return (
    <Popover open={open} onOpenChange={setOpen}>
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
        <BookmarkForm onSaved={() => setOpen(false)} />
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

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const address = parseAddress(fields.get("address") as string);
    if (!address) {
      setRefused(true);
      addressField.current?.focus();
      return;
    }
    const title = (fields.get("title") as string).trim();
    const bookmark = { title, address, createdAt: Date.now() };
    void localData.saveItem(bookmarks, crypto.randomUUID(), bookmark);
    onSaved();
  };

  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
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

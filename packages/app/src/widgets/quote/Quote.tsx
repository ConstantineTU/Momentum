import { type Locale, pickQuote } from "@momentum/core";
import { Button } from "@momentum/ui";
import { RefreshCwIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { retroIcon, retroIconButton } from "../../components/retro.ts";
import { useLocale } from "../../i18n/use-locale.ts";
import { useTyping } from "./use-typing.ts";

export function Quote() {
  const locale = useLocale();
  // A new language starts over, with a quote of its own.
  return <QuoteInLanguage key={locale} locale={locale} />;
}

function QuoteInLanguage({ locale }: { readonly locale: Locale }) {
  const [translate] = useTranslation();
  const [current, setCurrent] = useState(() => pickQuote(locale));
  const text = translate("quote.text", { quote: current.quote });
  const typed = useTyping(text);
  const typing = typed < text.length;

  return (
    // 2021: bold, with the button above the quote.
    <figure className="mx-auto flex scrim w-fit max-w-2xl items-center gap-3 rounded-xl py-3 pr-3 pl-6 retro:flex-col-reverse retro:gap-2.5 retro:p-0">
      <div className="text-center">
        <blockquote className="sm:text-lg retro:text-base retro:font-bold retro:sm:text-lg retro:md:text-xl">
          {/* The whole text at once for screen readers, and letter by letter
              for the eyes. */}
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">
            <span>{text.slice(0, typed)}</span>
            {/* Holds the place of the letters to come, so no line jumps. */}
            <span className="invisible">{text.slice(typed)}</span>
          </span>
        </blockquote>
        <figcaption
          className={`mt-1 text-sm text-muted-foreground transition-opacity duration-500 retro:text-base retro:font-bold retro:text-foreground retro:sm:text-lg retro:md:text-xl ${typing ? "opacity-0" : ""}`}
        >
          {current.author}
        </figcaption>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className={`aria-disabled:opacity-50 ${retroIconButton}`}
        aria-label={translate("quote.next")}
        // Not the disabled attribute, which would take the focus away.
        aria-disabled={typing}
        onClick={() => {
          if (!typing) setCurrent(pickQuote(locale, current));
        }}
      >
        <RefreshCwIcon className={retroIcon} />
      </Button>
    </figure>
  );
}

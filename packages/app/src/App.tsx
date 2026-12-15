import { type Locale, localeSchema } from "@momentum/core";
import { Button } from "@momentum/ui";
import { useState } from "react";

export function App() {
  const [locale, setLocale] = useState<Locale>("en");
  const nextLocale = localeSchema.options.find((option) => option !== locale);

  return (
    <main className="grid min-h-dvh place-content-center gap-4 text-center">
      <h1 className="text-5xl font-semibold">Momentum</h1>
      <Button onClick={() => nextLocale && setLocale(nextLocale)}>
        Language: {locale}
      </Button>
    </main>
  );
}

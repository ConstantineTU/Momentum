import type { Locale } from "@momentum/core";

/** The size of a file in megabytes, "1.2 MB". A tiny one is not nothing. */
export const formatSize = (bytes: number, locale: Locale): string =>
  new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "megabyte",
    maximumFractionDigits: 1,
  }).format(bytes && Math.max(0.1, bytes / 1024 ** 2));

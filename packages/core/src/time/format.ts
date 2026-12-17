/** "13:05" in every language. */
export const formatTime = (now: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);

/** "Monday, December 14". Russian would start it with a lowercase letter. */
export function formatDate(now: Date, locale: string): string {
  const text = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** "35 minutes ago", "2 hours ago" or "3 days ago". */
export function formatAge(minutes: number, locale: string): string {
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const format = new Intl.RelativeTimeFormat(locale);
  if (days > 0) return format.format(-days, "day");
  if (hours > 0) return format.format(-hours, "hour");
  return format.format(-minutes, "minute");
}

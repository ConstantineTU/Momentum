// Every host the app talks to. A new one changes what leaves the browser, and
// the README and the store listings have to say so.
const connectHosts = [
  "https://geocoding-api.open-meteo.com",
  "https://api.open-meteo.com",
  "https://api.openverse.org",
  "https://constantinetu.github.io",
  // Photos prepared for the next tab are downloaded from here.
  "https://thumb.wikimedia.org",
];

/** The policy of the page in both shells. Only development adds hosts to it. */
export const contentSecurityPolicy = (
  ...developmentHosts: readonly string[]
): string =>
  [
    "script-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    ["connect-src 'self'", ...connectHosts, ...developmentHosts].join(" "),
  ].join("; ");

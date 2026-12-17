// @ts-expect-error The package has no types for its ES module. Plain "punycode"
// would give the tests Node's own deprecated module instead.
import { toUnicode } from "punycode/punycode.es6.js";

const decodeHost = toUnicode as (host: string) => string;

const scheme = /^[a-z][a-z\d+.-]*:/i;
/** "localhost:3000" looks like a scheme too. */
const hostWithPort = /^[^/?#:]+:\d+(?:[/?#]|$)/;

/**
 * The full form of what the user typed, or null if it is not a web address. A
 * link with another scheme, such as "javascript:", could run code on click.
 */
export function parseAddress(typed: string): string | null {
  const text = typed.trim();
  const complete = scheme.test(text) && !hostWithPort.test(text);
  const address = complete ? text : `https://${text}`;
  if (!URL.canParse(address)) return null;

  const { protocol, href } = new URL(address);
  return protocol === "https:" || protocol === "http:" ? href : null;
}

/** The host as people read it: not in punycode. */
export function readableHost(address: string): string {
  const { host, hostname, port } = new URL(address);
  try {
    return decodeHost(hostname) + (port && `:${port}`);
  } catch {
    // Chrome and Safari take anything for punycode, such as "xn--0.com".
    return host;
  }
}

const localZone = /(?:^|\.)(?:localhost|local|lan|internal|home\.arpa)\.?$/;
const ipAddress = /^(?:[\d.]+|\[.+\])$/;

/**
 * Where the site keeps its icon. Null for hosts inside a local network: asking
 * them makes Chrome ask the user for access to that network.
 */
export function iconAddress(address: string): string | null {
  const { host, hostname } = new URL(address);
  const isLocal =
    !hostname.includes(".") ||
    localZone.test(hostname) ||
    ipAddress.test(hostname);
  return isLocal ? null : `https://${host}/favicon.ico`;
}

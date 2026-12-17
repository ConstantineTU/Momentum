import { expect, test } from "vitest";
import { iconAddress, parseAddress, readableHost } from "./url.ts";

test.each([
  { typed: "google.com", address: "https://google.com/" },
  { typed: "  google.com/maps?q=1 ", address: "https://google.com/maps?q=1" },
  { typed: "http://example.com", address: "http://example.com/" },
  { typed: "HTTPS://Example.COM/Path", address: "https://example.com/Path" },
  { typed: "localhost:3000", address: "https://localhost:3000/" },
  { typed: "example.com:8080/docs", address: "https://example.com:8080/docs" },
  { typed: "192.168.1.1", address: "https://192.168.1.1/" },
  { typed: " почта.рф ", address: "https://xn--80a1acny.xn--p1ai/" },
])("$typed is stored as $address", ({ typed, address }) => {
  expect(parseAddress(typed)).toBe(address);
});

test.each([
  "javascript:alert(1)",
  " JavaScript:alert(1)",
  "java\tscript:alert(1)",
  "data:text/html,hi",
  "ftp://files.example",
  "chrome://settings",
  "file:///etc/passwd",
  "mailto:anna@example.com",
  "two words",
  "https://",
  "",
  "   ",
])("%j is not a web address", (typed) => {
  expect(parseAddress(typed)).toBeNull();
});

test.each([
  { address: "https://xn--80a1acny.xn--p1ai/", host: "почта.рф" },
  { address: "https://example.com/some/page", host: "example.com" },
  { address: "https://localhost:3000/", host: "localhost:3000" },
  { address: "https://xn--80a1acny.xn--p1ai:8443/", host: "почта.рф:8443" },
])("$address is shown as $host", ({ address, host }) => {
  expect(readableHost(address)).toBe(host);
});

test.each([
  {
    address: "https://example.com/some/page",
    icon: "https://example.com/favicon.ico",
  },
  // A page of the extension may not load pictures over plain HTTP.
  { address: "http://example.com/", icon: "https://example.com/favicon.ico" },
  {
    address: "https://example.com:8443/",
    icon: "https://example.com:8443/favicon.ico",
  },
])("the icon of $address comes from its own site", ({ address, icon }) => {
  expect(iconAddress(address)).toBe(icon);
});

test.each([
  "https://localhost:3000/",
  "https://app.localhost/",
  "https://router/",
  "https://nas.local/",
  "https://nas.local./",
  "https://router.lan/",
  "https://wiki.internal/",
  "https://printer.home.arpa/",
  "https://192.168.1.1/",
  "https://8.8.8.8/",
  "https://[::1]/",
])("%s is never asked for an icon", (address) => {
  expect(iconAddress(address)).toBeNull();
});

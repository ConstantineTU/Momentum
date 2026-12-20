import { describe, expect, test } from "vitest";
import { findManifestProblems } from "./check-manifest.mjs";

const policy =
  "script-src 'self'; object-src 'none'; base-uri 'none'; connect-src 'self' https://geocoding-api.open-meteo.com https://api.open-meteo.com https://api.openverse.org https://constantinetu.github.io https://thumb.wikimedia.org";
const chrome = {
  manifest_version: 3,
  name: "__MSG_extensionName__",
  description: "__MSG_extensionDescription__",
  version: "0.1.0",
  default_locale: "en",
  permissions: ["storage", "unlimitedStorage"],
  content_security_policy: { extension_pages: policy },
  chrome_url_overrides: { newtab: "newtab.html" },
};
const gecko = {
  id: "momentum@constantinetu.github.io",
  strict_min_version: "140.0",
  data_collection_permissions: { required: ["locationInfo", "searchTerms"] },
};
const firefox = { ...chrome, browser_specific_settings: { gecko } };

test("the manifests as they should be are clean", () => {
  expect(findManifestProblems("chrome-mv3", chrome)).toEqual([]);
  expect(findManifestProblems("firefox-mv3", firefox)).toEqual([]);
});

describe("a release must not", () => {
  test.each([
    ["ask for another permission", { permissions: ["storage", "tabs"] }],
    ["reach into web pages", { host_permissions: ["https://*/*"] }],
    ["run scripts in web pages", { content_scripts: [{ js: ["page.js"] }] }],
    ["open its files to web pages", { web_accessible_resources: [] }],
    ["talk to web pages", { externally_connectable: { matches: [] } }],
    ["run in the background", { background: { service_worker: "back.js" } }],
    ["carry the key of the test build", { key: "MIIB" }],
    ["be Manifest V2", { manifest_version: 2 }],
    ["have a version that stores refuse", { version: "0.1.0-beta" }],
    [
      "run code from text",
      {
        content_security_policy: {
          extension_pages: policy.replace("'self'", "'self' 'unsafe-eval'"),
        },
      },
    ],
    [
      "reach a host that is not on the list",
      {
        content_security_policy: {
          extension_pages: `${policy} https://example.com`,
        },
      },
    ],
  ])("%s", (_, change) => {
    const [field] = Object.keys(change);

    expect(
      findManifestProblems("chrome-mv3", { ...chrome, ...change }),
    ).toEqual([expect.stringContaining(`${field}: `)]);
  });
});

describe("a release for Firefox must not", () => {
  test.each([
    ["lack its ID", { id: undefined }],
    ["run where it cannot ask for consent", { strict_min_version: "128.0" }],
    ["hide what it sends", { data_collection_permissions: undefined }],
  ])("%s", (_, change) => {
    const manifest = {
      ...firefox,
      browser_specific_settings: { gecko: { ...gecko, ...change } },
    };

    expect(findManifestProblems("firefox-mv3", manifest)).toEqual([
      expect.stringContaining("browser_specific_settings: "),
    ]);
  });

  test("look like the build for Chrome", () => {
    expect(findManifestProblems("firefox-mv3", chrome)).toHaveLength(1);
    expect(findManifestProblems("chrome-mv3", firefox)).toHaveLength(1);
  });
});

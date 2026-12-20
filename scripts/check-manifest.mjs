// Compares the built manifests with what the extension is meant to ask of its
// users. The expectation repeats wxt.config.ts on purpose: whoever widens the
// permissions has to say so twice.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const chromeManifest = {
  manifest_version: 3,
  name: "__MSG_extensionName__",
  description: "__MSG_extensionDescription__",
  default_locale: "en",
  permissions: ["storage", "unlimitedStorage"],
  content_security_policy: {
    extension_pages:
      "script-src 'self'; object-src 'none'; base-uri 'none'; connect-src 'self' https://geocoding-api.open-meteo.com https://api.open-meteo.com https://api.openverse.org https://constantinetu.github.io https://thumb.wikimedia.org",
  },
  chrome_url_overrides: { newtab: "newtab.html" },
};

const expectedManifests = {
  "chrome-mv3": chromeManifest,
  "firefox-mv3": {
    ...chromeManifest,
    browser_specific_settings: {
      gecko: {
        id: "momentum@constantinetu.github.io",
        strict_min_version: "140.0",
        data_collection_permissions: {
          required: ["locationInfo", "searchTerms"],
        },
      },
    },
  },
};

/** Every field that is missing, different or not expected at all. */
export function findManifestProblems(build, { version, ...manifest }) {
  const expected = expectedManifests[build];
  const fields = new Set([...Object.keys(expected), ...Object.keys(manifest)]);
  const describe = (value) => JSON.stringify(value) ?? "nothing";

  return [
    ...(/^\d+\.\d+\.\d+$/.test(version)
      ? []
      : [`version: expected three numbers, found ${describe(version)}`]),
    ...[...fields]
      .filter((field) => !isDeepStrictEqual(manifest[field], expected[field]))
      .map(
        (field) =>
          `${field}: expected ${describe(expected[field])}, found ${describe(manifest[field])}`,
      ),
  ];
}

if (import.meta.main) {
  const problems = Object.keys(expectedManifests).flatMap((build) => {
    const file = new URL(
      `../apps/extension/.output/${build}/manifest.json`,
      import.meta.url,
    );
    const manifest = JSON.parse(readFileSync(fileURLToPath(file), "utf8"));
    return findManifestProblems(build, manifest).map(
      (problem) => `${build}: ${problem}`,
    );
  });

  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Both manifests are as expected.");
  }
}

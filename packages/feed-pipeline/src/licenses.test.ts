import { expect, test } from "vitest";
import { findLicense } from "./licenses.ts";

const home = "https://creativecommons.org";

test.each([
  {
    code: "cc-by-sa-4.0",
    name: "CC BY-SA 4.0",
    url: `${home}/licenses/by-sa/4.0/`,
  },
  { code: "cc-by-2.0", name: "CC BY 2.0", url: `${home}/licenses/by/2.0/` },
  {
    code: "cc-by-sa-3.0-ee",
    name: "CC BY-SA 3.0 EE",
    url: `${home}/licenses/by-sa/3.0/ee/`,
  },
  { code: "cc0", name: "CC0 1.0", url: `${home}/publicdomain/zero/1.0/` },
  { code: "pd", name: "Public domain", url: `${home}/publicdomain/mark/1.0/` },
])("$code is $name with its own link", ({ code, name, url }) => {
  expect(findLicense(code)).toEqual({ name, url });
});

test.each([
  "cc-by-nc-2.0",
  "cc-by-nc-sa-4.0",
  "cc-by-nd-4.0",
  "gfdl",
  "fal",
  "cc-by",
  "cc-by-sa-4.0/../../evil",
  "",
])("%j is not a licence for the feed", (code) => {
  expect(findLicense(code)).toBeNull();
});

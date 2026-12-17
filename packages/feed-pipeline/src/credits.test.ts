import { expect, test } from "vitest";
import { findAuthorPage, readText } from "./credits.ts";

test.each([
  {
    html: '<bdi><a href="https://www.wikidata.org/wiki/Q28147777" class="extiw" title="d:Q28147777"><span title="Spanish photographer">Diego Delso</span></a></bdi>',
    text: "Diego Delso",
  },
  { html: "ESO/H.H. Heyer", text: "ESO/H.H. Heyer" },
  {
    html: '<a href="//commons.wikimedia.org/wiki/User:Dmottl">Dmitry A. Mottl</a> (photographer) &amp; <a href="/x">User:Tom_dl</a>',
    text: "Dmitry A. Mottl (photographer) & User:Tom_dl",
  },
  {
    html: "<ul><li><b>Original: </b> Anna</li><li><b>Derivative work:</b> Boris</li></ul>",
    text: "Original: Anna Derivative work: Boris",
  },
  { html: "Anna&#160;Smith<br>&#x41;&#039;s", text: "Anna Smith A's" },
  { html: "&lt;b&gt;bold&lt;/b&gt; &copy;", text: "<b>bold</b> &copy;" },
  { html: "<script>alert(1)</script>", text: "alert(1)" },
  { html: "", text: "" },
])("$html reads $text", ({ html, text }) => {
  expect(readText(html)).toBe(text);
});

test.each([
  {
    kind: "a user of Commons",
    html: '<a href="//commons.wikimedia.org/wiki/User:Benh" title="User:Benh">Benh</a>',
    page: "https://commons.wikimedia.org/wiki/User:Benh",
  },
  {
    kind: "Wikidata",
    html: '<a href="https://www.wikidata.org/wiki/Q28147777">Diego Delso</a>',
    page: "https://www.wikidata.org/wiki/Q28147777",
  },
  {
    kind: "Wikipedia",
    html: 'David Iliff (<a href="https://en.wikipedia.org/wiki/User:Diliff">Diliff</a>)',
    page: "https://en.wikipedia.org/wiki/User:Diliff",
  },
  {
    kind: "the author behind an icon and an own site",
    html: '<a href="//commons.wikimedia.org/wiki/File:Emblem-camera.svg"></a><a href="https://example.com">site</a><a href="//commons.wikimedia.org/wiki/User:Anna">Anna</a>',
    page: "https://commons.wikimedia.org/wiki/User:Anna",
  },
])("the page of the author: $kind", ({ html, page }) => {
  expect(findAuthorPage(html)).toBe(page);
});

test.each([
  {
    kind: "another site",
    html: '<a href="https://www.flickr.com/people/1">Eric Kilby</a>',
  },
  {
    kind: "a site with Wikimedia in its address",
    html: '<a href="https://example.com/commons.wikimedia.org/wiki/User:Anna">Anna</a>',
  },
  {
    kind: "a user without a page",
    html: '<a href="//commons.wikimedia.org/w/index.php?title=User:Anna&amp;action=edit&amp;redlink=1">Anna</a>',
  },
  {
    kind: "a discussion",
    html: '<a href="//commons.wikimedia.org/wiki/User_talk:Anna">talk</a>',
  },
  { kind: "no link", html: "Anna" },
])("no page of the author: $kind", ({ html }) => {
  expect(findAuthorPage(html)).toBeUndefined();
});

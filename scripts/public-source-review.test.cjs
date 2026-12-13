"use strict";
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {test} = require("node:test");
const {riyadhReviewDay, formatReviewDate, createPublicSourceReviewer, checkPublicReference} =
  require("../.market-handoff-test-build/public-source-review.js");

test("Saudi midnight rolls over, and all three formats use Gregorian dates", () => {
  assert.equal(riyadhReviewDay(new Date("2026-12-13T20:59:59Z")), "2026-12-13");
  assert.equal(riyadhReviewDay(new Date("2026-12-13T21:00:00Z")), "2026-12-14");
  assert.equal(formatReviewDate("2026-12-14", "ar"), "14 ديسمبر 2026");
  assert.equal(formatReviewDate("2026-12-14", "en"), "14 December 2026");
  assert.equal(formatReviewDate("2026-12-14", "zh"), "2026年12月14日");
});
test("one successful check per Saudi day, no false advance on error and bounded retries", async () => {
  let now = new Date("2026-12-13T20:59:59Z"), pass = true, calls = 0;
  const review = createPublicSourceReviewer(async () => { calls++; return pass; }, () => now);
  assert.deepEqual(await Promise.all([review("misa-license"), review("misa-license")]), ["2026-12-13", "2026-12-13"]);
  assert.equal(calls, 1);
  await review("misa-license");
  assert.equal(calls, 1);
  pass = false;
  now = new Date("2026-12-13T21:00:00Z");
  assert.equal(await review("misa-license"), "2026-12-13");
  assert.equal(await review("misa-license"), "2026-12-13");
  assert.equal(calls, 2);
  pass = true;
  now = new Date("2026-12-13T22:00:01Z");
  assert.equal(await review("misa-license"), "2026-12-14");
  assert.equal(await review("unknown"), "2026-11-13");
  assert.equal(calls, 3);
});
test("the home date requires the entire selected sample to pass", async () => {
  const review = createPublicSourceReviewer(async ref => !ref.url.includes("sama.gov.sa"), () => new Date("2026-12-14T05:00:00Z"));
  assert.equal(await review("home"), "2026-11-13");
});
test("verification rejects errors, wrong content, non-matching titles, and redirects", async () => {
  const ref = {url: "https://example.invalid/official", marker: /Expected title/};
  const fake = (body, headers, status=200) => async (_url, options) => {
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");
    return new Response(body, {status, headers: {"content-type": headers}});
  };
  assert.equal(await checkPublicReference(ref, fake("<title>Expected title</title>", "text/html")), true);
  assert.equal(await checkPublicReference(ref, fake("<title>Expected title / unavailable</title>", "text/html", 503)), false);
  assert.equal(await checkPublicReference(ref, fake("<title>Login</title><p>Expected title</p>", "text/html")), false);
  assert.equal(await checkPublicReference(ref, fake("<title>Expected title</title>", "text/plain")), false);
  assert.equal(await checkPublicReference(ref, async () => { throw new Error("redirect"); }), false);
  const pdf = {...ref, pdf: true, marker: /^%PDF-/};
  assert.equal(await checkPublicReference(pdf, fake("%PDF-1.5", "application/pdf")), true);
  assert.equal(await checkPublicReference(pdf, fake("<title>login</title>", "application/pdf")), false);
});
test("real public panels share the localized date without changing the sitemap", () => {
  const home = readFileSync("src/components/home/SourcesSection.tsx", "utf8");
  const service = readFileSync("src/components/services/ServiceReferences.tsx", "utf8");
  const badge = readFileSync("src/components/SourceReviewDate.tsx", "utf8");
  assert.match(home, /<SourceReviewDate lang=\{lang\} scope="home"/);
  assert.match(service, /<SourceReviewDate lang=\{lang\} scope=\{s.slug\}/);
  assert.match(badge, /مراجعة المصادر: /);
  assert.match(badge, /<time dateTime=\{date\}>/);
});

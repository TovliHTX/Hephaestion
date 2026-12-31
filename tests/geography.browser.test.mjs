import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { openBrowser, watchOffline } from "./browser-helpers.mjs";

const path = version => new URL(`../releases/${version}/Hephaestion.html`, import.meta.url);
const reader = path("v0.45");

function parse(file, marker, end = ";\n") {
  return JSON.parse(file.split(marker)[1].split(end)[0]);
}

test("v0.45 links all 56 map positions to articles without moving labels or changing history", async () => {
  const baseline = await readFile(path("v0.4c"), "utf8");
  const file = await readFile(reader, "utf8");
  const data = text => parse(text, 'id="wiki-data">', "</script>");
  const atlas = text => parse(text, "const WikiMistmereMapData = ");
  const wiki = data(file), old = data(baseline);
  const items = new Map(wiki.articles.map(a => [a.id, a]));
  const prior = atlas(baseline);
  const legacy = parse(baseline, "const atlasEntries = ");
  assert.equal(items.size, 293);
  assert.equal(wiki.map.image, old.map.image);
  const pins = wiki.map.pins;
  assert.equal(new Set(pins.map(p => p.articleId)).size, 56);
  assert.deepEqual(pins.slice(0, old.map.pins.length), old.map.pins);
  for (const [index, entry] of legacy.entries()) {
    const { articleId, ...point } = pins[index + old.map.pins.length];
    assert.equal(items.get(articleId).title, entry.title);
    assert.deepEqual({ ...point, articleId: entry.id }, entry.point);
    prior.labels[articleId] = prior.labels[entry.id];
    delete prior.labels[entry.id];
    prior.placements.find(p => p.articleId === entry.id).articleId = articleId;
  }
  assert.deepEqual(atlas(file), prior);
  for (const { articleId } of pins) assert.ok(items.get(articleId)?.body);
  for (const a of old.articles) assert.deepEqual(items.get(a.id).chronology, a.chronology);
  assert.equal(items.get("pel-southwestern-coast").values["location-seat"], "pel-marra");
  assert.equal(items.get("pel-southwestern-coast").values["location-satrap"], "pel-corvane");
  assert.doesNotMatch(file, /Map label only|No article yet|data-pilot-review|docs\.google\.com/);
});

test("The old coast bookmark opens the satrapy and links to its seat in Marra", { timeout: 90000 }, async t => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 },
      offline: true, reducedMotion: "reduce", hasTouch: width === 390 });
    const failures = watchOffline(page);
    try {
      await page.goto(reader.href + "#map?location=draft-southwestern-coast&pin=43");
      const title = page.locator("a[data-map-detail-title]");
      assert.equal(await title.textContent(), "Southwestern Coast");
      await title.click();
      const panel = page.locator(".article-infobox");
      const seat = panel.locator('a[href="#article/pel-marra"]');
      assert.equal(await seat.textContent(), "Marra");
      await seat.click();
      assert.equal(await page.locator("h1").textContent(), "Marra");
      assert.match(await page.locator(".article-summary").textContent(), /seat of the Southwestern Coast/);
      assert.deepEqual(failures, []);
    } finally {
      await page.close();
    }
  }
});

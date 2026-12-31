import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { openBrowser, watchOffline } from "./browser-helpers.mjs";

const reader = new URL("../releases/v0.4c/Hephaestion.html", import.meta.url);

test("Alpha v0.4c keeps Mistmere placements and distinguishes 40 article pins from 16 map-only features", async () => {
  const file = await readFile(reader, "utf8");
  const wiki = JSON.parse(file.split('id="wiki-data">')[1].split("</script>")[0]);
  const atlas = JSON.parse(file.split("const WikiMistmereMapData = ")[1].split(";\n")[0]);
  const extras = JSON.parse(file.split("const atlasEntries = ")[1].split(";\n")[0]);
  const legacy = JSON.parse(await readFile(new URL("../src/mistmere-map.json", import.meta.url), "utf8"));
  assert.doesNotMatch(file, /data-pilot-review|Imperial map review|Private review|Export placements/);
  assert.deepEqual(atlas.placements.slice(0, 28), legacy.placements);
  const articles = new Set(wiki.articles.map(a => a.id));
  assert.equal(articles.size, 277);
  assert.equal(wiki.map.pins.length, 40);
  assert.ok(wiki.map.pins.every(p => articles.has(p.articleId)));
  assert.equal(extras.length, 16);
  assert.ok(extras.every(e => !articles.has(e.id) && e.id === e.point.articleId));
  assert.equal(new Set(atlas.placements.map(p => p.articleId)).size, 56);
  assert.deepEqual(atlas.placements.map(({articleId, x, y}) => ({
    articleId, x: x / atlas.frame.width, y: y / atlas.frame.height,
  })), [...wiki.map.pins, ...extras.map(e => e.point)]);
});

test("Cold Sunveil map links keep the pin beside the pane and return to the same location offline", { timeout: 90000 }, async t => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, offline: true,
      reducedMotion: "reduce", hasTouch: width === 390 });
    const failures = watchOffline(page);
    try {
      await page.goto(reader.href + "#map?location=pel-shrine-of-sunveil");
      const pin = page.locator('[data-map-pin="pel-shrine-of-sunveil"][aria-current="location"] .mistmere-map-anchor');
      async function checkSelection() {
        await page.locator(".map-stage .map-image").evaluate(image => image.decode());
        assert.ok(await pin.evaluate(marker => {
          const box = marker.getBoundingClientRect();
          const v = marker.closest(".map-viewport").getBoundingClientRect();
          const pane = document.querySelector(".map-detail-pane").getBoundingClientRect();
          return box.left > Math.max(v.left, pane.right) && box.right < v.right &&
            box.top > v.top && box.bottom < v.bottom;
        }), "Sunveil must be visible at " + width + "px");
      }
      await checkSelection();
      for (const id of ["pel-southern-wall", "mis-pellaspont-river"]) {
        const link = page.locator('[data-map-pin="' + id + '"]');
        assert.equal(await link.count(), 1);
        assert.equal(await link.locator("text").count(), 2);
      }
      await page.locator("a[data-map-detail-title]").click();
      await page.locator('.article-mini-map[href*="pel-shrine-of-sunveil"]').click();
      await checkSelection();
      assert.deepEqual(failures, []);
    } finally {
      await page.close();
    }
  }
});

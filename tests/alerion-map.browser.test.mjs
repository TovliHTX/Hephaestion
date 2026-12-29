import assert from "node:assert/strict";
import { test } from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

const mapAlt = /^Engraved map of the Continent of Alerion/;
const unavailableControls = "[data-map-filter-drawer], [data-map-pin], [data-map-area], [data-map-lore-card], .map-camera, .map-legend";

async function offlinePage(t, browser, options) {
  const context = await browser.newContext({ offline: true, ...options });
  const page = await context.newPage();
  const problems = watchOffline(page);
  page.setDefaultTimeout(6000);
  t.after(async () => {
    await context.close();
    assert.deepEqual(problems, []);
  });
  return page;
}

async function assertArtwork(image) {
  const dimensions = await image.evaluate(async (element) => {
    await element.decode();
    return {
      width: element.naturalWidth, height: element.naturalHeight,
      embeddedWebP: element.getAttribute("src").startsWith("data:image/webp;base64,"),
    };
  });
  assert.deepEqual(dimensions, { width: 3648, height: 2736, embeddedWebP: true });
  const bounds = await image.boundingBox();
  assert.ok(bounds.width > 0 && Math.abs(bounds.height - bounds.width * .75) <= 1, "Artwork keeps its 4:3 ratio");
  return bounds;
}

async function atZoom(page, expected) {
  await page.getByRole("status", { name: "Map zoom level" }).getByText(`${expected}%`, { exact: true }).waitFor();
}

test("Alerion opens the full engraved artwork offline", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());

  await t.test("home preview and desktop viewer show the whole image with the existing camera", async (t) => {
    const page = await offlinePage(t, browser, { viewport: { width: 1280, height: 800 } });
    await page.goto(readerURL);
    const widget = page.getByRole("link", { name: "Map", exact: true });
    const overview = widget.getByRole("img", { name: mapAlt });
    const previewBox = await assertArtwork(overview);
    const widgetBox = await widget.boundingBox();
    assert.ok(previewBox.x >= widgetBox.x && previewBox.x + previewBox.width <= widgetBox.x + widgetBox.width);
    assert.equal(await widget.locator(".map-pin, [data-map-area]").count(), 0);

    await widget.press("Enter");
    await page.waitForURL((url) => url.hash === "#map");
    const frame = page.locator(".map-reader > .map-frame");
    await frame.and(page.locator(".map-unfold")).waitFor();
    await frame.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    const viewport = page.getByRole("region", { name: "Map viewport" });
    const image = viewport.getByRole("img", { name: mapAlt });
    const box = await assertArtwork(image);
    const surface = await viewport.boundingBox();
    assert.ok(Math.abs(box.height - surface.height) <= 1, "The image fits the full viewer height");
    assert.ok(box.x >= surface.x && box.x + box.width <= surface.x + surface.width);
    assert.equal(await page.locator(unavailableControls).count(), 0);
    assert.equal(await page.getByRole("complementary", { name: "Location details" }).count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), 800);

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -60);
    await atZoom(page, 105);
    for (let step = 0; step < 9; step++) await viewport.press("=");
    await atZoom(page, 150);
    await viewport.press("ArrowDown");
    assert.ok(await viewport.evaluate((element) => element.scrollTop) > 0);
    await viewport.press("0");
    await atZoom(page, 100);
    assert.equal(await viewport.evaluate((element) => element.scrollTop), 0);
  });

  await t.test("old location bookmarks display the terrain and mobile gestures still work", async (t) => {
    const page = await offlinePage(t, browser, {
      viewport: { width: 390, height: 744 }, hasTouch: true, isMobile: true, reducedMotion: "reduce",
    });
    const bookmark = "#map?location=sample-site-a&pin=0";
    await page.goto(new URL(bookmark, readerURL).href);
    const viewport = page.getByRole("region", { name: "Map viewport" });
    const image = viewport.getByRole("img", { name: mapAlt });
    const box = await assertArtwork(image);
    const surface = await viewport.boundingBox();
    assert.ok(Math.abs(box.width - surface.width) <= 1, "The image fits the full mobile viewer width");
    assert.ok(box.y >= surface.y && box.y + box.height <= surface.y + surface.height);
    assert.equal(await page.locator(unavailableControls).count(), 0);
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const pair = (span) => [{ id: 0, x: x - span / 2, y }, { id: 1, x: x + span / 2, y }];
    await touch("touchStart", pair(60));
    await touch("touchMove", pair(120));
    await atZoom(page, 200);
    await touch("touchEnd", []);
    const before = await viewport.evaluate((element) => element.scrollLeft);
    await touch("touchStart", [{ x, y }]);
    await touch("touchMove", [{ x: x - 55, y }]);
    await touch("touchEnd", []);
    assert.ok(await viewport.evaluate((element) => element.scrollLeft) > before);
    assert.equal(await page.evaluate(() => visualViewport.scale), 1);
    assert.equal(new URL(page.url()).hash, bookmark);
    assert.equal(await page.locator(unavailableControls).count(), 0);
  });

  await t.test("ordinary and themed unpinned locations show a general map miniature", async (t) => {
    const page = await offlinePage(t, browser);
    const miniature = page.getByRole("link", { name: "View map", exact: true });
    for (const article of ["sample-site-a", "mistmere-capital"]) {
      await page.goto(new URL(`#article/${article}`, readerURL).href);
      assert.equal(await miniature.getAttribute("href"), "#map");
      assert.equal((await miniature.textContent()).trim(), "Map");
      await assertArtwork(miniature.getByRole("img", { name: mapAlt }));
      assert.equal(await miniature.locator(".map-placeholder, .map-pin, [data-map-area]").count(), 0);
    }
    assert.equal(await page.locator(".faction-article-hero").count(), 1, "Mistmere uses the themed article layout");
    await miniature.click();
    await page.waitForURL((url) => url.hash === "#map");
    assert.equal(await page.getByRole("complementary", { name: "Location details" }).count(), 0);
    await atZoom(page, 100);
  });
});

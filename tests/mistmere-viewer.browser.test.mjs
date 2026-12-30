import assert from "node:assert/strict";
import { test } from "node:test";
import { openBrowser, watchOffline } from "./browser-helpers.mjs";

const reader = new URL("../releases/v0.3b/Hephastion.html", import.meta.url);
const mapURL = new URL("#map", reader).href;
const mapRegion = (page) => page.getByRole("region", { name: "Map viewport" });
const mapImage = (page) => mapRegion(page).locator(".map-image");
const marker = (page, id) => mapRegion(page).locator(`[data-map-pin="${id}"]`);
const cameraZoom = (page) => page.locator("[data-map-zoom-status]");
const atZoom = (page, zoom) => cameraZoom(page).getByText(`${zoom}%`, { exact: true }).waitFor();

async function offlinePage(t, options) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, ...options });
  page.setDefaultTimeout(7000);
  const errors = watchOffline(page);
  t.after(() => assert.deepEqual(errors, []));
  return page;
}

async function zoomAround(page, anchor) {
  return mapImage(page).evaluate((image, { x, y }) => {
    const bounds = image.getBoundingClientRect();
    return [(x - bounds.left) / bounds.width, (y - bounds.top) / bounds.height, bounds.width];
  }, anchor);
}

test("Mistmere map shares the original route, details, keyboard and filters", { timeout: 60000 }, async (t) => {
  const page = await offlinePage(t, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  await page.goto(reader.href);
  const widget = page.getByRole("link", { name: "Map", exact: true });
  assert.equal(await widget.locator(".map-pin").count(), 0, "The homepage previews the artwork cleanly");
  await widget.press("Enter");
  await page.waitForURL(mapURL);
  await mapImage(page).evaluate((image) => image.decode());
  assert.equal(await mapImage(page).evaluate(({ naturalWidth, naturalHeight }) => naturalWidth / naturalHeight), 4 / 3);
  assert.equal(await mapRegion(page).locator("[data-map-pin]").count(), 28);
  assert.equal(await mapRegion(page).locator("[data-map-cluster], [data-map-area], .map-pin-number").count(), 0);
  await marker(page, "mistmere-capital").waitFor();
  const town = marker(page, "mistmere-capital");
  const href = await town.getAttribute("href");
  await town.press("Enter");
  await page.waitForURL(new URL(href, reader).href);
  const detail = page.getByRole("complementary", { name: "Location details" });
  const articleLink = detail.getByRole("link", { name: "Mistmere", exact: true });
  await articleLink.waitFor();
  assert.equal(await articleLink.evaluate((link) => document.activeElement === link), true);
  await articleLink.press("Enter");
  const miniature = page.locator(".article-mini-map");
  assert.equal(await miniature.getAttribute("href"), href);
  assert.equal(await miniature.locator(".mistmere-mini-mark").count(), 1);
  assert.equal(await miniature.locator(".map-pin-number").count(), 0);
  await page.goBack();
  await articleLink.waitFor();
  await page.goBack();
  await town.waitFor();
  assert.equal(await town.evaluate((link) => document.activeElement === link), true);
  await page.goForward();
  await articleLink.waitFor();
  await page.goForward();
  await miniature.waitFor();
  await miniature.press("Enter");
  await articleLink.waitFor();
  await detail.getByRole("link", { name: "Close location details" }).click();

  const filters = page.getByTitle("Map filters", { exact: true });
  assert.equal(await filters.getAttribute("aria-label"), "Map filters");
  assert.equal((await filters.innerText()).trim(), "");
  assert.equal(await filters.locator("svg[aria-hidden=true] circle").count(), 3);
  await filters.press("Enter");
  await page.getByRole("searchbox", { name: "Search map names" }).waitFor();
  await filters.press("Space");
  assert.equal(await page.locator("[data-map-filter-drawer]").getAttribute("open"), null);
  await filters.click();
  const natural = page.getByRole("radio", { name: "Natural features" });
  const wards = page.getByRole("radio", { name: "Wards" });
  const settlements = page.getByRole("checkbox", { name: "Settlements" });
  assert.equal(await natural.isChecked(), true);
  await wards.check();
  assert.equal(await natural.isChecked(), false);
  assert.equal(await marker(page, "mis-fen-veloth").isHidden(), true);
  assert.equal(await marker(page, "mis-lake-belfalas").isVisible(), true, "Physical names stay across layer changes");
  await settlements.uncheck();
  assert.equal(await town.isHidden(), true);

  const search = page.getByRole("searchbox", { name: "Search map names" });
  await search.fill("Latchford");
  const result = page.getByRole("list", { name: "Matching map names" }).getByRole("link");
  const resultHash = await result.getAttribute("href");
  await result.press("Enter");
  await page.waitForURL(new URL(resultHash, reader).href);
  await detail.getByRole("link", { name: "Latchford Rise", exact: true }).waitFor();
  await marker(page, "mis-latchford-rise").waitFor();
  await filters.click();
  await settlements.uncheck();
  assert.equal(await marker(page, "mis-latchford-rise").isHidden(), true);
  await detail.getByText("This location is hidden by the current map filters.").waitFor();
  await settlements.check();
  await marker(page, "mis-latchford-rise").waitFor();
  await page.goBack();
  await result.waitFor();
  assert.equal(await search.inputValue(), "Latchford");
  assert.equal(await wards.isChecked(), true);
  assert.equal(await settlements.isChecked(), false);
  assert.equal(await result.evaluate((link) => document.activeElement === link), true);
  await page.getByText("All mapped places", { exact: true }).click();
  assert.equal(await page.getByRole("list", { name: "Mapped places" }).getByRole("link").count(), 28);
});

test("Mistmere camera maintains a projected wheel anchor as the image eases", { timeout: 50000 }, async (t) => {
  const page = await offlinePage(t, { viewport: { width: 1280, height: 800 } });
  await page.goto(mapURL);
  await mapImage(page).evaluate((image) => image.decode());
  const map = mapRegion(page);
  const image = await mapImage(page).boundingBox();
  const point = { x: image.x + image.width / 2, y: image.y + image.height / 2 - 12 };
  for (let step = 0; step < 11; step++) await map.press("=");
  await atZoom(page, 160);
  await page.waitForFunction(() => Number(document.querySelector(".map-stage").style.getPropertyValue("--map-scale")) === 1.6);
  const before = await zoomAround(page, point);
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, -75);
  await atZoom(page, 170);
  await page.waitForFunction(() => Number(document.querySelector(".map-stage").style.getPropertyValue("--map-scale")) === 1.7);
  const after = await zoomAround(page, point);
  assert.ok(after[2] > before[2]);
  assert.ok(Math.abs(after[0] - before[0]) * after[2] <= 2.5);
  assert.ok(Math.abs(after[1] - before[1]) * after[2] <= 2.5);
  await page.getByTitle("Map filters", { exact: true }).click();
  await page.getByRole("button", { name: "Full map", exact: true }).click();
  await atZoom(page, 100);
});

test("Mistmere phone keeps native touch in the viewer up to 18×", { timeout: 50000 }, async (t) => {
  const page = await offlinePage(t, { viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true,
    reducedMotion: "reduce" });
  await page.goto(mapURL);
  await mapImage(page).evaluate((image) => image.decode());
  const map = mapRegion(page);
  const box = await mapImage(page).boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const pair = (span) => [{ id: 0, x: x - span / 2, y }, { id: 1, x: x + span / 2, y }];
  await touch("touchStart", pair(14));
  await touch("touchMove", pair(280));
  await atZoom(page, 1800);
  await touch("touchEnd", []);
  const pan = () => map.evaluate((element) => element.scrollLeft);
  const before = await pan();
  await touch("touchStart", [{ x, y }]);
  await touch("touchMove", [{ x: x - 65, y }]);
  await touch("touchEnd", []);
  assert.ok(await pan() > before);
  assert.equal(await page.evaluate(() => visualViewport.scale), 1);
  assert.equal(page.url(), mapURL);
  assert.equal(await page.getByRole("complementary", { name: "Location details" }).count(), 0);
  await map.press("0");
  await atZoom(page, 100);
});

test("phone search reveals the chosen name beside the pane without moving on a direct tap", { timeout: 50000 }, async (t) => {
  const page = await offlinePage(t, {
    viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true, reducedMotion: "reduce",
  });
  await page.goto(mapURL);
  await mapImage(page).evaluate((image) => image.decode());
  const filters = page.getByTitle("Map filters", { exact: true });
  const detail = page.getByRole("complementary", { name: "Location details" });
  const position = () => mapRegion(page).evaluate((view) => ({
    left: view.scrollLeft, top: view.scrollTop, scale: view.firstElementChild.style.getPropertyValue("--map-scale"),
  }));
  const searchFor = async (name) => {
    await filters.tap();
    await page.getByRole("searchbox", { name: "Search map names" }).fill(name);
    await page.getByRole("list", { name: "Matching map names" }).getByRole("link", { name, exact: true }).tap();
    await detail.getByRole("link", { name, exact: true }).waitFor();
  };

  await searchFor("Whispwater");
  const label = marker(page, "mis-whispwater").locator(".mistmere-map-name");
  const glyph = await label.boundingBox();
  const overlay = await detail.boundingBox();
  assert.ok(glyph.x > overlay.x + overlay.width, "The selected name is visible beside the open pane");

  const afterSearch = await position();
  await detail.getByRole("link", { name: "Close location details" }).tap();
  await detail.waitFor({ state: "hidden" });
  assert.deepEqual(await position(), afterSearch, "Closing the pane leaves the camera alone");
  const tap = await label.evaluate((text) => {
    const bounds = text.getBoundingClientRect();
    for (let y = Math.ceil(bounds.top); y < bounds.bottom; y++) {
      for (let x = Math.ceil(bounds.left); x < bounds.right; x++) {
        if (document.elementFromPoint(x, y)?.closest('[data-map-pin="mis-whispwater"]')) return { x, y };
      }
    }
    return null;
  });
  assert.ok(tap, "The visible label has a real touch target");
  await page.touchscreen.tap(tap.x, tap.y);
  await detail.getByRole("link", { name: "Whispwater", exact: true }).waitFor();
  assert.deepEqual(await position(), afterSearch, "Tapping a visible name leaves the camera alone");

  await mapRegion(page).press("0");
  await atZoom(page, 100);
  await searchFor("Mistmere");
  const capital = await marker(page, "mistmere-capital").locator(".mistmere-map-name").boundingBox();
  assert.ok(capital.x > overlay.x + overlay.width, "A result visible at Full map is also revealed beside the pane");

  await searchFor("Glimmerholt");
  const title = detail.getByRole("link", { name: "Glimmerholt", exact: true });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 740 });
    const lineCount = await title.evaluate((link) => {
      const text = document.createRange();
      text.selectNodeContents(link);
      return text.getClientRects().length;
    });
    assert.equal(lineCount, 1, `The Glimmerholt title fits on one line at ${width}px`);
  }
});

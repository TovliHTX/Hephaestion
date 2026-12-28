import assert from "node:assert/strict";
import test from "node:test";
import { demoURL, openBrowser, watchOffline } from "./browser-helpers.mjs";

async function openMap(t, options = {}) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true, viewport: { width: 1180, height: 850 }, ...options,
  });
  page.setDefaultTimeout(6000);
  const failures = watchOffline(page);
  t.after(() => assert.deepEqual(failures, []));
  await page.goto(demoURL + "#map");
  return page;
}

test("reader zoom and pan preserve a selected marker and its article route", async (t) => {
  const page = await openMap(t);
  const map = page.getByRole("region", { name: "Map viewport" });
  const pin = map.locator('[data-map-pin="sample-site-a"]');
  const detail = page.getByRole("complementary", { name: "Location details" })
    .getByRole("link", { name: "Sample Site A", exact: true });
  await pin.click();
  await detail.waitFor();
  const pinHash = await pin.getAttribute("href");
  const detailHash = await detail.getAttribute("href");

  const zoom = page.getByRole("button", { name: "Zoom in" });
  await zoom.press("Enter");
  await page.getByText("150%", { exact: true }).waitFor();
  const geometry = await map.evaluate((viewport) => {
    const stage = viewport.querySelector(".map-stage");
    const marker = stage.querySelector('[data-map-pin="sample-site-a"]');
    return {
      viewport: viewport.clientWidth, stage: stage.offsetWidth, marker: marker.offsetLeft,
      left: viewport.scrollLeft,
    };
  });
  assert.ok(geometry.stage > geometry.viewport);
  assert.ok(Math.abs(geometry.marker / geometry.stage - .35) < .01);
  assert.equal(await pin.getAttribute("aria-current"), "location");
  assert.equal(await detail.getAttribute("href"), detailHash);

  await page.getByRole("button", { name: "Pan right" }).click();
  assert.ok(await map.evaluate((viewport) => viewport.scrollLeft) > geometry.left);
  await map.press("ArrowLeft");
  assert.ok(await map.evaluate((viewport) => viewport.scrollLeft) < geometry.left);

  await map.scrollIntoViewIfNeeded();
  const bounds = await map.boundingBox();
  const y = bounds.y + bounds.height / 4;
  await page.mouse.move(bounds.x + bounds.width / 3, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 6, y, { steps: 4 });
  await page.mouse.up();
  assert.ok(await map.evaluate((viewport) => viewport.scrollLeft) > 0);

  const reset = page.getByRole("button", { name: "Reset map" });
  await reset.press("Enter");
  assert.equal(await reset.getAttribute("aria-disabled"), "true");
  assert.equal(await reset.evaluate((button) => button === document.activeElement), true);
  assert.equal(await map.getAttribute("data-map-zoomed"), null);
  assert.equal(await map.evaluate((viewport) => viewport.scrollLeft), 0);
  await detail.click();
  await page.getByRole("heading", { name: "Sample Site A", exact: true }).waitFor();
  const miniMap = page.getByRole("link", { name: "View Sample Site A on the map" });
  assert.equal(await miniMap.getAttribute("href"), pinHash);
  await miniMap.click();
  await detail.waitFor();
  assert.equal(await pin.getAttribute("aria-current"), "location");
  assert.equal(await page.locator("[data-map-lore-card]").getAttribute("data-state"), "latched");
});

test("reader pin search, category filtering, and marker layers work independently", async (t) => {
  const page = await openMap(t);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  const filter = page.getByRole("combobox", { name: "Pin category" });
  const layers = page.getByRole("group", { name: "Map layers" });
  const matches = page.getByRole("list", { name: "Matching pins" });
  const region = matches.getByRole("link", { name: "Sample Survey Region", exact: true });
  const regionPin = page.locator('[data-map-pin="sample-region"]');
  const sitePin = page.locator('[data-map-pin="sample-site-a"]');

  await search.fill("test basin");
  await region.waitFor();
  assert.equal(await matches.getByRole("link").count(), 1);
  assert.equal(await region.getAttribute("href"), await regionPin.getAttribute("href"));

  await filter.selectOption("location");
  await page.getByText("No matching pins.", { exact: true }).waitFor();
  await filter.selectOption("all");
  const regions = layers.getByRole("checkbox", { name: "Regions", exact: true });
  await regions.uncheck();
  await regionPin.waitFor({ state: "hidden" });
  await page.getByText("No matching pins.", { exact: true }).waitFor();
  await regions.check();

  await search.fill("");
  await filter.selectOption("geography");
  await sitePin.waitFor({ state: "hidden" });
  await region.click();
  const title = page.getByRole("complementary", { name: "Location details" })
    .getByRole("link", { name: "Sample Survey Region", exact: true });
  await title.waitFor();
  assert.equal(await regionPin.getAttribute("aria-current"), "location");
  await title.click();
  await page.getByRole("heading", { name: "Sample Survey Region", exact: true }).waitFor();
});

test("filtering a selected map pin keeps its details and restores its preview when shown again", async (t) => {
  const page = await openMap(t);
  const pin = page.locator('[data-map-pin="sample-site-a"]');
  const pane = page.getByRole("complementary", { name: "Location details" });
  const article = pane.getByRole("link", { name: "Sample Site A", exact: true });
  const notice = pane.getByText("This location is hidden by the current map filters.", { exact: true });
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  const category = page.getByRole("combobox", { name: "Pin category" });
  const layer = page.getByRole("checkbox", { name: "Locations", exact: true });
  const popup = page.locator("[data-map-lore-card]");
  await pin.click();
  await article.waitFor();
  const articleRoute = await article.getAttribute("href");
  await page.getByRole("button", { name: "Zoom in" }).click();

  async function staysSelectedOffMap() {
    await notice.waitFor();
    await pin.waitFor({ state: "hidden" });
    await popup.waitFor({ state: "detached" });
    assert.equal(await pin.getAttribute("aria-current"), "location");
    assert.equal(await article.getAttribute("href"), articleRoute);
  }

  async function returnsToMap() {
    await notice.waitFor({ state: "hidden" });
    await pin.waitFor();
    assert.equal(await pin.getAttribute("aria-current"), "location");
    await page.locator('[data-map-lore-card][data-state="latched"]')
      .getByRole("heading", { name: "Sample Site A", exact: true }).waitFor();
    await page.getByText("150%", { exact: true }).waitFor();
  }

  await search.fill("nothing matches");
  await staysSelectedOffMap();
  await search.fill("");
  await returnsToMap();

  await popup.getByRole("button", { name: "Close map preview" }).click();
  await search.fill("Sample Site A");
  assert.equal(await notice.isVisible(), false);
  assert.equal(await popup.count(), 0, "A filter that leaves the pin visible respects an explicit preview close");
  await search.fill("");

  await category.selectOption("geography");
  await staysSelectedOffMap();
  await category.selectOption("all");
  await returnsToMap();

  await layer.uncheck();
  await staysSelectedOffMap();
  await layer.check();
  await returnsToMap();

  await search.fill("Sample Site B");
  await page.getByRole("list", { name: "Matching pins" })
    .getByRole("link", { name: "Sample Site B", exact: true }).click();
  await pane.getByRole("link", { name: "Sample Site B", exact: true }).waitFor();
  await page.goBack();
  await staysSelectedOffMap();
  await search.fill("");
  await returnsToMap();
});

test("small touch view can swipe a zoomed map with reduced motion and no page overflow", async (t) => {
  const viewport = { width: 360, height: 740 };
  const page = await openMap(t, { viewport, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const zoom = page.getByRole("button", { name: "Zoom in" });
  await zoom.focus();
  await zoom.press("Enter");
  await page.getByText("150%", { exact: true }).waitFor();
  assert.equal(await zoom.evaluate((button) => getComputedStyle(button).transitionDuration), "0s");
  const map = page.getByRole("region", { name: "Map viewport" });
  await map.scrollIntoViewIfNeeded();
  const bounds = await map.boundingBox();
  const left = await map.evaluate((element) => element.scrollLeft);
  const cdp = await page.context().newCDPSession(page);
  const y = Math.round(bounds.y + bounds.height / 3);
  const x = Math.round(bounds.x + bounds.width * .8);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let step = 1; step <= 5; step++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 18 * step, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction((previous) => document.querySelector(".map-viewport").scrollLeft > previous, left);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("Back from a location article restores the map search, category, and marker layers", async (t) => {
  const page = await openMap(t);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  const category = page.getByRole("combobox", { name: "Pin category" });
  const locations = page.getByRole("checkbox", { name: "Locations", exact: true });
  const matches = page.getByRole("list", { name: "Matching pins" });
  const details = page.getByRole("complementary", { name: "Location details" });
  const site = "Sample Site A";
  const region = "Sample Survey Region";

  await page.locator('[data-map-pin="sample-site-a"]').click();
  await search.fill(site);
  await matches.getByRole("link", { name: site, exact: true }).waitFor();
  await details.getByRole("link", { name: site, exact: true }).click();
  await page.getByRole("heading", { name: site, exact: true }).waitFor();
  await page.goBack();
  await matches.getByRole("link", { name: site, exact: true }).waitFor();
  assert.equal(await search.inputValue(), site);
  await details.getByRole("link", { name: site, exact: true }).waitFor();

  await search.fill("");
  await locations.uncheck();
  await category.selectOption("geography");
  await matches.getByRole("link", { name: region, exact: true }).click();
  await details.getByRole("link", { name: region, exact: true }).click();
  await page.getByRole("heading", { name: region, exact: true }).waitFor();
  await page.goBack();
  await details.getByRole("link", { name: region, exact: true }).waitFor();
  assert.equal(await locations.isChecked(), false);
  assert.equal(await category.inputValue(), "geography");
  await matches.getByRole("link", { name: region, exact: true }).waitFor();
});

test("a map preview keeps its focused marker visible on a small keyboard viewport", async (t) => {
  const page = await openMap(t, { viewport: { width: 320, height: 620 }, reducedMotion: "reduce" });
  const pin = page.locator('[data-map-pin="sample-site-b"]');
  for (let attempt = 0; attempt < 35; attempt++) {
    await page.keyboard.press("Tab");
    if (await pin.evaluate((element) => element === document.activeElement)) break;
  }
  await page.getByRole("region", { name: "Sample Site B", exact: true }).waitFor();
  await page.waitForFunction(() => {
    const pin = document.querySelector('[data-map-pin="sample-site-b"]');
    const box = pin.getBoundingClientRect();
    return pin === document.activeElement && pin.matches(":focus-visible") &&
      pin.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
});

import assert from "node:assert/strict";
import test from "node:test";
import { authorURL, demoURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";
import { populatedReaderURL } from "./populated-reader.mjs";

async function openMap(t, options = {}, url = demoURL) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true, viewport: { width: 1180, height: 850 }, reducedMotion: "reduce", ...options,
  });
  page.setDefaultTimeout(6000);
  const failures = watchOffline(page);
  t.after(() => assert.deepEqual(failures, []));
  await page.goto(url + "#map");
  return page;
}

async function openPopulatedMap(t, options) {
  return openMap(t, options, await populatedReaderURL(t));
}

const terrainControls = (page) => page.getByRole("region", { name: "Map viewport" });

async function showFilters(page) {
  const drawer = page.locator("[data-map-filter-drawer]");
  if (await drawer.getAttribute("open") === null) {
    await drawer.locator(":scope > summary").click();
  }
}

test("immersive terrain fits the viewport and keeps its camera when overlays open", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  const map = page.getByRole("region", { name: "Map viewport" });
  await map.locator("img").evaluate((image) => image.decode());
  const measure = () => map.evaluate((viewport) => {
    const scene = viewport.getBoundingClientRect();
    const image = viewport.querySelector("img");
    const terrain = image.getBoundingClientRect();
    const { clientWidth, scrollWidth, clientHeight, scrollHeight } = document.documentElement;
    return { x: scene.x, y: scene.y, width: scene.width, height: scene.height, bottom: scene.bottom,
      terrain: { x: terrain.x, y: terrain.y, right: terrain.right, bottom: terrain.bottom, ratio: terrain.width / terrain.height },
      ratio: image.naturalWidth / image.naturalHeight, clientWidth, scrollWidth, clientHeight, scrollHeight };
  });
  for (const [width, height] of [[1920, 1080], [1280, 720], [390, 844], [320, 480]]) {
    await page.setViewportSize({ width, height });
    const layout = await measure();
    assert.ok(layout.width === width && layout.bottom === height);
    const headerBottom = await page.locator(".site-header").evaluate((header) => header.getBoundingClientRect().bottom);
    assert.equal(layout.y, headerBottom);
    assert.equal(layout.scrollWidth, layout.clientWidth);
    assert.equal(layout.scrollHeight, layout.clientHeight);
    assert.ok(layout.terrain.x >= layout.x && layout.terrain.y >= layout.y);
    assert.ok(layout.terrain.right <= layout.x + layout.width + 1 && layout.terrain.bottom <= layout.bottom + 1);
    assert.ok(Math.abs(layout.terrain.ratio - layout.ratio) < .01);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  const initial = await measure();
  const siteA = map.getByRole("link", { name: "Show Sample Site A on the map", exact: true });
  const siteB = map.getByRole("link", { name: "Show Sample Site B on the map", exact: true });
  const popup = page.locator("[data-map-lore-card]");
  await siteA.hover();
  await popup.and(page.locator('[data-state="latched"]')).locator("h3").getByText("Sample Site A", { exact: true }).waitFor();
  await siteA.click();
  const pane = page.getByRole("complementary", { name: "Location details" });
  await pane.waitFor();
  assert.equal(await popup.count(), 0);
  const panel = await pane.boundingBox();
  assert.deepEqual(panel, { x: 0, y: initial.y, width: 252, height: initial.height });
  assert.equal(await pane.evaluate((element) => getComputedStyle(element).animationName), "none");
  await siteA.focus();
  assert.equal(await popup.count(), 0, "Focusing the selected name does not duplicate its details");
  await siteB.hover();
  await popup.locator("h3").getByText("Sample Site B", { exact: true }).waitFor();
  await pane.getByRole("link", { name: "Sample Site A", exact: true }).waitFor();
  assert.ok((await popup.boundingBox()).x >= panel.x + panel.width, "The other preview stays beside the panel");
  await siteB.focus();
  await popup.locator("h3").getByText("Sample Site B", { exact: true }).waitFor();
  await siteB.click();
  await pane.getByRole("link", { name: "Sample Site B", exact: true }).waitFor();
  assert.equal(await popup.count(), 0, "Switching details to Site B removes its matching preview");
  assert.deepEqual(await measure(), initial);
  await showFilters(page);
  assert.deepEqual(await measure(), initial);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  await search.press("Escape");
  assert.equal(await search.isVisible(), false);
  assert.equal(await page.locator("[data-map-filter-drawer] > summary").evaluate((summary) => summary === document.activeElement), true);
  await pane.getByRole("link", { name: "Close location details" }).click();
  assert.deepEqual(await measure(), initial);
  await siteB.hover();
  await popup.locator("h3").getByText("Sample Site B", { exact: true }).waitFor();
});

test("reader location panel slides in and scrolls independently beneath the filter dock", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 320, height: 300 }, reducedMotion: "no-preference" });
  const pane = page.getByRole("complementary", { name: "Location details" });
  const viewport = terrainControls(page);
  const exact = await viewport.getByRole("link", { name: "Show Beacon Harbor on the map", exact: true }).getAttribute("href");
  await page.goto(new URL(exact, page.url()).href);
  await page.reload();
  const animation = await pane.evaluate((element) => {
    const [slide] = element.getAnimations();
    return slide && { name: slide.animationName, keyframes: slide.effect.getKeyframes().map(({ translate }) => translate) };
  });
  assert.equal(animation?.name, "map-details-slide-in");
  assert.match(animation.keyframes[0], /-100%/);
  await pane.evaluate(async (element) => Promise.all(element.getAnimations().map(({ finished }) => finished)));
  const frame = await viewport.boundingBox();
  const panel = await pane.boundingBox();
  assert.equal(panel.x, frame.x);
  assert.equal(panel.y, frame.y);
  assert.equal(panel.height, frame.height);
  assert.ok(Math.abs(panel.width - (320 * .75 - 15.6)) < 1);
  const scrolls = await pane.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return { top: element.scrollTop, overflow: getComputedStyle(element).overflowY };
  });
  assert.equal(scrolls.overflow, "auto");
  assert.ok(scrolls.top > 0);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  assert.equal(await page.locator("[data-map-lore-card]").count(), 0);
  await showFilters(page);
  assert.equal(await page.getByRole("searchbox", { name: "Search map pins" }).isVisible(), true);
  await page.getByRole("searchbox", { name: "Search map pins" }).press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await viewport.getByRole("link", { name: "Show Glassmere on the map", exact: true }).hover();
  const preview = page.locator("[data-map-lore-card]").filter({ hasText: "Glassmere" });
  await preview.waitFor();
  const previewBounds = await preview.boundingBox();
  const resizedPanel = await pane.boundingBox();
  assert.ok(previewBounds.x >= resizedPanel.x + resizedPanel.width);
  assert.ok(previewBounds.x + previewBounds.width <= 390);
  await pane.getByRole("link", { name: "Close location details" }).click();
  await page.waitForURL((url) => url.hash === "#map");
  await pane.waitFor({ state: "hidden" });
});

test("reader map names are canonical settlement links and follow tiers and area layers", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 900, height: 900 } });
  const map = page.getByRole("region", { name: "Map viewport" });
  const labels = map.locator(".map-label-layer");
  assert.equal(await labels.getAttribute("aria-hidden"), null);
  assert.equal(await map.locator("svg.map-areas, polygon").count(), 0);
  assert.equal(await labels.getByRole("link").count(), 6);
  assert.equal(await map.locator("[data-map-pin]").count(), 15);
  const site = map.getByRole("link", { name: "Show Sample Site A on the map", exact: true });
  const siteLabel = site.and(map.getByText("Sample Site A", { exact: true }));
  const seaLabel = labels.locator(".map-area-label").getByText("Lantern Sea", { exact: true });
  const regionLabel = labels.locator(".map-area-label").getByText("Sample Survey Region", { exact: true });
  const outpostLabel = map.locator('.map-pin-label[data-map-pin="scale-site-001"]');
  await siteLabel.waitFor();
  await seaLabel.waitFor();
  await regionLabel.waitFor();
  assert.equal(await labels.evaluate((element) => getComputedStyle(element).pointerEvents), "none");
  assert.equal(await map.locator(".map-pin-number").count(), 0);
  assert.equal(await site.count(), 1);
  assert.equal(await outpostLabel.isVisible(), false);
  await site.focus();
  await siteLabel.and(map.locator("[data-map-label-highlight]")).waitFor();
  await site.press("Enter");
  await page.getByRole("complementary", { name: "Location details" }).getByRole("link", { name: "Sample Site A", exact: true }).waitFor();
  await siteLabel.and(map.locator("[data-map-label-highlight]")).waitFor();
  await showFilters(page);
  await page.getByRole("checkbox", { name: "Water", exact: true }).uncheck();
  await seaLabel.waitFor({ state: "hidden" });
  await page.getByRole("checkbox", { name: "Regional", exact: true }).uncheck();
  await regionLabel.waitFor({ state: "hidden" });

  await showFilters(page);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  await search.fill("Survey Outpost 001");
  await page.getByRole("list", { name: "Matching pins" }).getByRole("link", { name: "Survey Outpost 001", exact: true }).press("Enter");
  await page.getByText("300%", { exact: true }).waitFor();
  await outpostLabel.and(map.locator("[data-map-label-highlight]")).waitFor();
  await siteLabel.waitFor({ state: "hidden" });
});

test("narrow maps keep clusters and visible labels distinct without horizontal overflow", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const map = page.getByRole("region", { name: "Map viewport" });
  const cluster = map.locator("[data-map-cluster]").first();
  await cluster.waitFor();
  assert.match(await cluster.textContent(), /\S.+ \+\d+/);
  const count = cluster.locator(".map-cluster-label-count");
  assert.match(await count.textContent(), /^\+\d+$/);
  assert.equal(await count.evaluate((element) => {
    const own = element.getBoundingClientRect();
    const button = element.parentElement.getBoundingClientRect();
    return own.right <= button.right && own.width > 0;
  }), true, "The cluster count stays visible as the nearby name contracts");
  assert.equal(await map.locator(".map-pin-number").count(), 0);
  await map.locator(".map-area-label:visible").first().waitFor();
  const visible = await map.locator(".map-coordinate-label:visible").evaluateAll((items) => items.map((item) => {
    const { left, right, top, bottom } = item.getBoundingClientRect();
    return { left, right, top, bottom };
  }));
  assert.ok(visible.length > 1);
  assert.ok(visible.every((a, index) => visible.slice(index + 1).every((b) =>
    a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom,
  )));
  assert.equal(await map.locator('.map-pin-label[data-map-pin="scale-site-008"]').isVisible(), false);
  await cluster.tap();
  const chooser = page.getByRole("region", { name: "Overlapping pins", exact: true });
  await chooser.waitFor();
  assert.ok(await chooser.getByRole("link").count() >= 2);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("reader names keep a fixed size and anchor through five-point zoom steps", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 320, height: 844 }, reducedMotion: "reduce" });
  const map = page.getByRole("region", { name: "Map viewport" });
  const capitals = map.getByRole("button", { name: /overlapping map pins near Survey Capital 008/ });
  await capitals.waitFor();

  async function stepThroughZoom(label) {
    return label.evaluate(async (element) => {
      const stage = element.closest(".map-stage");
      const resize = () => new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const read = () => ({ x: element.offsetLeft, y: element.offsetTop, labelWidth: element.offsetWidth,
        font: getComputedStyle(element).fontSize, stageWidth: stage.clientWidth, stageHeight: stage.clientHeight });
      await resize();
      const initial = read();
      const samples = [];
      for (const direction of ["in", "in", "in", "out", "out", "out"]) {
        stage.parentElement.dispatchEvent(new KeyboardEvent("keydown", { key: direction === "in" ? "=" : "-", bubbles: true }));
        const immediate = read();
        await resize();
        samples.push({ immediate, settled: read() });
      }
      return { initial, samples };
    });
  }

  const capitalReadings = await stepThroughZoom(capitals);
  const initialCapital = capitalReadings.initial;
  for (const { immediate, settled } of capitalReadings.samples) {
    assert.deepEqual(immediate, settled, "The name follows the image before the collision pass");
    assert.equal(settled.font, initialCapital.font);
    assert.equal(settled.labelWidth, initialCapital.labelWidth, "Zoom does not expand a truncated name");
    assert.ok(Math.abs(settled.x - initialCapital.x - (settled.stageWidth - initialCapital.stageWidth) * .238) < 2);
    assert.ok(Math.abs(settled.y - initialCapital.y - (settled.stageHeight - initialCapital.stageHeight) * .203) < 2);
  }
  assert.deepEqual(capitalReadings.samples.at(-1).settled, initialCapital);

  await page.setViewportSize({ width: 390, height: 844 });
  const seaLabel = map.locator(".map-area-label").getByText("Lantern Sea", { exact: true });
  await seaLabel.waitFor();
  const sea = await stepThroughZoom(seaLabel);
  let previous = sea.initial;
  for (const { immediate, settled } of sea.samples) {
    assert.deepEqual(immediate, settled);
    assert.equal(settled.font, previous.font);
    assert.ok(Math.abs(settled.y - previous.y) < 10, "A nearby change in magnification retains the sea label's placement");
    previous = settled;
  }
  assert.deepEqual(previous, sea.initial);
});

test("major geographic names are larger and use a theme-aware amber cue", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 1180, height: 850 }, reducedMotion: "reduce" });
  const map = page.getByRole("region", { name: "Map viewport" });
  const label = (name) => map.locator(".map-area-label").getByText(name, { exact: true });
  const sea = label("Lantern Sea");
  const range = label("Cinderback Range");
  const lake = label("Glassmere");
  const forest = label("Silverwood");
  const style = (locator) => locator.evaluate((element) => {
    const css = getComputedStyle(element);
    return { size: parseFloat(css.fontSize), glow: css.getPropertyValue("--map-label-glow").trim(),
      amber: css.getPropertyValue("--amber-glow").trim(), shadow: css.textShadow,
      background: css.backgroundColor };
  });
  await sea.waitFor();
  assert.ok((await style(sea)).size > (await style(lake)).size);
  assert.ok((await style(range)).size > (await style(forest)).size);
  assert.equal((await style(sea)).glow, "transparent");
  await sea.hover();
  const hovered = await style(sea);
  assert.equal(hovered.glow, hovered.amber);
  assert.equal(hovered.background, "rgba(0, 0, 0, 0)");
  await page.emulateMedia({ forcedColors: "active" });
  assert.equal((await style(sea)).glow, "transparent");
  assert.notEqual((await style(sea)).shadow, hovered.shadow);
});

test("the compact mobile legend explains settlement sizes, zoom thresholds, and area overlays", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 360, height: 740 } });
  await showFilters(page);
  const legend = page.locator(".map-legend");
  assert.equal(await legend.getAttribute("open"), null);
  await legend.locator("summary").press("Enter");
  await legend.getByRole("heading", { name: "Settlement names", exact: true }).waitFor();

  const tiers = [["capital", "Capital", 100], ["city", "City", 100], ["town", "Town", 150],
    ["village", "Village", 200], ["outpost", "Outpost", 300]];
  let previousSize = Infinity;
  for (const [kind, label, zoom] of tiers) {
    await legend.getByText(`${label} from ${zoom}%`, { exact: true }).waitFor();
    const sample = legend.locator(`.map-legend-name[data-pin-kind="${kind}"]`);
    const pin = page.locator(`[data-map-pin][data-pin-kind="${kind}"]`).first();
    const fontSize = (locator) => locator.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    const size = await fontSize(sample);
    assert.equal(size, await fontSize(pin), `${label} matches the rendered name size`);
    assert.ok(size < previousSize);
    previousSize = size;
  }

  for (const [layer, label] of [["regional", "Regional"], ["political", "Political"], ["water", "Water"], ["feature", "Features"]]) {
    await legend.getByText(label, { exact: true }).waitFor();
    const sample = legend.locator(`.map-legend-area-name[data-legend-layer="${layer}"]`);
    assert.equal(await sample.evaluate((element) => getComputedStyle(element).fontStyle), "italic");
  }
  assert.equal(await legend.locator("svg").count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await page.goto(demoURL + "#map");
  await showFilters(page);
  await legend.locator("summary").press("Enter");
  await legend.getByRole("heading", { name: "Map names", exact: true }).waitFor();
  await legend.getByText("Standard name at all zoom levels", { exact: true }).waitFor();
  assert.equal(await legend.getByRole("heading", { name: "Area names", exact: true }).count(), 0);
  await page.goto(authorURL + "#map");
  assert.ok(await page.locator("[data-map-pin] .map-pin-number").count());
  assert.ok(await page.locator(".map-areas polygon").count());
  assert.equal(await page.getByRole("group", { name: "Pan map", exact: true }).getByRole("button").count(), 4);
  await page.getByRole("button", { name: "Zoom in" }).press("Enter");
  await page.getByText("150%", { exact: true }).waitFor();
});

test("settlement pins appear at their zoom tier and exact links reveal smaller settlements", async (t) => {
  const page = await openPopulatedMap(t);
  const outpost = page.locator('[data-map-pin="scale-site-001"]');
  const zoom = terrainControls(page);
  const reset = terrainControls(page);
  const visibleKind = (kind) => page.locator(`[data-map-pin][data-pin-kind="${kind}"]:visible`).count();
  assert.ok(await visibleKind("capital"));
  assert.ok(await visibleKind("city"));
  assert.equal(await visibleKind("town"), 0);
  assert.equal(await visibleKind("village"), 0);
  assert.equal(await visibleKind("outpost"), 0);
  for (let step = 0; step < 9; step += 1) await zoom.press("=");
  await page.getByText("145%", { exact: true }).waitFor();
  assert.equal(await visibleKind("town"), 0);
  await zoom.press("=");
  await page.getByText("150%", { exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('[data-pin-kind="town"]:not([data-map-tier-hidden])'));
  assert.equal(await visibleKind("village"), 0);
  for (let step = 0; step < 9; step += 1) await zoom.press("=");
  await page.getByText("195%", { exact: true }).waitFor();
  assert.equal(await visibleKind("village"), 0);
  await zoom.press("=");
  await page.getByText("200%", { exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('[data-pin-kind="village"]:not([data-map-tier-hidden])'));
  assert.equal(await visibleKind("outpost"), 0);
  await reset.press("0");

  await showFilters(page);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  const title = (await outpost.getAttribute("aria-label")).replace(/^Show | on the map$/g, "");
  await search.fill(title);
  const results = page.getByRole("list", { name: "Matching pins" });
  const match = results.getByRole("link", { name: title, exact: true });
  await results.getByText("Shown from 300% zoom", { exact: true }).waitFor();
  await match.click();
  await page.getByText("300%", { exact: true }).waitFor();
  assert.equal(await outpost.getAttribute("aria-current"), "location");
  await results.getByText("Shown from 300% zoom", { exact: true }).waitFor({ state: "hidden" });
  const article = page.locator("[data-map-detail-title]");
  const original = await outpost.getAttribute("href");
  await article.click();
  const miniature = page.locator(".article-mini-map");
  assert.equal(await miniature.getAttribute("href"), original);
  assert.equal(await miniature.locator('[data-pin-kind="outpost"]').count(), 1);
  await miniature.click();
  await page.getByText("300%", { exact: true }).waitFor();
  assert.equal(await outpost.getAttribute("aria-current"), "location");
  for (let step = 0; step < 21; step += 1) await zoom.press("=");
  await page.getByText("400%", { exact: true }).waitFor();
  await zoom.press("=");
  assert.equal(await page.locator("[data-map-zoom-status]").textContent(), "400%");
  await zoom.press("-");
  await page.getByText("395%", { exact: true }).waitFor();
});

test("map areas have independent layers, keyboard previews, and exact article return links", async (t) => {
  const page = await openPopulatedMap(t);
  const regional = page.getByRole("checkbox", { name: "Regional", exact: true });
  const political = page.getByRole("checkbox", { name: "Political", exact: true });
  const region = page.locator('[data-area-layer="regional"]');
  const boundary = page.locator('[data-area-layer="political"]');
  await region.waitFor();
  await boundary.waitFor({ state: "hidden" });
  await showFilters(page);
  await political.check();
  await boundary.waitFor();
  await regional.uncheck();
  await region.waitFor({ state: "hidden" });
  await boundary.waitFor();

  await page.locator("[data-map-filter-drawer] > summary").click();
  const sea = page.locator('[data-area-layer="water"][href*="demo-chart-lantern-sea"]');
  const terrain = await page.locator(".map-reader .map-image").boundingBox();
  const blankWater = { x: terrain.x + terrain.width * .03, y: terrain.y + terrain.height * .66 };
  assert.equal(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y).matches(".map-image"), blankWater), true);
  await page.mouse.click(blankWater.x, blankWater.y);
  assert.equal(new URL(page.url()).hash, "#map", "Unlabeled terrain inside a former area polygon has no route");
  const route = await sea.getAttribute("href");
  const seaName = page.locator(`[data-map-area-label="${await sea.getAttribute("data-map-area")}"]`);
  assert.equal(await seaName.count(), 1);
  assert.equal(await sea.evaluate((element) => element.tabIndex), 0);
  await seaName.hover();
  await page.locator("[data-map-lore-card]").getByText("Lantern Sea").waitFor();
  await seaName.click();
  await page.waitForURL((url) => url.hash === route);
  const fromName = await page.locator("[data-map-detail-title]").getAttribute("href");
  await page.getByRole("link", { name: "Close location details" }).click();
  await sea.focus();
  await page.locator('[data-map-lore-card]').getByText("Lantern Sea").waitFor();
  await sea.press("Enter");
  await page.locator("[data-map-detail-title]").getByText("Lantern Sea").waitFor();
  assert.equal(await page.locator("[data-map-detail-title]").getAttribute("href"), fromName);
  await page.locator("[data-map-detail-title]").click();
  const miniature = page.locator(".article-mini-map");
  assert.equal(await miniature.getAttribute("href"), route);
  await miniature.click();
  assert.equal(await sea.getAttribute("aria-current"), "location");
  await showFilters(page);
  const water = page.getByRole("checkbox", { name: "Water", exact: true });
  await water.uncheck();
  await sea.waitFor({ state: "hidden" });
  await page.getByText("This location is hidden by the current map filters.").waitFor();
});

test("a mobile tap opens water lore and political areas open on click", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const sea = page.getByRole("link", { name: "Show Lantern Sea on the map", exact: true });
  const seaName = page.locator(".map-area-label").getByText("Lantern Sea", { exact: true });
  await terrainControls(page).press("=");
  await page.getByText("105%", { exact: true }).waitFor();
  await seaName.tap();
  await page.locator("[data-map-detail-title]").getByText("Lantern Sea").waitFor();
  const fromName = await page.locator("[data-map-detail-title]").getAttribute("href");
  await page.getByRole("link", { name: "Close location details" }).click();
  await sea.tap();
  assert.equal(await page.locator("[data-map-detail-title]").getAttribute("href"), fromName);
  await page.getByRole("link", { name: "Close location details" }).click();
  await showFilters(page);
  for (const layer of await page.getByRole("group", { name: "Map layers", exact: true }).getByRole("checkbox").all()) {
    await layer.uncheck();
  }
  await page.getByRole("checkbox", { name: "Political", exact: true }).check();
  await page.locator("[data-map-filter-drawer] > summary").click();
  const boundary = page.getByRole("link", { name: "Show Ebbwater Compact on the map", exact: true });
  assert.equal(await boundary.count(), 1);
  await boundary.tap();
  await page.waitForURL((url) => url.hash.includes("location=demo-ebbwater-compact"));
});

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

  const zoom = terrainControls(page);
  await zoom.press("=");
  await page.getByText("105%", { exact: true }).waitFor();
  for (let step = 1; step < 10; step += 1) await map.press("=");
  await page.getByText("150%", { exact: true }).waitFor();
  const geometry = await map.evaluate((viewport) => {
    const stage = viewport.querySelector(".map-stage");
    const marker = stage.querySelector('[data-map-pin="sample-site-a"]');
    return {
      viewport: viewport.clientWidth, stage: stage.offsetWidth, mapX: marker.style.getPropertyValue("--map-x"),
      left: viewport.scrollLeft,
    };
  });
  assert.ok(geometry.stage > geometry.viewport);
  assert.equal(geometry.mapX, "35%");
  assert.equal(await pin.getAttribute("aria-current"), "location");
  assert.equal(await detail.getAttribute("href"), detailHash);

  assert.equal(await page.getByRole("group", { name: "Pan map", exact: true }).count(), 0);
  await map.press("ArrowRight");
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

  const reset = terrainControls(page);
  await reset.press("0");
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
  assert.equal(await page.locator("[data-map-lore-card]").count(), 0);
});

test("direct wheel zoom anchors the map and lets a narrow drawer scroll independently", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 1180, height: 850 } });
  const map = page.getByRole("region", { name: "Map viewport" });
  await map.locator("img").evaluate((image) => image.decode());
  for (let step = 0; step < 10; step += 1) await terrainControls(page).press("=");
  const bounds = await map.boundingBox();
  const pointer = { x: bounds.x + bounds.width * .45, y: bounds.y + bounds.height * .4 };
  const imagePoint = () => map.locator(".map-stage").evaluate((stage, { x, y }) => {
    const bounds = stage.getBoundingClientRect();
    return { x: (x - bounds.left) / bounds.width, y: (y - bounds.top) / bounds.height };
  }, pointer);
  const before = await imagePoint();
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.wheel(0, -120);
  await page.getByText("155%", { exact: true }).waitFor();
  const after = await imagePoint();
  assert.ok(Math.abs(after.x - before.x) < .005 && Math.abs(after.y - before.y) < .005);

  await page.setViewportSize({ width: 320, height: 480 });
  await showFilters(page);
  await page.locator(".map-legend summary").click();
  const sheet = page.locator(".map-filter-sheet");
  const controls = await sheet.boundingBox();
  const dock = await page.locator("[data-map-filter-drawer] > summary").boundingBox();
  assert.ok(controls.y >= 116 && controls.y + controls.height <= dock.y, "The drawer opens upward within the short screen");
  assert.ok(Math.abs(dock.x + dock.width / 2 - 160) < 2, "The dock stays centered");
  await page.mouse.move(controls.x + controls.width - 8, controls.y + controls.height - 15);
  await page.mouse.wheel(0, 240);
  await page.waitForFunction(() => document.querySelector(".map-filter-sheet").scrollTop > 0);
  assert.equal(await page.locator("[data-map-zoom-status]").textContent(), "155%");
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  assert.equal(await page.locator(".map-camera").count(), 0);
});

test("a Chromium trackpad spread and pinch zoom the reader map around the terrain pointer", async (t) => {
  const page = await openMap(t, {}, readerURL);
  const viewport = terrainControls(page);
  await viewport.locator("img").evaluate((image) => image.decode());
  await viewport.evaluate((element) => {
    for (let step = 0; step < 10; step += 1) {
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "=", bubbles: true }));
    }
  });
  const status = page.locator("[data-map-zoom-status]");
  assert.equal(await status.textContent(), "150%");

  const point = { x: 500, y: 350 };
  await page.mouse.move(point.x, point.y);
  await page.waitForFunction(() => document.querySelector(".map-image:hover"));
  const anchor = ({ x, y }) => viewport.locator(".map-stage").evaluate((stage, target) => {
    const box = stage.getBoundingClientRect();
    return [(target.x - box.left) / box.width, (target.y - box.top) / box.height];
  }, { x, y });
  const before = await anchor(point);
  const cdp = await page.context().newCDPSession(page);
  t.after(() => cdp.detach().catch(() => {}));
  await page.evaluate(() => {
    window.trackpadEvents = [];
    window.addEventListener("wheel", (event) => {
      if (event.ctrlKey) window.trackpadEvents.push({
        trusted: event.isTrusted, canceled: event.defaultPrevented, delta: event.deltaY,
      });
    }, { passive: true });
  });
  const gesture = (scaleFactor) => cdp.send("Input.synthesizePinchGesture", {
    ...point, scaleFactor, relativeSpeed: 250, gestureSourceType: "mouse",
  });
  const zoom = async () => parseInt(await status.textContent(), 10);
  await gesture(1.35);
  const spread = await zoom();
  assert.ok(spread > 150 && (spread - 150) % 5 === 0);
  assert.ok((await anchor(point)).every((value, index) => Math.abs(value - before[index]) < .005));
  await gesture(.75);
  const pinched = await zoom();
  assert.ok(pinched < spread && (spread - pinched) % 5 === 0);
  assert.ok((await anchor(point)).every((value, index) => Math.abs(value - before[index]) < .005));
  const events = await page.evaluate(() => window.trackpadEvents);
  assert.ok(events.some(({ delta }) => delta < 0 && Math.abs(delta) < 6));
  assert.ok(events.some(({ delta }) => delta > 0 && delta < 6));
  assert.ok(events.every(({ trusted, canceled }) => trusted && canceled));
  assert.equal(await page.evaluate(() => visualViewport.scale), 1);

  const bounds = await viewport.boundingBox();
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const centerBefore = await anchor(center);
  await page.mouse.move(500, 30);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -120);
  await page.keyboard.up("Control");
  await status.getByText(`${pinched + 5}%`, { exact: true }).waitFor();
  assert.ok((await anchor(center)).every((value, index) => Math.abs(value - centerBefore[index]) < .005));
});

test("trackpad zoom consumes bound and reversal input only while the reader map is mounted", async (t) => {
  const page = await openMap(t, {}, readerURL);
  const status = page.locator("[data-map-zoom-status]");
  const wheelSequence = (...deltas) => page.evaluate((values) => values.map((deltaY) => {
    const event = new WheelEvent("wheel", { deltaY, ctrlKey: true, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return { canceled: event.defaultPrevented, zoom: document.querySelector("[data-map-zoom-status]")?.textContent };
  }), deltas);
  const wheel = async (delta) => (await wheelSequence(delta))[0].canceled;
  assert.equal(await wheel(20), true, "Pinch at the minimum does not fall through to page zoom");
  // Keep each sample in one gesture burst, independent of Playwright round-trip timing.
  const burst = await wheelSequence(-4, 3, -3, -3);
  assert.ok(burst.every(({ canceled }) => canceled));
  assert.deepEqual(burst.slice(0, 3).map(({ zoom }) => zoom), ["100%", "100%", "100%"],
    "Direction changes discard partial wheel input");
  assert.equal(await status.textContent(), "105%", "Small deltas accumulate to a single five-point step");
  await terrainControls(page).evaluate((element) => {
    for (let step = 0; step < 59; step += 1) {
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "=", bubbles: true }));
    }
  });
  assert.equal(await status.textContent(), "400%");
  assert.equal(await wheel(-20), true, "Spread at the maximum does not fall through to page zoom");
  assert.equal(await status.textContent(), "400%");

  await page.locator("#workspace-name").click();
  await page.waitForURL((url) => !url.hash || url.hash === "#");
  assert.equal(await wheel(-20), false, "Reader home retains browser pinch behavior");
  await page.goBack();
  await status.getByText("100%", { exact: true }).waitFor();
  assert.equal(await wheel(-6), true);
  assert.equal(await status.textContent(), "105%", "Returning to the map installs one camera listener");
  await page.goto(authorURL + "#map");
  assert.equal(await wheel(-20), false, "Author retains browser pinch behavior");
  assert.equal(await status.textContent(), "100%");
});

test("wheel zoom eases around the pointer and smaller names fade in both directions", async (t) => {
  const page = await openPopulatedMap(t, { reducedMotion: "no-preference" });
  const map = terrainControls(page);
  await map.locator("img").evaluate((image) => image.decode());
  const stage = map.locator(".map-stage");
  const viewport = await map.boundingBox();
  const pointer = { x: viewport.x + viewport.width * .47, y: viewport.y + viewport.height * .58 };
  await map.evaluate((element) => {
    for (let step = 0; step < 9; step += 1) {
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "=", bubbles: true }));
    }
  });
  await page.waitForFunction(() => Number(document.querySelector(".map-stage").style.getPropertyValue("--map-scale")) === 1.45);
  const anchor = () => stage.evaluate((element, { x, y }) => {
    const box = element.getBoundingClientRect();
    return { x: (x - box.left) / box.width, y: (y - box.top) / box.height };
  }, pointer);
  const initial = await anchor();
  await page.mouse.move(pointer.x, pointer.y);
  await page.waitForFunction(() => document.querySelector(".map-image:hover"));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  await page.evaluate(() => {
    window.zoomWheel = [];
    document.addEventListener("wheel", (event) => {
      window.zoomWheel.push([event.target.className, event.deltaY, event.clientX, event.clientY]);
    }, { capture: true, passive: true });
  });
  async function sampleZoom(delta, target) {
    await page.evaluate(() => {
      const samples = [];
      window.zoomSamples = samples;
      const stage = document.querySelector(".map-stage");
      const forest = stage.querySelector('[href*="demo-chart-silverwood"]');
      const range = stage.querySelector('[href*="demo-chart-cinderback-range"]');
      let town = stage.querySelector('[data-pin-kind="town"][data-map-pin]:not([hidden])');
      function sample() {
        if (window.zoomSamples !== samples) return;
        town ??= stage.querySelector('[data-pin-kind="town"][data-map-pin]:not([hidden])');
        samples.push({
          scale: Number(stage.style.getPropertyValue("--map-scale")),
          forest: Number(getComputedStyle(forest).opacity),
          range: Number(getComputedStyle(range).opacity),
          town: town && !town.hidden ? Number(getComputedStyle(town).opacity) : null,
          inert: Boolean(stage.querySelector("[data-map-zoom-exit][inert]")),
        });
        if (samples.length < 30) requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await page.mouse.wheel(0, delta);
    try {
      await page.waitForFunction((scale) => Number(document.querySelector(".map-stage").style.getPropertyValue("--map-scale")) === scale, target);
    } catch (error) {
      const reported = await page.locator("[data-map-zoom-status]").textContent();
      const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, pointer);
      const events = await page.evaluate(() => window.zoomWheel);
      throw new Error(`Expected zoom scale ${target}, saw ${reported} over ${hit} with ${JSON.stringify(events)}`, { cause: error });
    }
    return page.evaluate(() => window.zoomSamples);
  }

  const rising = await sampleZoom(-120, 1.5);
  const zoomed = await anchor();
  assert.ok(Math.abs(zoomed.x - initial.x) < .005 && Math.abs(zoomed.y - initial.y) < .005);
  await page.waitForFunction(() => {
    const town = document.querySelector('[data-pin-kind="town"][data-map-pin]:not([hidden])');
    return town && getComputedStyle(town).opacity === "1";
  });
  const entering = await page.evaluate(() => window.zoomSamples);
  assert.ok(entering.some(({ town }) => town > 0 && town < 1));
  const falling = await sampleZoom(120, 1.45);
  for (const samples of [rising, falling]) {
    assert.ok(samples.some(({ scale, forest }) => scale > 1.45 && scale < 1.5 && forest > .875 && forest < .9));
    assert.ok(samples.every(({ range }) => range === 1), "Major landmark text stays at full opacity");
  }
  assert.ok(falling.some(({ inert }) => inert), "Outgoing smaller settlement links do not receive input");
  assert.ok(falling.some(({ town }) => town > 0 && town < 1));
  const back = await anchor();
  assert.ok(Math.abs(back.x - initial.x) < .005 && Math.abs(back.y - initial.y) < .005);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await map.press("=");
  assert.equal(await stage.evaluate((element) => Number(element.style.getPropertyValue("--map-scale"))), 1.5);
  assert.equal(await map.getByRole("link", { name: "Show Silverwood on the map", exact: true })
    .evaluate((link) => getComputedStyle(link).opacity), "1");
});

test("touch pinch zooms in five-point steps without interrupting swipe or name taps", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 390, height: 730 }, hasTouch: true, isMobile: true,
    reducedMotion: "reduce" });
  const map = page.getByRole("region", { name: "Map viewport" });
  const zoom = page.locator("[data-map-zoom-status]");
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const pair = ({ x, y }, distance) => [-1, 1].map((side, id) => ({ id, x: x + side * distance / 2, y }));
  const atZoom = (percent) => zoom.getByText(`${percent}%`, { exact: true }).waitFor();
  await map.locator("img").evaluate((image) => image.decode());

  const cluster = await map.locator("[data-map-cluster]").first().elementHandle();
  const label = await cluster.boundingBox();
  const overCluster = { x: Math.round(label.x + label.width / 2), y: Math.round(label.y + label.height / 2) };
  await touch("touchStart", pair(overCluster, 40));
  await touch("touchMove", pair(overCluster, 100));
  await atZoom(250);
  await page.waitForFunction((element) => !element.isConnected, cluster);
  await touch("touchMove", pair(overCluster, 60));
  await atZoom(150);
  await touch("touchEnd", []);
  assert.equal(new URL(page.url()).hash, "#map", "Pinching a cluster does not open it");
  assert.equal(await page.getByRole("region", { name: "Overlapping pins" }).count(), 0);
  await terrainControls(page).press("0");

  const bounds = await map.locator(".map-image").boundingBox();
  const center = { x: Math.round(bounds.x + bounds.width / 2), y: Math.round(bounds.y + bounds.height / 2) };
  const imagePoint = (point) => map.evaluate((viewport, { x, y }) => {
    const bounds = viewport.querySelector(".map-stage").getBoundingClientRect();
    return { x: (x - bounds.left) / bounds.width, y: (y - bounds.top) / bounds.height };
  }, point);
  const anchor = await imagePoint(center);
  await touch("touchStart", pair(center, 76));
  await touch("touchMove", pair(center, 80));
  await atZoom(105);
  const movedCenter = { x: center.x + 10, y: center.y - 10 };
  await touch("touchMove", pair(movedCenter, 114));
  await atZoom(150);
  const moved = await imagePoint(movedCenter);
  assert.ok(Math.abs(moved.x - anchor.x) < .005);
  await touch("touchMove", pair(center, 320));
  await atZoom(400);
  await touch("touchMove", pair(center, 44));
  await atZoom(100);
  await touch("touchMove", pair(center, 152));
  await atZoom(200);
  await touch("touchEnd", []);
  assert.equal(await page.evaluate(() => visualViewport.scale), 1, "The browser page itself does not zoom");
  assert.equal(new URL(page.url()).hash, "#map");
  assert.equal(await page.locator("[data-map-lore-card]").count(), 0);

  const pan = () => map.evaluate((viewport) => viewport.scrollLeft);
  const before = await pan();
  await touch("touchStart", [{ id: 0, ...center }]);
  await touch("touchMove", [{ id: 0, x: center.x - 45, y: center.y }]);
  await touch("touchEnd", []);
  assert.ok(await pan() > before, "One finger can still swipe the zoomed terrain");
  await map.getByRole("link", { name: "Show Sample Site B on the map", exact: true }).tap();
  await page.locator("[data-map-detail-title]").getByText("Sample Site B", { exact: true }).waitFor();

  await page.goto(new URL("#map", page.url()).href);
  await page.reload();
  await atZoom(100);
  await page.evaluate(() => window.scrollTo(0, 0));
  const fit = await map.locator(".map-image").boundingBox();
  const fitCenter = { x: Math.round(fit.x + fit.width / 2), y: Math.round(fit.y + fit.height / 2) };
  await touch("touchStart", [{ id: 0, ...fitCenter }]);
  for (const distance of [20, 45, 75]) {
    await touch("touchMove", [{ id: 0, x: fitCenter.x, y: fitCenter.y - distance }]);
  }
  await touch("touchEnd", []);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  assert.equal(await map.evaluate((viewport) => viewport.scrollTop), 0);
  assert.equal(await zoom.textContent(), "100%", "One finger does not scroll the page at fit");
});

test("reader pin search, category filtering, and marker layers work independently", async (t) => {
  const page = await openMap(t);
  await showFilters(page);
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
  await matches.getByText("Outside the selected category", { exact: true }).waitFor();
  const regions = layers.getByRole("checkbox", { name: "Regions", exact: true });
  await regions.uncheck();
  await regionPin.waitFor({ state: "hidden" });
  await matches.getByText("Outside the selected category. Regions layer is off", { exact: true }).waitFor();
  await region.press("Enter");
  const title = page.getByRole("complementary", { name: "Location details" })
    .getByRole("link", { name: "Sample Survey Region", exact: true });
  await title.waitFor();
  assert.equal(await page.locator("[data-map-filter-drawer]").getAttribute("open"), null);
  await showFilters(page);
  assert.equal(await filter.inputValue(), "geography");
  assert.equal(await regions.isChecked(), true);
  assert.equal(await regionPin.getAttribute("aria-current"), "location");

  await page.goBack();
  await matches.getByText("Outside the selected category. Regions layer is off", { exact: true }).waitFor();
  assert.equal(await search.inputValue(), "test basin");
  assert.equal(await filter.inputValue(), "location");
  assert.equal(await regions.isChecked(), false);
  assert.equal(await region.evaluate((link) => link === document.activeElement), true);

  await search.fill("no survey location like this");
  await page.getByText("No matching pins. Try another name or reset the pin filters.", { exact: true }).waitFor();
  const reset = page.getByRole("button", { name: "Reset pin filters", exact: true });
  await reset.press("Enter");
  assert.equal(await search.inputValue(), "");
  assert.equal(await filter.inputValue(), "all");
  assert.equal(await regions.isChecked(), true);
  assert.equal(await search.evaluate((input) => input === document.activeElement), true);

  for (const layer of await layers.getByRole("checkbox").all()) await layer.uncheck();
  await page.getByText("No pins match these filters. Reset the pin filters to broaden the results.", { exact: true }).waitFor();
  await reset.press("Enter");
  await filter.selectOption("geography");
  await sitePin.waitFor({ state: "hidden" });
  await region.click();
  await title.waitFor();
  assert.equal(await regionPin.getAttribute("aria-current"), "location");
  await title.click();
  await page.getByRole("heading", { name: "Sample Survey Region", exact: true }).waitFor();
});

test("a touch search result reveals its zoom tier and pin reset leaves area layers and camera alone", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const outpost = page.locator('[data-map-pin="scale-site-001"]');
  const title = (await outpost.getAttribute("aria-label")).replace(/^Show | on the map$/g, "");
  await showFilters(page);
  const water = page.getByRole("checkbox", { name: "Water", exact: true });
  await water.uncheck();
  await showFilters(page);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  await search.fill(title);
  await page.getByRole("list", { name: "Matching pins" }).getByRole("link", { name: title, exact: true }).tap();
  await page.getByRole("complementary", { name: "Location details" }).getByRole("link", { name: title, exact: true }).waitFor();
  await page.getByText("300%", { exact: true }).waitFor();
  await showFilters(page);
  await page.getByRole("button", { name: "Reset pin filters", exact: true }).tap();
  assert.equal(await search.inputValue(), "");
  assert.equal(await water.isChecked(), false);
  assert.equal(await page.locator("[data-map-zoom-status]").textContent(), "300%");
});

test("a zoomed area name tap opens only details and preserves the exact selected route", async (t) => {
  const page = await openPopulatedMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    reducedMotion: "reduce" });
  const outpost = page.locator('[data-map-pin="scale-site-001"]');
  const close = page.getByRole("link", { name: "Close location details" });
  await showFilters(page);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  await search.fill("Survey Outpost 001");
  await page.getByRole("list", { name: "Matching pins" }).getByRole("link", { name: "Survey Outpost 001", exact: true }).tap();
  await page.getByText("300%", { exact: true }).waitFor();
  await close.tap();
  await outpost.tap();
  await close.tap();

  const name = page.locator(".map-area-label").getByText("Sample Survey Region", { exact: true });
  await name.tap();
  await page.waitForURL((url) => url.hash === "#map?location=sample-region&pin=area-0");
  const pane = page.getByRole("complementary", { name: "Location details" });
  await pane.getByRole("link", { name: "Sample Survey Region", exact: true }).waitFor();
  assert.equal(await page.locator("[data-map-lore-card]").count(), 0);
  await close.tap();
  await pane.waitFor({ state: "hidden" });
});

test("filtering a selected map pin keeps its details without reviving the preview", async (t) => {
  const page = await openMap(t);
  const pin = page.locator('[data-map-pin="sample-site-a"]');
  const pane = page.getByRole("complementary", { name: "Location details" });
  const article = pane.getByRole("link", { name: "Sample Site A", exact: true });
  const notice = pane.getByText("This location is hidden by the current map filters.", { exact: true });
  await showFilters(page);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  const category = page.getByRole("combobox", { name: "Pin category" });
  const layer = page.getByRole("checkbox", { name: "Locations", exact: true });
  const popup = page.locator("[data-map-lore-card]");
  await pin.click();
  await article.waitFor();
  const articleRoute = await article.getAttribute("href");
  await terrainControls(page).press("=");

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
    assert.equal(await popup.count(), 0);
    await page.getByText("105%", { exact: true }).waitFor();
  }

  await search.fill("nothing matches");
  await staysSelectedOffMap();
  await search.fill("");
  await returnsToMap();

  await search.fill("Sample Site A");
  assert.equal(await notice.isVisible(), false);
  assert.equal(await popup.count(), 0);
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
  const zoom = terrainControls(page);
  await zoom.focus();
  for (let step = 0; step < 10; step += 1) await zoom.press("=");
  await page.getByText("150%", { exact: true }).waitFor();
  assert.equal(await zoom.evaluate((button) => getComputedStyle(button).transitionDuration), "0s");
  const map = page.getByRole("region", { name: "Map viewport" });
  await map.scrollIntoViewIfNeeded();
  const marker = map.locator('[data-map-pin="sample-site-b"]');
  await marker.scrollIntoViewIfNeeded();
  const bounds = await marker.boundingBox();
  const left = await map.evaluate((element) => element.scrollLeft);
  const cdp = await page.context().newCDPSession(page);
  const y = Math.round(bounds.y + bounds.height / 2);
  const x = Math.round(bounds.x + bounds.width / 2);
  const pinId = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-map-pin]")?.dataset.mapPin, { x, y });
  assert.ok(pinId, "the swipe should start on a pin");
  const startingRoute = page.url();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let step = 1; step <= 5; step++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 18 * step, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction((previous) => document.querySelector(".map-viewport").scrollLeft > previous, left);
  assert.equal(page.url(), startingRoute);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await map.locator(`[data-map-pin="${pinId}"]`).tap();
  await page.waitForURL((url) => url.hash.includes(`location=${pinId}`));
});

test("Back from a location article restores the map search, category, and marker layers", async (t) => {
  const page = await openMap(t);
  await showFilters(page);
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  const category = page.getByRole("combobox", { name: "Pin category" });
  const locations = page.getByRole("checkbox", { name: "Locations", exact: true });
  const matches = page.getByRole("list", { name: "Matching pins" });
  const details = page.getByRole("complementary", { name: "Location details" });
  const site = "Sample Site A";
  const region = "Sample Survey Region";

  await page.locator("[data-map-filter-drawer] > summary").click();
  await page.locator('[data-map-pin="sample-site-a"]').click();
  await showFilters(page);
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
  await showFilters(page);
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

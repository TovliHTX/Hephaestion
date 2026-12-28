import assert from "node:assert/strict";
import test from "node:test";
import { authorURL, demoURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

async function openMap(t, options = {}, url = demoURL) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true, viewport: { width: 1180, height: 850 }, ...options,
  });
  page.setDefaultTimeout(6000);
  const failures = watchOffline(page);
  t.after(() => assert.deepEqual(failures, []));
  await page.goto(url + "#map");
  return page;
}

test("the full reader map uses the page width only while Location details is closed", async (t) => {
  const page = await openMap(t, { viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" }, readerURL);
  const map = page.getByRole("region", { name: "Map viewport" });
  const pane = page.getByRole("complementary", { name: "Location details" });
  const measure = () => map.evaluate((element) => {
    const { left, right, width, height } = element.getBoundingClientRect();
    const image = element.querySelector("img");
    const { clientWidth, scrollWidth } = document.documentElement;
    return { left, edge: clientWidth - right, width, height, clientWidth, scrollWidth,
      imageRatio: image.naturalWidth / image.naturalHeight,
      headerWidth: document.querySelector(".header-inner").getBoundingClientRect().width };
  });
  await map.locator("img").evaluate((image) => image.decode());
  const wide = await measure();
  assert.ok(wide.left <= 42 && wide.edge <= 42, "The visible terrain has a small gutter on a wide screen");
  assert.ok(wide.width > 1800);
  assert.equal(wide.scrollWidth, wide.clientWidth);
  assert.ok(Math.abs(wide.width / wide.height - wide.imageRatio) < .01);

  await map.getByRole("link", { name: "Show Sample Site A on the map", exact: true }).click();
  await pane.waitFor();
  const open = await measure();
  assert.ok(open.width <= 896, "Location details keeps the existing side-by-side frame width");
  assert.equal(open.headerWidth, wide.headerWidth);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const card = page.locator("[data-map-lore-card]");
  await card.getByRole("heading", { name: "Sample Site A", exact: true }).waitFor();
  assert.equal(await card.getAttribute("data-state"), "latched");
  await map.locator(".map-area-label").getByText("Lantern Sea", { exact: true }).hover();
  await card.getByRole("heading", { name: "Lantern Sea", exact: true }).waitFor();
  await pane.getByRole("link", { name: "Close location details" }).click();
  await pane.waitFor({ state: "hidden" });
  assert.equal((await measure()).width, wide.width);

  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await measure();
  assert.ok(narrow.left <= 22 && narrow.edge <= 22);
  assert.equal(narrow.scrollWidth, narrow.clientWidth);
  assert.ok(Math.abs(narrow.width / narrow.height - narrow.imageRatio) < .01);
  await page.getByRole("button", { name: "Zoom in" }).press("Enter");
  await page.getByText("105%", { exact: true }).waitFor();
  assert.equal((await measure()).scrollWidth, narrow.clientWidth);
  assert.ok(await map.locator(".map-named-pin:visible").count());
});

test("reader map names are canonical settlement links and follow tiers and area layers", async (t) => {
  const page = await openMap(t, { viewport: { width: 900, height: 900 } }, readerURL);
  const map = page.getByRole("region", { name: "Map viewport" });
  const labels = map.locator(".map-label-layer");
  assert.equal(await labels.getAttribute("aria-hidden"), "true");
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
  await page.getByRole("checkbox", { name: "Water", exact: true }).uncheck();
  await seaLabel.waitFor({ state: "hidden" });
  await page.getByRole("checkbox", { name: "Regional", exact: true }).uncheck();
  await regionLabel.waitFor({ state: "hidden" });

  const search = page.getByRole("searchbox", { name: "Search map pins" });
  await search.fill("Survey Outpost 001");
  await page.getByRole("list", { name: "Matching pins" }).getByRole("link", { name: "Survey Outpost 001", exact: true }).press("Enter");
  await page.getByText("300%", { exact: true }).waitFor();
  await outpostLabel.and(map.locator("[data-map-label-highlight]")).waitFor();
  await siteLabel.waitFor({ state: "hidden" });
});

test("narrow maps keep clusters and visible labels distinct without horizontal overflow", async (t) => {
  const page = await openMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, readerURL);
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

test("the compact mobile legend explains settlement sizes, zoom thresholds, and area overlays", async (t) => {
  const page = await openMap(t, { viewport: { width: 360, height: 740 } }, readerURL);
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

  for (const [layer, label] of [["regional", "Regional"], ["political", "Political"],
    ["water", "Water"], ["feature", "Features"]]) {
    await legend.getByText(label, { exact: true }).waitFor();
    const swatch = legend.locator(`[data-legend-layer="${layer}"] rect`);
    const shape = page.locator(`[data-map-area][data-area-layer="${layer}"] polygon`).first();
    const style = (locator) => locator.evaluate((element) => {
      const { stroke, strokeDasharray } = getComputedStyle(element);
      return { stroke, strokeDasharray };
    });
    const appearance = await style(swatch);
    assert.deepEqual(appearance, await style(shape));
    assert.equal(appearance.strokeDasharray !== "none", layer === "political");
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await page.goto(demoURL + "#map");
  await legend.locator("summary").press("Enter");
  await legend.getByRole("heading", { name: "Map names", exact: true }).waitFor();
  await legend.getByText("Standard name at all zoom levels", { exact: true }).waitFor();
  assert.equal(await legend.getByRole("heading", { name: "Area overlays", exact: true }).count(), 0);
  await page.goto(authorURL + "#map");
  assert.ok(await page.locator("[data-map-pin] .map-pin-number").count());
  await page.getByRole("button", { name: "Zoom in" }).press("Enter");
  await page.getByText("150%", { exact: true }).waitFor();
});

test("settlement pins appear at their zoom tier and exact links reveal smaller settlements", async (t) => {
  const page = await openMap(t, {}, readerURL);
  const outpost = page.locator('[data-map-pin="scale-site-001"]');
  const zoom = page.getByRole("button", { name: "Zoom in" });
  const reset = page.getByRole("button", { name: "Reset map" });
  const visibleKind = (kind) => page.locator(`[data-map-pin][data-pin-kind="${kind}"]:visible`).count();
  assert.ok(await visibleKind("capital"));
  assert.ok(await visibleKind("city"));
  assert.equal(await visibleKind("town"), 0);
  assert.equal(await visibleKind("village"), 0);
  assert.equal(await visibleKind("outpost"), 0);
  for (let step = 0; step < 9; step += 1) await zoom.press("Enter");
  await page.getByText("145%", { exact: true }).waitFor();
  assert.equal(await visibleKind("town"), 0);
  await zoom.press("Enter");
  await page.getByText("150%", { exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('[data-pin-kind="town"]:not([data-map-tier-hidden])'));
  assert.equal(await visibleKind("village"), 0);
  for (let step = 0; step < 9; step += 1) await zoom.press("Enter");
  await page.getByText("195%", { exact: true }).waitFor();
  assert.equal(await visibleKind("village"), 0);
  await zoom.press("Enter");
  await page.getByText("200%", { exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('[data-pin-kind="village"]:not([data-map-tier-hidden])'));
  assert.equal(await visibleKind("outpost"), 0);
  await reset.press("Enter");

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
  await zoom.evaluate((button) => { for (let step = 0; step < 21; step += 1) button.click(); });
  await page.getByText("400%", { exact: true }).waitFor();
  assert.equal(await zoom.getAttribute("aria-disabled"), "true");
  await page.getByRole("button", { name: "Zoom out" }).press("Enter");
  await page.getByText("395%", { exact: true }).waitFor();
});

test("map areas have independent layers, keyboard previews, and exact article return links", async (t) => {
  const page = await openMap(t, {}, readerURL);
  const regional = page.getByRole("checkbox", { name: "Regional", exact: true });
  const political = page.getByRole("checkbox", { name: "Political", exact: true });
  const region = page.locator('[data-area-layer="regional"]');
  const boundary = page.locator('[data-area-layer="political"]');
  await region.waitFor();
  await boundary.waitFor({ state: "hidden" });
  await political.check();
  await boundary.waitFor();
  await regional.uncheck();
  await region.waitFor({ state: "hidden" });
  await boundary.waitFor();

  const sea = page.locator('[data-area-layer="water"][href*="demo-chart-lantern-sea"]');
  const route = await sea.getAttribute("href");
  const seaName = page.locator(`[data-map-area-label="${await sea.getAttribute("data-map-area")}"]`);
  assert.equal(await seaName.evaluate((element) => element.tabIndex), -1);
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
  const water = page.getByRole("checkbox", { name: "Water", exact: true });
  await water.uncheck();
  await sea.waitFor({ state: "hidden" });
  await page.getByText("This location is hidden by the current map filters.").waitFor();
});

test("a mobile tap opens water lore and political areas open on click", async (t) => {
  const page = await openMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, readerURL);
  const sea = page.locator('[data-area-layer="water"][href*="demo-chart-lantern-sea"] polygon');
  const seaName = page.locator(".map-area-label").getByText("Lantern Sea", { exact: true });
  await page.getByRole("button", { name: "Zoom in" }).tap();
  await page.getByText("105%", { exact: true }).waitFor();
  await seaName.tap();
  await page.locator("[data-map-detail-title]").getByText("Lantern Sea").waitFor();
  const fromName = await page.locator("[data-map-detail-title]").getAttribute("href");
  await page.getByRole("link", { name: "Close location details" }).click();
  await sea.tap();
  assert.equal(await page.locator("[data-map-detail-title]").getAttribute("href"), fromName);
  await page.getByRole("link", { name: "Close location details" }).click();
  for (const layer of await page.getByRole("group", { name: "Map layers", exact: true }).getByRole("checkbox").all()) {
    await layer.uncheck();
  }
  await page.getByRole("checkbox", { name: "Political", exact: true }).check();
  const boundary = page.locator('[data-area-layer="political"] polygon');
  await boundary.scrollIntoViewIfNeeded();
  const point = await boundary.evaluate((shape) => {
    const { left, top, width, height } = shape.getBoundingClientRect();
    for (const row of [.3, .5, .7]) {
      for (const column of [.3, .5, .7]) {
        const x = left + width * column;
        const y = top + height * row;
        if (document.elementFromPoint(x, y) === shape) return { x, y };
      }
    }
    return null;
  });
  assert.ok(point, "The polygon has a pointer target outside its name");
  await page.mouse.click(point.x, point.y);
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

  const zoom = page.getByRole("button", { name: "Zoom in" });
  await zoom.press("Enter");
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

test("mouse wheel zooms around the pointer and leaves page scrolling outside the map", async (t) => {
  const page = await openMap(t, { viewport: { width: 1180, height: 1200 } });
  const map = page.getByRole("region", { name: "Map viewport" });
  await map.locator("img").evaluate((image) => image.decode());
  await map.scrollIntoViewIfNeeded();
  const bounds = await map.boundingBox();
  const pointer = { x: bounds.x + bounds.width * .45, y: bounds.y + bounds.height * .25 };
  const imagePoint = () => map.evaluate((viewport, { x, y }) => {
    const bounds = viewport.querySelector(".map-stage").getBoundingClientRect();
    return { x: (x - bounds.left) / bounds.width, y: (y - bounds.top) / bounds.height };
  }, pointer);
  const before = await imagePoint();

  await page.evaluate(() => {
    window.mapWheelTargets = [];
    window.addEventListener("wheel", (event) => {
      if (event.isTrusted) {
        const hit = document.elementFromPoint(event.clientX, event.clientY);
        window.mapWheelTargets.push(Boolean(hit?.closest(".map-viewport")));
      }
    });
  });
  await page.mouse.move(pointer.x, pointer.y);
  await page.waitForFunction(({ x, y }) => document.elementFromPoint(x, y)?.matches(".map-image:hover"), pointer);
  await page.mouse.wheel(0, -120);
  await page.getByText("105%", { exact: true }).waitFor();
  const after = await imagePoint();
  assert.ok(Math.abs(after.x - before.x) < .005);
  assert.ok(Math.abs(after.y - before.y) < .005);

  await page.mouse.wheel(0, 120);
  await page.getByText("100%", { exact: true }).waitFor();
  assert.equal(await map.evaluate((viewport) => viewport.scrollLeft), 0);
  assert.deepEqual(await page.evaluate(() => window.mapWheelTargets), [true, true]);

  // Use a fresh page so the browser cannot reuse the prior wheel gesture's target.
  await page.close();
  const outsidePage = await openMap(t);
  const heading = outsidePage.getByRole("heading", { name: "Map", exact: true });
  const headingBounds = await heading.boundingBox();
  await outsidePage.mouse.move(headingBounds.x + 10, headingBounds.y + headingBounds.height / 2);
  await outsidePage.mouse.wheel(0, 200);
  await outsidePage.waitForFunction(() => window.scrollY > 0);
  assert.equal(await outsidePage.locator(".map-viewport").getAttribute("data-map-zoomed"), null);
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
  await matches.getByText("Outside the selected category", { exact: true }).waitFor();
  const regions = layers.getByRole("checkbox", { name: "Regions", exact: true });
  await regions.uncheck();
  await regionPin.waitFor({ state: "hidden" });
  await matches.getByText("Outside the selected category. Regions layer is off", { exact: true }).waitFor();
  await region.press("Enter");
  const title = page.getByRole("complementary", { name: "Location details" })
    .getByRole("link", { name: "Sample Survey Region", exact: true });
  await title.waitFor();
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
  const page = await openMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, readerURL);
  const outpost = page.locator('[data-map-pin="scale-site-001"]');
  const title = (await outpost.getAttribute("aria-label")).replace(/^Show | on the map$/g, "");
  const water = page.getByRole("checkbox", { name: "Water", exact: true });
  await water.uncheck();
  const search = page.getByRole("searchbox", { name: "Search map pins" });
  await search.fill(title);
  await page.getByRole("list", { name: "Matching pins" }).getByRole("link", { name: title, exact: true }).tap();
  await page.getByRole("complementary", { name: "Location details" }).getByRole("link", { name: title, exact: true }).waitFor();
  await page.getByText("300%", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Reset pin filters", exact: true }).tap();
  assert.equal(await search.inputValue(), "");
  assert.equal(await water.isChecked(), false);
  assert.equal(await page.locator("[data-map-zoom-status]").textContent(), "300%");
});

test("a zoomed area name tap keeps its preview open until a separate tap dismisses it", async (t) => {
  const page = await openMap(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    reducedMotion: "reduce" }, readerURL);
  const outpost = page.locator('[data-map-pin="scale-site-001"]');
  const close = page.getByRole("link", { name: "Close location details" });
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
  const card = page.locator('[data-map-lore-card][data-state="latched"]');
  await card.getByRole("heading", { name: "Sample Survey Region", exact: true }).waitFor({ state: "attached" });
  await page.locator(".map-reader > .map-frame").tap({ position: { x: 5, y: 5 } });
  await card.waitFor({ state: "detached" });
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
    await page.getByText("105%", { exact: true }).waitFor();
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
  for (let step = 0; step < 10; step += 1) await zoom.press("Enter");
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

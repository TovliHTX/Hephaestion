import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";
import { populatedReaderURL } from "./populated-reader.mjs";

async function openReader(t, options, url = readerURL) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, ...options });
  page.setDefaultTimeout(6000);
  const failures = watchOffline(page);
  await page.goto(url);
  return { page, failures };
}

async function tabTo(page, locator) {
  await locator.waitFor();
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await locator.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  assert.fail(`Keyboard focus did not reach ${locator}`);
}

async function assertVisibleFocus(locator) {
  assert.equal(await locator.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
    return document.activeElement === element && element.matches(":focus-visible") &&
      top >= headerBottom - 1 && bottom <= innerHeight + 1;
  }), true, `Expected visible focus on ${locator}`);
}

async function assertFits(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
}

async function enableDark(page) {
  const theme = page.getByRole("switch", { name: "Dark theme" });
  await tabTo(page, theme);
  if (await theme.getAttribute("aria-checked") === "false") await page.keyboard.press("Space");
  assert.equal(await theme.getAttribute("aria-checked"), "true");
}

test("desktop reader keeps keyboard focus across the homepage, Codex, article, and alias search", async (t) => {
  const { page, failures } = await openReader(t, { viewport: { width: 1200, height: 800 } });
  const home = page.locator("#workspace-name");
  const codex = page.getByRole("link", { name: "World Codex", exact: true });
  const theme = page.getByRole("switch", { name: "Dark theme" });
  assert.equal(await theme.getAttribute("aria-checked"), "false");
  await codex.hover();
  assert.equal(await codex.evaluate((element) => getComputedStyle(element).animationName), "search-sweep");
  await tabTo(page, codex);
  await assertVisibleFocus(codex);
  await page.keyboard.press("Enter");
  await page.waitForURL((url) => url.hash === "#directory");

  const codexFilter = page.getByRole("textbox", { name: "Filter this directory", exact: true });
  const harbor = page.getByRole("link", { name: "Beacon Harbor", exact: true });
  await tabTo(page, codexFilter);
  await codexFilter.fill("Beacon Harbor");
  await tabTo(page, harbor);
  await page.keyboard.press("Enter");
  const breadcrumb = page.getByRole("navigation", { name: "Article breadcrumb" });
  await breadcrumb.getByRole("link", { name: "Location", exact: true }).waitFor();
  const outline = page.getByRole("navigation", { name: "Article contents" });
  const restoration = outline.getByRole("link", { name: "Restoration", exact: true });
  await tabTo(page, restoration);
  await page.keyboard.press("Enter");
  await assertVisibleFocus(page.getByRole("heading", { name: "Restoration", exact: true }));

  const search = page.getByRole("searchbox", { name: "Search articles", exact: true });
  await search.focus();
  await search.fill("Glasswater Harbor");
  await search.press("Enter");
  const rows = page.locator(".reader-search-results");
  await rows.getByText("Alternate name: Glasswater Harbor", { exact: true }).waitFor();
  const type = page.getByRole("combobox", { name: "Article type", exact: true });
  await tabTo(page, type);
  await type.selectOption("demo-place");
  await page.waitForURL((url) => url.hash.startsWith("#directory/demo-place?q="));
  await assertVisibleFocus(type);
  const result = rows.getByRole("link", { name: "Beacon Harbor", exact: true });
  await tabTo(page, result);
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Beacon Harbor", exact: true }).waitFor();
  await page.goBack();
  await result.waitFor();
  await assertVisibleFocus(result);
  assert.equal(await type.inputValue(), "demo-place");

  await home.press("Enter");
  const map = page.getByRole("link", { name: "Map", exact: true });
  await map.press("Enter");
  await page.waitForFunction(() => {
    const mapSurface = document.querySelector(".map-reader > .map-frame");
    return mapSurface && getComputedStyle(mapSurface).animationName !== "none";
  });
  await assertFits(page);
  assert.deepEqual(failures, []);
});

test("narrow dark reader keeps map and timeline controls usable with reduced motion", async (t) => {
  const { page, failures } = await openReader(t, {
    viewport: { width: 320, height: 620 }, reducedMotion: "reduce",
  }, await populatedReaderURL(t));
  await enableDark(page);
  const map = page.getByRole("link", { name: "Map", exact: true });
  await map.press("Enter");
  const frame = page.locator(".map-reader > .map-frame");

  const filters = page.locator(".map-filter-drawer > summary");
  await tabTo(page, filters);
  await page.keyboard.press("Enter");
  const legend = page.locator(".map-legend > summary");
  await tabTo(page, legend);
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Settlement names", exact: true }).waitFor();
  await frame.scrollIntoViewIfNeeded();
  assert.equal(await frame.evaluate((element) => getComputedStyle(element).animationName), "none");
  const outpost = page.locator('[data-map-pin="scale-site-001"]');
  const title = (await outpost.getAttribute("aria-label")).replace(/^Show | on the map$/g, "");
  const mapSearch = page.getByRole("searchbox", { name: "Search map pins", exact: true });
  await mapSearch.focus();
  await mapSearch.fill(title);
  const matches = page.getByRole("list", { name: "Matching pins" });
  await matches.getByText(/300%/).waitFor();
  const match = matches.getByRole("link", { name: title, exact: true });
  await tabTo(page, match);
  await page.keyboard.press("Enter");
  const details = page.getByRole("complementary", { name: "Location details" });
  const selected = details.getByRole("link", { name: title, exact: true });
  await selected.waitFor();
  await assertVisibleFocus(selected);
  assert.equal(await page.getByRole("status", { name: "Map zoom level" }).textContent(), "300%");
  await assertFits(page);
  await page.goBack();
  await match.waitFor();
  await assertVisibleFocus(match);
  assert.equal(await mapSearch.inputValue(), title);

  await page.locator("#workspace-name").press("Enter");
  await page.waitForURL((url) => !url.hash || url.hash === "#");
  await page.goto(readerURL);
  const theme = page.getByRole("switch", { name: "Dark theme" });
  await enableDark(page);
  await page.getByRole("link", { name: "Full timeline", exact: true }).press("Enter");
  const timeline = page.getByRole("form", { name: "Timeline filters" });
  const minimum = timeline.getByLabel("Minimum years ago", { exact: true });
  const maximum = timeline.getByLabel("Maximum years ago", { exact: true });
  await tabTo(page, minimum);
  await minimum.fill("55");
  await maximum.fill("130");
  await timeline.getByRole("button", { name: "Apply filters", exact: true }).press("Enter");
  const dated = page.getByRole("region", { name: "Dated entries", exact: true });
  const events = dated.getByRole("link");
  const oldestFirst = await events.allTextContents();
  assert.ok(oldestFirst.length > 1);
  const order = dated.getByRole("combobox", { name: "Order dated entries", exact: true });
  await tabTo(page, order);
  await order.selectOption("newest");
  assert.equal(await events.first().textContent(), oldestFirst.at(-1));
  assert.equal(await events.last().textContent(), oldestFirst[0]);
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });
  await unplaced.getByRole("link", { name: "Sample Undated Tradition", exact: true }).waitFor();

  const event = dated.getByRole("link", { name: "Night Survey", exact: true });
  await tabTo(page, event);
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Night Survey", exact: true }).waitFor();
  await page.goBack();
  await event.waitFor();
  await assertVisibleFocus(event);
  assert.equal(await minimum.inputValue(), "55");
  await page.reload();
  await event.waitFor();
  assert.equal(await maximum.inputValue(), "130");
  assert.equal(await events.first().textContent(), oldestFirst.at(-1));
  assert.equal(await theme.getAttribute("aria-checked"), "true");
  await assertFits(page);
  assert.deepEqual(failures, []);
});

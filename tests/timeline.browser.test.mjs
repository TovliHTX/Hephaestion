import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

test("timeline category filters preserve source dates, unplaced entries, and article navigation", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  await page.goto(`${readerURL}#timeline`);

  const dated = page.getByRole("region", { name: "Dated entries", exact: true });
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });
  const apply = page.getByRole("button", { name: "Apply filters", exact: true });
  const category = page.getByLabel("Category", { exact: true });
  const tradition = unplaced.getByRole("link", { name: "Sample Undated Tradition", exact: true });

  assert.deepEqual(await dated.locator("[data-earliest]").evaluateAll(
    (entries) => entries.map((entry) => Number(entry.dataset.earliest)),
  ), [900, 730, 480, 320, 240, 198, 160, 126, 120, 113, 92, 75, 73, 72, 71, 65, 37, 22, 4]);
  assert.equal(await unplaced.getByRole("link").count(), 2);
  await category.selectOption("history");
  await apply.press("Enter");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), [
    "First Open-Water Record", "Coastline Markers Erected", "First Shared Charts",
    "Harbor Watch Established", "Sample Early Survey", "Beacon Renewal Period",
  ]);
  await dated.getByText("240 years ago", { exact: true }).waitFor();
  await tradition.waitFor();

  await category.selectOption("event");
  await apply.press("Enter");
  assert.equal(await dated.getByRole("link").count(), 13);
  const example = dated.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Sample Event", exact: true }) });
  await example.getByText("c. 120–100 years ago", { exact: false }).waitFor();
  await example.getByText("Approximate", { exact: true }).waitFor();
  await dated.getByText("c. 65–60 years ago", { exact: false }).waitFor();
  await tradition.waitFor();
  await unplaced.getByText("Date unknown", { exact: true }).waitFor();
  await unplaced.getByText("Date unconfirmed", { exact: true }).waitFor();
  assert.equal(await unplaced.getByText("Approximate", { exact: true }).count(), 0);

  const event = dated.getByRole("link", { name: "Sample Event", exact: true });
  assert.equal(await event.getAttribute("href"), "#article/sample-event");
  await event.press("Enter");
  await page.getByRole("heading", { name: "Sample Event", exact: true }).waitFor();
  assert.equal(new URL(page.url()).hash, "#article/sample-event");
  await page.goBack();
  await event.waitFor();
  assert.equal(await category.inputValue(), "event");
  assert.equal(await dated.getByRole("link").count(), 13);
  await tradition.waitFor();
  assert.deepEqual(failures, []);
});

test("homepage and article timeline pins navigate offline and Back restores the originating link", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 375, height: 725 } });
  const failures = watchOffline(page);
  await page.goto(readerURL);

  const character = page.getByRole("button", { name: "Character", exact: true });
  await character.click();
  const home = page.getByRole("region", { name: "The Book of Time", exact: true });
  const dates = home.getByRole("list", { name: "Dated milestones, oldest to newest" });
  const pins = dates.getByRole("link");
  assert.deepEqual(await pins.evaluateAll((links) => links.map((link) => link.hash)), [
    "#article/demo-time-open-water-record", "#article/demo-time-shared-charts",
    "#article/sample-event", "#article/demo-night-survey", "#article/demo-time-watch-index",
  ]);
  const night = dates.getByRole("link", { name: /Night Survey/ });
  const featuredNight = page.getByRole("region", { name: "Featured Articles", exact: true })
    .getByRole("link", { name: "Night Survey", exact: true });
  assert.equal(await featuredNight.getAttribute("href"), await night.getAttribute("href"));
  await night.focus();
  const homeScroll = await page.evaluate(() => window.scrollY);
  assert.ok(homeScroll > 0);
  await night.press("Enter");
  await page.getByRole("heading", { name: "Night Survey", exact: true }).waitFor();

  const miniature = page.getByRole("region", { name: "In world history", exact: true });
  const current = miniature.locator('[aria-current="page"]');
  await current.getByText("Night Survey", { exact: true }).waitFor();
  await current.getByText("c. 65–60 years ago", { exact: true }).waitFor();
  assert.deepEqual(await miniature.locator(".timeline-marker-title").allTextContents(), [
    "Third Approach Trial", "Night Survey", "Replacement Lens Fitted",
  ]);
  const neighbor = miniature.getByRole("link", { name: /Third Approach Trial/ });
  await neighbor.press("Enter");
  await page.getByRole("heading", { name: "Third Approach Trial", exact: true }).waitFor();
  await page.goBack();
  await current.getByText("Night Survey", { exact: true }).waitFor();
  assert.equal(await neighbor.evaluate((link) => link === document.activeElement), true);

  await page.goBack();
  await night.waitFor();
  assert.equal(await character.getAttribute("aria-expanded"), "true");
  assert.equal(await night.evaluate((link) => link === document.activeElement), true);
  await page.waitForFunction((previous) => Math.abs(window.scrollY - previous) <= 2, homeScroll);

  assert.equal(await home.getByRole("heading", { name: "Undated and unplaced", exact: true }).count(), 0);
  assert.equal(await home.getByRole("link", { name: "Sample Undated Tradition", exact: true }).count(), 0);
  await home.getByRole("link", { name: "Full timeline", exact: true }).click();
  await page.getByRole("heading", { name: "The Book of Time", level: 1, exact: true }).waitFor();
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });
  await unplaced.getByRole("link", { name: "Sample Undated Tradition", exact: true }).click();
  await page.getByRole("heading", { name: "Sample Undated Tradition", exact: true }).waitFor();
  await miniature.getByText("This event is unplaced", { exact: true }).waitFor();
  await miniature.getByText("Date unknown", { exact: true }).waitFor();
  assert.equal(await miniature.locator(".timeline-marker[aria-current]").count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(failures, []);
});

test("homepage timeline spreads highlights across dated entries when featured slots overflow or are empty", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  await page.goto(readerURL);

  async function choose(featuredIds) {
    return page.evaluate((ids) => {
      const workspace = WikiModel.validateWorkspace(WikiOffline.readEmbedded());
      for (const article of workspace.articles) article.featured = ids.includes(article.id);
      const html = WikiTimeline.renderWidget(workspace, { html: String });
      const widget = new DOMParser().parseFromString(html, "text/html");
      return Array.from(widget.querySelectorAll(".timeline-marker"), (link) => link.getAttribute("href"));
    }, featuredIds);
  }

  assert.deepEqual(await choose([
    "demo-time-coast-markers", "demo-time-shared-charts", "demo-time-harbor-watch",
    "sample-survey-entry", "sample-event", "demo-time-trial-beacon", "demo-night-survey",
    "demo-time-replacement-lens",
  ]), [
    "#article/demo-time-coast-markers", "#article/demo-time-shared-charts", "#article/demo-time-harbor-watch",
    "#article/sample-event", "#article/demo-time-replacement-lens",
  ]);
  assert.deepEqual(await choose([]), [
    "#article/demo-time-open-water-record", "#article/demo-time-coast-markers", "#article/demo-time-shared-charts",
    "#article/sample-survey-entry", "#article/demo-time-watch-index",
  ]);
  assert.deepEqual(failures, []);
});

test("timeline uses inclusive range overlap and supports blank bounds, zero results, and reset", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 360, height: 780 } });
  const failures = watchOffline(page);
  await page.goto(`${readerURL}#timeline`);

  const min = page.getByLabel("Minimum years ago");
  const max = page.getByLabel("Maximum years ago");
  const dated = page.getByRole("region", { name: "Dated entries", exact: true });
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });

  await min.fill("120");
  await max.fill("120");
  await max.press("Enter");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Event"]);

  await min.fill("");
  await max.fill("100");
  await max.press("Enter");
  const recent = [
    "Sample Event", "Trial Beacon Lit", "First Approach Trial", "Second Approach Trial",
    "Beacon Renewal Period", "Third Approach Trial",
    "Night Survey", "Replacement Lens Fitted", "Low Approach Marker Renewed", "Harbor Watch Index Compiled",
  ];
  assert.deepEqual(await dated.getByRole("link").allTextContents(), recent);

  await min.fill("121");
  await min.press("Enter");
  await page.getByRole("alert").getByText("Maximum years ago must be at least the minimum.").waitFor();
  assert.equal(await max.getAttribute("aria-invalid"), "true");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), recent);

  await max.fill("");
  await min.press("Enter");
  assert.equal(await dated.getByRole("link").count(), 8);
  await dated.getByRole("link", { name: "First Open-Water Record", exact: true }).waitFor();
  await dated.getByRole("link", { name: "Second Quay Mark Set", exact: true }).waitFor();
  assert.equal(await max.getAttribute("aria-invalid"), null);

  await min.fill("901");
  await min.press("Enter");
  await dated.getByRole("status").getByText(
    "No dated entries match these filters. Widen the year range, choose another category, or reset filters.",
    { exact: true },
  ).waitFor();
  assert.equal(await dated.getByRole("link").count(), 0);
  await unplaced.getByRole("link", { name: "Sample Undated Tradition", exact: true }).waitFor();

  await page.getByRole("button", { name: "Reset filters", exact: true }).press("Enter");
  assert.equal(await min.inputValue(), "");
  assert.equal(await max.inputValue(), "");
  assert.equal(await dated.getByRole("link").count(), 19);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(failures, []);
});

test("timeline year bounds explain invalid input and keep the last applied results", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  await page.goto(`${readerURL}#timeline`);

  const min = page.getByLabel("Minimum years ago");
  const max = page.getByLabel("Maximum years ago");
  const apply = page.getByRole("button", { name: "Apply filters", exact: true });
  const dated = page.getByRole("region", { name: "Dated entries", exact: true });
  const alert = page.getByRole("alert");
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });

  await min.fill("120");
  await max.fill("120");
  await apply.press("Enter");
  const wholeYears = "Enter a whole number of years of 0 or more, or leave this field blank.";

  async function expectError(field, text) {
    await apply.press("Enter");
    await alert.getByText(text, { exact: true }).waitFor();
    assert.equal(await field.getAttribute("aria-invalid"), "true");
    assert.equal(await field.getAttribute("aria-errormessage"), "timeline-filter-error");
    assert.ok(await field.evaluate((input) => input === document.activeElement));
    assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Event"]);
  }

  await min.fill("-1");
  await expectError(min, wholeYears);
  await min.fill("0");
  await alert.waitFor({ state: "hidden" });
  assert.equal(await min.getAttribute("aria-invalid"), null);

  await max.fill("0.5");
  await expectError(max, wholeYears);
  await max.fill("");
  await max.press("e");
  await expectError(max, wholeYears);
  await max.fill(String(Number.MAX_SAFE_INTEGER + 1));
  await expectError(max, "Enter a smaller number of years, or leave this field blank.");

  await max.fill("0");
  await apply.press("Enter");
  await alert.waitFor({ state: "hidden" });
  assert.equal(await min.inputValue(), "0");
  assert.equal(await max.inputValue(), "0");
  assert.equal(await dated.getByRole("link").count(), 0);
  assert.equal(await unplaced.getByRole("link").count(), 2);
  assert.deepEqual(failures, []);
});

test("timeline sort and applied filters persist through article Back and refresh", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 360, height: 780 } });
  const failures = watchOffline(page);
  await page.goto(`${readerURL}#timeline`);

  const order = page.getByLabel("Order dated entries");
  const max = page.getByLabel("Maximum years ago");
  const category = page.getByLabel("Category", { exact: true });
  const apply = page.getByRole("button", { name: "Apply filters", exact: true });
  const reset = page.getByRole("button", { name: "Reset filters", exact: true });
  const dated = page.getByRole("region", { name: "Dated entries", exact: true });
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });
  const watchIndex = dated.getByRole("link", { name: "Harbor Watch Index Compiled", exact: true });

  await max.fill("100");
  await apply.press("Enter");
  const oldest = await dated.getByRole("link").allTextContents();
  const unstamped = await unplaced.getByRole("link").allTextContents();
  assert.equal(oldest[0], "Sample Event");

  await category.selectOption("history");
  await order.selectOption("newest");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), [...oldest].reverse());
  assert.deepEqual(await unplaced.getByRole("link").allTextContents(), unstamped);
  assert.equal(new URL(page.url()).hash, "#timeline");

  await watchIndex.press("Enter");
  await page.getByRole("heading", { name: "Harbor Watch Index Compiled", exact: true }).waitFor();
  await page.goBack();
  await watchIndex.waitFor();
  assert.ok(await watchIndex.evaluate((link) => link === document.activeElement));
  assert.equal(await order.inputValue(), "newest");
  assert.equal(await max.inputValue(), "100");
  assert.equal(await category.inputValue(), "");

  await max.fill("20");
  await page.reload();
  await watchIndex.waitFor();
  assert.equal(await order.inputValue(), "newest");
  assert.equal(await max.inputValue(), "100");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), [...oldest].reverse());

  await reset.press("Enter");
  assert.equal(await max.inputValue(), "");
  assert.equal(await order.inputValue(), "newest");
  assert.equal(await dated.getByRole("link").count(), 19);
  assert.equal(await dated.getByRole("link").first().textContent(), "Harbor Watch Index Compiled");
  await order.selectOption("oldest");
  assert.equal(await dated.getByRole("link").first().textContent(), "First Open-Water Record");
  assert.deepEqual(await unplaced.getByRole("link").allTextContents(), unstamped);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(failures, []);
});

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

  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Early Survey", "Sample Event", "Night Survey"]);
  await category.selectOption("history");
  await apply.press("Enter");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Early Survey"]);
  await dated.getByText("240 years ago", { exact: true }).waitFor();
  await tradition.waitFor();

  await category.selectOption("event");
  await apply.press("Enter");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Event", "Night Survey"]);
  const example = dated.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Sample Event", exact: true }) });
  await example.getByText("c. 120–100 years ago", { exact: false }).waitFor();
  await example.getByText("Approximate", { exact: true }).waitFor();
  await dated.getByText("c. 65–60 years ago", { exact: false }).waitFor();
  await tradition.waitFor();
  await unplaced.getByText("Date unknown", { exact: false }).waitFor();

  const event = dated.getByRole("link", { name: "Sample Event", exact: true });
  assert.equal(await event.getAttribute("href"), "#article/sample-event");
  await event.press("Enter");
  await page.getByRole("heading", { name: "Sample Event", exact: true }).waitFor();
  assert.equal(new URL(page.url()).hash, "#article/sample-event");
  await page.goBack();
  await event.waitFor();
  assert.equal(await category.inputValue(), "event");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Event", "Night Survey"]);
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
  const home = page.getByRole("region", { name: "World history", exact: true });
  const dates = home.getByRole("list", { name: "Dated milestones, oldest to newest" });
  const pins = dates.getByRole("link");
  assert.deepEqual(await pins.evaluateAll((links) => links.map((link) => link.hash)), [
    "#article/sample-survey-entry", "#article/sample-event", "#article/demo-night-survey",
  ]);
  const night = dates.getByRole("link", { name: /Night Survey/ });
  await night.focus();
  const homeScroll = await page.evaluate(() => window.scrollY);
  assert.ok(homeScroll > 0);
  await night.press("Enter");
  await page.getByRole("heading", { name: "Night Survey", exact: true }).waitFor();

  const miniature = page.getByRole("region", { name: "In world history", exact: true });
  const current = miniature.locator('[aria-current="page"]');
  await current.getByText("Night Survey", { exact: true }).waitFor();
  await current.getByText("c. 65–60 years ago", { exact: true }).waitFor();
  const neighbor = miniature.getByRole("link", { name: /Sample Event/ });
  await neighbor.press("Enter");
  await page.getByRole("heading", { name: "Sample Event", exact: true }).waitFor();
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
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });
  await unplaced.getByRole("link", { name: "Sample Undated Tradition", exact: true }).click();
  await page.getByRole("heading", { name: "Sample Undated Tradition", exact: true }).waitFor();
  await miniature.getByText("This event is unplaced", { exact: true }).waitFor();
  await miniature.getByText("Date unknown", { exact: true }).waitFor();
  assert.equal(await miniature.locator(".timeline-marker[aria-current]").count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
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
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Event", "Night Survey"]);

  await min.fill("121");
  await min.press("Enter");
  await page.getByRole("alert").getByText("Maximum years ago must be at least the minimum.").waitFor();
  assert.equal(await max.getAttribute("aria-invalid"), "true");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Event", "Night Survey"]);

  await max.fill("");
  await min.press("Enter");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Early Survey"]);
  assert.equal(await max.getAttribute("aria-invalid"), null);

  await min.fill("241");
  await min.press("Enter");
  await dated.getByRole("status").getByText("No dated entries match these filters.").waitFor();
  assert.equal(await dated.getByRole("link").count(), 0);
  await unplaced.getByRole("link", { name: "Sample Undated Tradition", exact: true }).waitFor();

  await page.getByRole("button", { name: "Reset filters", exact: true }).press("Enter");
  assert.equal(await min.inputValue(), "");
  assert.equal(await max.inputValue(), "");
  assert.deepEqual(await dated.getByRole("link").allTextContents(), ["Sample Early Survey", "Sample Event", "Night Survey"]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(failures, []);
});

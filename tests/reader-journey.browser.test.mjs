import assert from "node:assert/strict";
import test from "node:test";
import { alerionPreview } from "../scripts/map-demo.mjs";
import { authorURL, demoURL, openBrowser, watchOffline } from "./browser-helpers.mjs";

test("the offline reader can browse, follow an inline link, explore the map, and open an event", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 1200, height: 760 } });
  page.setDefaultTimeout(6000);
  const failures = watchOffline(page);
  const heading = (name) => page.getByRole("heading", { name, exact: true }).waitFor();
  const link = (name) => page.getByRole("link", { name, exact: true });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const home = link("Hephaestion Map Demo");

  // Start in the Codex and return from an article to the expanded directory.
  await page.goto(demoURL);
  await button("Character").click();
  await page.getByRole("heading", { name: "Character", exact: true }).getByRole("link").click();
  await link("All categories").click();
  await page.getByText("Professions", { exact: true }).click();
  await link("Sample Surveyor").click();
  await heading("Sample Surveyor");
  await page.goBack();
  await link("Sample Surveyor").waitFor();
  assert.equal(await page.locator("details[data-codex-group='professions']").getAttribute("open"), "");

  // Take a homepage shortcut and follow an in-text wiki link from an outline section.
  await home.click();
  const glance = page.getByRole("region", { name: "At a glance" });
  await glance.getByRole("link", { name: "Sample Survey Region", exact: true }).waitFor();
  await glance.getByRole("link", { name: "Sample Faction", exact: true }).waitFor();
  await glance.getByRole("link", { name: "Iona Vale", exact: true }).click();
  await link("Background").click();
  assert.equal(await page.getByRole("heading", { name: "Background", exact: true })
    .evaluate((section) => section === document.activeElement), true);
  await page.locator(".article-prose .article-body").getByRole("link", { name: "Beacon Harbor", exact: true }).click();
  await heading("Beacon Harbor");

  // The mini map restores the location; searching by a region alias locates a different pin.
  await link("View Beacon Harbor on the map").click();
  const pane = page.getByRole("complementary", { name: "Location details" });
  await pane.getByRole("link", { name: "Beacon Harbor", exact: true }).waitFor();
  await page.getByRole("region", { name: "Map viewport" }).press("=");
  await pane.getByRole("link", { name: "Beacon Harbor", exact: true }).waitFor();
  await page.getByText("Map filters", { exact: true }).click();
  await page.getByLabel("Search map pins", { exact: true }).fill("Test Basin");
  const matching = page.getByRole("list", { name: "Matching pins" });
  await matching.getByRole("link", { name: "Sample Survey Region", exact: true }).click();
  await pane.getByRole("link", { name: "Sample Survey Region", exact: true }).click();
  await heading("Sample Survey Region");
  await link("View Sample Survey Region on the map").click();
  await pane.getByRole("link", { name: "Sample Survey Region", exact: true }).waitFor();

  // Date filters affect the dated rows and leave entries without dates available to read.
  await home.click();
  await page.getByRole("region", { name: "The Book of Time", exact: true })
    .getByRole("link", { name: "Full timeline", exact: true }).click();
  await heading("The Book of Time");
  await page.getByLabel("Category", { exact: true }).selectOption({ label: "Event" });
  await page.getByLabel("Minimum years ago", { exact: true }).fill("61");
  await page.getByLabel("Maximum years ago", { exact: true }).fill("63");
  await button("Apply filters").click();
  await link("Sample Early Survey").waitFor({ state: "hidden" });
  await link("Sample Undated Tradition").waitFor();
  await link("Sample Event").waitFor({ state: "hidden" });
  await link("Night Survey").click();
  await heading("Night Survey");

  assert.equal(await page.locator("[data-author-only], [data-action='edit-article']").count(), 0);
  assert.deepEqual(failures, []);
});

test("the homepage at-a-glance widget has distinct empty states for missing reader entries", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  const workspace = { ...alerionPreview, title: "Non-canon empty widget fixture", articles: [], map: null };
  await page.goto(authorURL + "#directory");
  await page.locator("#import-file").setInputFiles({
    name: "empty-widget-fixture.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(workspace)),
  });
  await page.getByRole("heading", { name: workspace.title, exact: true }).waitFor();
  const glance = page.getByRole("region", { name: "At a glance" });
  for (const group of ["regions", "factions", "people"]) {
    await glance.getByText(`No ${group} to browse yet.`, { exact: true }).waitFor();
  }
  assert.equal(await glance.getByRole("link").count(), 0);
  assert.deepEqual(failures, []);
});

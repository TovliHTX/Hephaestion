import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

async function openReader(t, hash = "") {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 375, height: 400 } });
  const failures = watchOffline(page);
  await page.goto(readerURL + hash);
  return { page, failures };
}

async function openEntryAtScroll(page, link, title) {
  await link.scrollIntoViewIfNeeded();
  const top = await page.evaluate(() => window.scrollY);
  assert.ok(top > 0, "The article link should require vertical scrolling");
  await link.click();
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
  return top;
}

async function checkScroll(page, top) {
  await page.waitForFunction((value) => Math.abs(window.scrollY - value) <= 1, top);
}

test("Back restores the open Codex groups and the directory position", async (t) => {
  const { page, failures } = await openReader(t, "#directory");
  const locations = page.locator('[data-codex-group="location"]');
  const factions = page.locator('[data-codex-group="faction"]');
  await locations.locator("summary").click();
  await factions.locator("summary").click();
  const faction = factions.getByRole("link", { name: "Sample Faction", exact: true });
  const top = await openEntryAtScroll(page, faction, "Sample Faction");

  await page.goBack();
  await faction.waitFor();
  assert.deepEqual(await page.locator("[data-codex-group][open]").evaluateAll(
    (groups) => groups.map((group) => group.dataset.codexGroup),
  ), ["location", "faction"]);
  await checkScroll(page, top);

  await page.goForward();
  await page.getByRole("heading", { name: "Sample Faction", exact: true }).waitFor();
  await page.goBack();
  await faction.waitFor();
  await checkScroll(page, top);
  assert.deepEqual(failures, []);
});

test("Back restores the homepage Codex category and scroll position", async (t) => {
  const { page, failures } = await openReader(t);
  const location = page.getByRole("button", { name: "Location", exact: true });
  await location.click();
  const site = page.locator("#codex-category-content").getByRole("link", { name: "Sample Site A", exact: true });
  const top = await openEntryAtScroll(page, site, "Sample Site A");

  await page.goBack();
  await site.waitFor();
  assert.equal(await location.getAttribute("aria-expanded"), "true");
  assert.equal(await page.locator('[data-codex-category][aria-expanded="true"]').count(), 1);
  await checkScroll(page, top);
  assert.deepEqual(failures, []);
});

test("Codex cards link through their whole body and the region outline has one Overview", async (t) => {
  const { page, failures } = await openReader(t);
  const character = page.getByRole("button", { name: "Character", exact: true });
  await character.click();
  const card = page.locator("#codex-category-content").getByRole("link", { name: "Iona Vale", exact: true });
  await card.locator("p").click();
  await page.getByRole("heading", { name: "Iona Vale", exact: true }).waitFor();
  await page.goBack();
  await card.waitFor();
  assert.equal(await character.getAttribute("aria-expanded"), "true");
  assert.equal(await card.evaluate((link) => link === document.activeElement), true);

  const glance = page.getByRole("region", { name: "At a glance" });
  await glance.getByRole("link", { name: "Sample Survey Region", exact: true }).click();
  const outline = page.getByRole("navigation", { name: "Article contents" });
  assert.equal(await outline.getByRole("link", { name: "Overview", exact: true }).count(), 1);
  await outline.getByRole("link", { name: "Top of article", exact: true }).waitFor();
  assert.deepEqual(failures, []);
});

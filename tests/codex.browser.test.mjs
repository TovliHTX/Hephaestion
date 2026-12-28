import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

test("homepage Codex expands beside its rail, moves the other widgets below, and links a timeline", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 1200, height: 900 } });
  const failures = watchOffline(page);
  await page.goto(readerURL);

  const widgets = page.locator("[data-home-widgets]");
  const codex = widgets.locator(".world-codex");
  const featured = widgets.getByRole("region", { name: "Featured Articles" });
  const map = widgets.getByRole("link", { name: "Map", exact: true });
  const categories = codex.locator("[data-codex-category]");
  await categories.first().waitFor();
  assert.equal(await codex.getByRole("link", { name: "Browse all articles", exact: true }).count(), 0);
  assert.deepEqual(await categories.allTextContents(), [
    "Character", "Location", "Event", "Faction", "Groups", "Races", "History", "Geography",
    "Fauna and Monsters", "Professions",
  ]);
  const closed = await codex.boundingBox();
  assert.equal((await featured.boundingBox()).y, closed.y);
  assert.equal((await map.boundingBox()).y, closed.y);
  assert.equal(await featured.getByRole("link").count(), 0);

  const character = codex.getByRole("button", { name: "Character", exact: true });
  await character.press("Enter");
  assert.equal(await character.getAttribute("aria-expanded"), "true");
  const content = page.locator("#codex-category-content");
  await content.getByRole("link", { name: "Sample Character" }).waitFor();
  assert.ok((await content.boundingBox()).x > (await character.boundingBox()).x);
  const opened = await codex.boundingBox();
  assert.ok((await featured.boundingBox()).y > opened.y + opened.height - 1);
  assert.equal((await featured.boundingBox()).y, (await map.boundingBox()).y);

  await codex.getByRole("button", { name: "Groups", exact: true }).click();
  await content.getByRole("link", { name: "Sample Survey Group", exact: true }).waitFor();
  assert.equal(await character.getAttribute("aria-expanded"), "false");
  await codex.getByRole("button", { name: "History", exact: true }).click();
  await content.getByRole("link", { name: "Sample Undated Tradition" }).waitFor();
  await content.getByRole("link", { name: "View timeline" }).click();
  await page.getByRole("heading", { name: "The Book of Time", exact: true }).waitFor();
  const dated = page.getByRole("region", { name: "Dated entries", exact: true });
  await dated.getByText("c. 120–100 years ago").waitFor();
  await dated.getByRole("link", { name: "Sample Event", exact: true }).waitFor();
  const unplaced = page.getByRole("region", { name: "Undated and unplaced entries", exact: true });
  await unplaced.getByText("Date unknown", { exact: false }).waitFor();
  await unplaced.getByRole("link", { name: "Sample Undated Tradition", exact: true }).waitFor();
  assert.deepEqual(failures, []);
});

test("Codex category content stacks below its categories on mobile and closes on reselect", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 360, height: 780 }, hasTouch: true });
  const failures = watchOffline(page);
  await page.goto(readerURL);
  const geography = page.getByRole("button", { name: "Geography", exact: true });
  await geography.tap();
  const content = page.locator("#codex-category-content");
  await content.getByRole("heading", { name: "Geography", exact: true }).waitFor();
  assert.ok((await content.boundingBox()).y > (await geography.boundingBox()).y);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await geography.tap();
  assert.equal(await geography.getAttribute("aria-expanded"), "false");
  await content.waitFor({ state: "hidden" });
  assert.deepEqual(failures, []);
});

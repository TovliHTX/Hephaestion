import assert from "node:assert/strict";
import test from "node:test";
import { templateShowcase } from "../scripts/template-showcase.mjs";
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
    "Character", "Location", "Faction", "Races", "History", "Geography",
    "Fauna and Monsters", "Professions", "Culture & Beliefs",
  ]);
  const closed = await codex.boundingBox();
  assert.equal((await featured.boundingBox()).y, closed.y);
  assert.equal((await map.boundingBox()).y, closed.y);

  const codexTitle = codex.getByRole("link", { name: "World Codex", exact: true });
  const titleAnimation = () => codexTitle.evaluate((link) => getComputedStyle(link).animationName);
  assert.equal(await codexTitle.evaluate((link) => getComputedStyle(link, "::after").content), "none");
  await codexTitle.hover();
  assert.equal(await titleAnimation(), "search-sweep");
  assert.equal(await codexTitle.evaluate((link) => getComputedStyle(link).animationDuration), "2.7s");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await titleAnimation(), "none");
  assert.equal(await codexTitle.evaluate((link) => getComputedStyle(link).textDecorationLine), "underline");
  await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
  assert.equal(await titleAnimation(), "none");
  assert.equal(await codexTitle.evaluate((link) => getComputedStyle(link).textDecorationLine), "underline");
  await page.emulateMedia({ forcedColors: "none" });
  await page.mouse.move(0, 0);
  await codexTitle.press("Enter");
  await page.waitForURL((url) => url.hash === "#directory");
  assert.deepEqual(await page.locator(".reader-directory-groups > details > summary").allTextContents(), [
    "Character", "Location", "Faction", "Races", "History", "Geography",
    "Fauna and Monsters", "Professions", "Culture & Beliefs",
  ]);
  await page.goBack();
  await codexTitle.waitFor();
  assert.equal(await codexTitle.evaluate((link) => document.activeElement === link), true);

  assert.deepEqual(await featured.getByRole("link").evaluateAll((links) => links.map((link) => link.hash)), [
    "#article/sample-event", "#article/demo-beacon-harbor", "#article/demo-night-survey",
  ]);
  await featured.getByRole("link", { name: "Beacon Harbor", exact: true }).click();
  await page.getByRole("heading", { name: "Beacon Harbor", exact: true }).waitFor();
  await page.goBack();

  const character = codex.getByRole("button", { name: "Character", exact: true });
  await character.press("Enter");
  assert.equal(await character.getAttribute("aria-expanded"), "true");
  const content = page.locator("#codex-category-content");
  await content.getByRole("link", { name: "Sample Character" }).waitFor();
  const popout = content.locator(".codex-category-popout");
  assert.equal(await popout.evaluate((panel) => getComputedStyle(panel).animationName), "codex-content-reveal");
  assert.ok((await content.boundingBox()).x > (await character.boundingBox()).x);
  const opened = await codex.boundingBox();
  assert.ok((await featured.boundingBox()).y > opened.y + opened.height - 1);
  assert.equal((await featured.boundingBox()).y, (await map.boundingBox()).y);

  await codex.getByRole("button", { name: "History", exact: true }).click();
  assert.equal(await character.getAttribute("aria-expanded"), "false");
  await content.getByRole("link", { name: "Sample Undated Tradition" }).waitFor();
  assert.equal(await popout.evaluate((panel) => getComputedStyle(panel).animationName), "codex-content-reveal");
  await content.getByRole("link", { name: "Browse Events", exact: true }).click();
  await page.getByRole("link", { name: "Sample Event", exact: true }).waitFor();
  await page.getByRole("link", { name: "Back to History", exact: true }).click();
  await page.getByRole("link", { name: "The Book of Time", exact: true }).waitFor();
  const search = page.getByRole("searchbox");
  await search.fill("Sample Event");
  await search.press("Enter");
  await page.locator(".reader-search-results").getByRole("link", { name: /Sample Event/ }).waitFor();
  await page.locator("#workspace-name").click();
  await codex.getByRole("button", { name: "History", exact: true }).click();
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
  const popout = content.locator(".codex-category-popout");
  assert.equal(await popout.evaluate((panel) => getComputedStyle(panel).getPropertyValue("--codex-reveal-offset").trim()), "0, -.5rem");
  assert.ok((await content.boundingBox()).y > (await geography.boundingBox()).y);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await geography.tap();
  assert.equal(await geography.getAttribute("aria-expanded"), "false");
  await content.waitFor({ state: "hidden" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await geography.tap();
  assert.equal(await popout.evaluate((panel) => getComputedStyle(panel).animationName), "none");
  assert.deepEqual(failures, []);
});

test("each lore template sample opens from the Codex with non-canon labeling", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  const categories = {
    polity: "Faction", organization: "Faction", "geographic-feature": "Geography",
    era: "History", "culture-beliefs": "Culture & Beliefs",
  };
  assert.deepEqual(templateShowcase.map(({ typeId }) => typeId).sort(), Object.keys(categories).sort());

  for (const article of templateShowcase) {
    await page.goto(readerURL);
    await page.getByRole("button", { name: categories[article.typeId], exact: true }).click();
    const content = page.locator("#codex-category-content");
    if (article.typeId === "organization") {
      await content.getByText("Groups affiliated with Ebbwater Compact", { exact: true }).click();
    }
    const articleLink = content.getByRole("link", { name: article.title, exact: true });
    if (article.typeId !== "organization") {
      assert.match(await articleLink.textContent(), /non-canon/i);
    }
    await articleLink.click();
    await page.getByRole("heading", { name: article.title, exact: true }).waitFor();
    await page.locator(".article-body").getByText(/non-canon/i).first().waitFor();
    assert.ok(await page.locator(".article-infobox dt").count() > 1);
  }
  assert.deepEqual(failures, []);
});

test("affiliated Groups restore their Faction dropdown and unattached Groups remain browsable", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  await page.goto(readerURL);
  await page.getByRole("button", { name: "Faction", exact: true }).press("Enter");

  const content = page.locator("#codex-category-content");
  const homeGroup = content.locator('[data-home-faction-group="demo-ebbwater-compact"]');
  await homeGroup.locator("summary").press("Enter");
  const office = homeGroup.getByRole("link", { name: "Inlet Charting Office", exact: true });
  await office.press("Enter");
  await page.getByRole("heading", { name: "Inlet Charting Office", exact: true }).waitFor();
  await page.goBack();
  await office.waitFor();
  assert.equal(await office.evaluate((link) => link === document.activeElement), true);

  await content.getByRole("link", { name: "Browse Faction", exact: true }).click();
  const faction = page.locator('[data-codex-group="faction"]');
  const affiliation = faction.locator('[data-codex-group="faction/demo-ebbwater-compact"]');
  await affiliation.locator("summary").click();
  const directoryOffice = affiliation.getByRole("link", { name: "Inlet Charting Office", exact: true });
  await directoryOffice.press("Enter");
  await page.getByRole("heading", { name: "Inlet Charting Office", exact: true }).waitFor();
  await page.goBack();
  await directoryOffice.waitFor();
  assert.equal(await directoryOffice.evaluate((link) => link === document.activeElement), true);

  const groups = faction.locator('[data-codex-group="groups"]');
  await groups.locator("summary").click();
  await groups.getByRole("link", { name: "Sample Survey Group", exact: true }).waitFor();
  assert.equal(await groups.getByRole("link", { name: "Inlet Charting Office", exact: true }).count(), 0);

  await page.goto(`${readerURL}#directory?codex=groups`);
  await page.getByRole("link", { name: "Back to Faction", exact: true }).waitFor();
  await page.getByRole("link", { name: "Sample Survey Group", exact: true }).waitFor();
  assert.deepEqual(failures, []);
});

import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

async function openReader(t, hash = "", viewport = { width: 375, height: 400 }) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport });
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
  await factions.locator(":scope > summary").click();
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

  await page.getByRole("button", { name: "Geography", exact: true }).click();
  await page.getByRole("heading", { name: "Geography", exact: true }).getByRole("link").click();
  await page.getByRole("link", { name: "Sample Survey Region", exact: true }).click();
  const outline = page.getByRole("navigation", { name: "Article contents" });
  assert.equal(await outline.getByRole("link", { name: "Overview", exact: true }).count(), 1);
  await outline.getByRole("link", { name: "Top of article", exact: true }).waitFor();
  assert.deepEqual(failures, []);
});

test("the local Codex filter finds affiliated entries and restores the filter and focus on Back", async (t) => {
  const { page, failures } = await openReader(t, "#directory?codex=faction");
  const directory = page.locator(".reader-directory");
  const filter = directory.getByRole("textbox", { name: "Filter this directory", exact: true });
  const status = directory.getByRole("status");
  const faction = directory.locator('[data-codex-group="faction"]');
  const subgroup = faction.locator('[data-codex-group="faction/demo-ebbwater-compact"]');
  const office = subgroup.getByRole("link", { name: "Inlet Charting Office", exact: true });
  assert.equal(await faction.getAttribute("open"), "");
  assert.equal(await subgroup.getAttribute("open"), null);

  await filter.fill("inlet charting");
  await status.getByText(/^1 of \d+ articles matches$/).waitFor();
  await office.waitFor();
  assert.equal(await faction.getByRole("link", { name: "Sample Faction", exact: true }).count(), 0);
  assert.equal(new URL(page.url()).hash, "#directory?codex=faction");
  await office.press("Enter");
  await page.getByRole("heading", { name: "Inlet Charting Office", exact: true }).waitFor();
  await page.goBack();
  await office.waitFor();
  assert.equal(await filter.inputValue(), "inlet charting");
  assert.equal(await office.evaluate((link) => link === document.activeElement), true);

  await filter.fill("nothing matches this title");
  await status.getByText(/^0 of \d+ articles match$/).waitFor();
  await faction.waitFor({ state: "hidden" });
  await directory.getByRole("button", { name: "Clear filter", exact: true }).click();
  assert.equal(await filter.inputValue(), "");
  assert.equal(await filter.evaluate((input) => input === document.activeElement), true);
  assert.equal(await faction.getAttribute("open"), "");
  assert.equal(await subgroup.getAttribute("open"), null);
  assert.deepEqual(failures, []);
});

test("reader breadcrumbs follow Codex ancestry and section links keep their route on a narrow screen", async (t) => {
  const { page, failures } = await openReader(t, "#article/demo-inlet-charting-office?pin=0");
  const trail = page.getByRole("navigation", { name: "Article breadcrumb", exact: true });
  assert.deepEqual(await trail.getByRole("link").allTextContents(), ["World Codex", "Faction", "Groups"]);
  assert.equal(await trail.getByRole("link", { name: "Groups", exact: true }).getAttribute("href"), "#directory?codex=groups");
  const toc = page.getByRole("navigation", { name: "Article contents", exact: true });
  const sectionLink = toc.getByRole("link", { name: "Structure and membership", exact: true });
  const section = page.getByRole("heading", { name: "Structure and membership", exact: true });
  await sectionLink.press("Enter");
  await page.waitForURL(/section=body-structure-and-membership&pin=0$/);
  assert.equal(await section.evaluate((heading) => heading === document.activeElement), true);
  assert.equal(await sectionLink.getAttribute("aria-current"), "location");

  const permalink = page.getByRole("link", { name: "Link to Offices and seats section", exact: true });
  const href = await permalink.getAttribute("href");
  assert.equal(href, "#article/demo-inlet-charting-office?section=body-offices-and-seats&pin=0");
  await page.goto(readerURL + href);
  const offices = page.getByRole("heading", { name: "Offices and seats", exact: true });
  await offices.waitFor();
  assert.equal(await offices.evaluate((heading) => heading === document.activeElement), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(failures, []);
});

for (const viewport of [{ width: 375, height: 400 }, { width: 1200, height: 800 }]) {
  test(`reader Overview keeps the breadcrumb and focused title visible at ${viewport.width}px`, async (t) => {
    const articleRoute = "#article/demo-night-survey";
    const { page, failures } = await openReader(t, `${articleRoute}?section=body-findings`, viewport);
    const contents = page.getByRole("navigation", { name: "Article contents" });
    const overview = contents.getByRole("link", { name: "Overview", exact: true });
    const heading = page.getByRole("heading", { name: "Night Survey", exact: true });
    const breadcrumb = page.getByRole("navigation", { name: "Article breadcrumb" });
    const home = page.getByRole("link", { name: "Continent of Alerion", exact: true });
    const assertOverviewPosition = async () => {
      assert.equal(await heading.evaluate((element) => {
        const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
        return element === document.activeElement && element.matches(":focus-visible") &&
          element.getBoundingClientRect().bottom <= innerHeight &&
          element.closest("header").querySelector(".article-breadcrumb").getBoundingClientRect().top >= headerBottom;
      }), true, "Overview should show both the breadcrumb and the focused title");
    };

    await overview.focus();
    const oldTop = await page.evaluate(() => scrollY);
    await page.keyboard.press("Enter");
    await page.waitForURL((url) => url.hash === `${articleRoute}?section=overview`);
    await assertOverviewPosition();
    assert.equal(await overview.getAttribute("aria-current"), "location");

    await page.goBack();
    await page.waitForURL((url) => url.hash === `${articleRoute}?section=body-findings`);
    await checkScroll(page, oldTop);
    await page.goto(`${readerURL}${articleRoute}?section=overview`);
    await page.reload();
    await breadcrumb.waitFor();
    await assertOverviewPosition();

    await home.focus();
    assert.equal(await home.getAttribute("href"), "#");
    assert.equal(await home.evaluate((link) => link.matches(":focus-visible")), true);
    await page.keyboard.press("Enter");
    await page.waitForURL((url) => !url.hash);
    await page.getByRole("link", { name: "World Codex", exact: true }).waitFor();
    assert.deepEqual(failures, []);
  });
}

test("the sticky reader home link pulses on hover and focus or uses a static focus cue", async (t) => {
  const { page, failures } = await openReader(t, "#directory", { width: 1200, height: 800 });
  const home = page.getByRole("link", { name: "Continent of Alerion", exact: true });
  const readStyle = () => home.evaluate((link) => {
    const style = getComputedStyle(link);
    return {
      animation: style.animationName,
      iterations: style.animationIterationCount,
      outline: style.outlineStyle,
      decoration: style.textDecorationLine,
      color: style.color,
      focusVisible: link.matches(":focus-visible"),
    };
  });

  assert.equal((await readStyle()).animation, "none");
  await home.hover();
  const hover = await readStyle();
  assert.equal(hover.animation, "title-glow");
  assert.equal(hover.iterations, "infinite");
  assert.equal(hover.decoration, "none");
  await page.mouse.move(0, 0);
  assert.equal((await readStyle()).animation, "none");

  const theme = page.getByRole("switch", { name: "Dark theme" });
  await theme.press("Space");
  await page.keyboard.press("Tab");
  const focus = await readStyle();
  assert.equal(focus.focusVisible, true);
  assert.equal(focus.animation, "title-glow");
  assert.equal(focus.iterations, "infinite");
  assert.equal(focus.outline, "none");
  assert.equal(focus.decoration, "none");
  assert.notEqual(focus.color, hover.color);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const reduced = await readStyle();
  assert.equal(reduced.animation, "none");
  assert.equal(reduced.focusVisible, true);
  assert.equal(reduced.decoration, "underline");

  await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
  const contrast = await readStyle();
  assert.equal(contrast.animation, "none");
  assert.equal(contrast.focusVisible, true);
  assert.equal(contrast.decoration, "underline");
  assert.notEqual(contrast.outline, "none");
  assert.deepEqual(failures, []);
});

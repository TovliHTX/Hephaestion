import assert from "node:assert/strict";
import test from "node:test";
import { templateShowcase } from "../scripts/template-showcase.mjs";
import { authorURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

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
  const historyTitle = content.getByRole("heading", { name: "History", exact: true }).getByRole("link");
  assert.equal(await historyTitle.getAttribute("href"), "#directory?codex=history");
  assert.equal(await content.locator(".codex-category-links").count(), 0);
  assert.equal(await historyTitle.evaluate((link) => getComputedStyle(link, "::after").content), "none");
  await historyTitle.hover();
  assert.equal(await historyTitle.evaluate((link) => getComputedStyle(link).animationName), "search-sweep");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await historyTitle.evaluate((link) => getComputedStyle(link).animationName), "none");
  assert.equal(await historyTitle.evaluate((link) => getComputedStyle(link).textDecorationLine), "underline");
  await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
  assert.equal(await historyTitle.evaluate((link) => getComputedStyle(link).animationName), "none");
  assert.equal(await historyTitle.evaluate((link) => getComputedStyle(link).textDecorationLine), "underline");
  await page.emulateMedia({ forcedColors: "none" });
  await page.mouse.move(0, 0);
  await historyTitle.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  assert.equal(await historyTitle.evaluate((link) => link === document.activeElement), true);
  assert.equal(await historyTitle.evaluate((link) => getComputedStyle(link).outlineStyle), "solid");
  await historyTitle.press("Enter");
  const events = page.locator('[data-codex-group="event"]');
  await events.waitFor();
  await page.goBack();
  await historyTitle.waitFor();
  assert.equal(await historyTitle.evaluate((link) => link === document.activeElement), true);
  await historyTitle.press("Enter");
  await events.locator("summary").click();
  await events.getByRole("link", { name: "Browse all Events", exact: true }).click();
  await page.getByRole("link", { name: "Sample Event", exact: true }).waitFor();
  await page.getByRole("link", { name: "Back to History", exact: true }).click();
  await page.getByRole("link", { name: "The Book of Time", exact: true }).waitFor();
  const search = page.getByRole("searchbox");
  await search.fill("Sample Event");
  await search.press("Enter");
  await page.locator(".reader-search-results").getByRole("link", { name: /Sample Event/ }).waitFor();
  await page.locator("#workspace-name").click();
  await page.getByRole("region", { name: "The Book of Time", exact: true })
    .getByRole("link", { name: "Full timeline", exact: true }).click();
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
    const categoryTitle = content.getByRole("heading", { name: categories[article.typeId], exact: true }).getByRole("link");
    assert.equal(await categoryTitle.count(), 1);
    assert.equal(await content.locator(".codex-category-links").count(), 0);
    let articleLink = content.getByRole("link", { name: article.title, exact: true });
    if (article.typeId === "organization") {
      await categoryTitle.click();
      const affiliation = page.locator('[data-codex-group="faction/demo-ebbwater-compact"]');
      await affiliation.locator("summary").click();
      articleLink = affiliation.getByRole("link", { name: article.title, exact: true });
    } else {
      assert.match(await articleLink.textContent(), /non-canon/i);
    }
    await articleLink.click();
    await page.getByRole("heading", { name: article.title, exact: true }).waitFor();
    await page.locator(".article-body").getByText(/non-canon/i).first().waitFor();
    assert.ok(await page.locator(".article-infobox dt").count() > 1);
  }
  assert.deepEqual(failures, []);
});

test("reader Geography groups structured feature kinds and supports direct browse, search, and breadcrumbs", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 360, height: 780 } });
  const failures = watchOffline(page);
  await page.goto(readerURL);
  await page.getByRole("button", { name: "Geography", exact: true }).press("Enter");
  const content = page.locator("#codex-category-content");
  const geographyTitle = content.getByRole("heading", { name: "Geography", exact: true }).getByRole("link");
  assert.equal(await geographyTitle.getAttribute("href"), "#directory?codex=geography");
  assert.equal(await content.locator(".codex-category-links").count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await geographyTitle.press("Enter");
  await page.getByText("Geography covers regions and natural features. Location covers settlements and sites.", { exact: true }).waitFor();
  const geography = page.locator('[data-codex-group="geography"]');
  const rows = (group) => group.locator(":scope > ul > li > a").allTextContents();
  assert.deepEqual(await rows(geography), ["Sample Survey Region", "Windglass Coast"]);
  const children = geography.locator(":scope > details[data-codex-group]");
  assert.deepEqual(await children.locator(":scope > summary").allTextContents(), [
    "Oceans and Seas", "Lakes and Rivers", "Landmarks", "Mountains", "Forests", "Swamps & Wetlands",
  ]);
  assert.deepEqual(await rows(geography.locator('[data-codex-group="oceans-seas"]')), ["Lantern Sea", "Ternstep Shoals"]);
  assert.deepEqual(await rows(geography.locator('[data-codex-group="lakes-rivers"]')), ["Glassmere"]);
  assert.deepEqual(await rows(geography.locator('[data-codex-group="mountains"]')), ["Cinderback Range", "Needle Pass"]);
  assert.deepEqual(await rows(geography.locator('[data-codex-group="forests"]')), ["Silverwood"]);

  await page.goto(`${readerURL}#directory?codex=landmarks`);
  await page.getByText("No articles in this category yet.", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Back to Geography", exact: true }).waitFor();
  await page.goto(`${readerURL}#directory?codex=oceans-seas`);
  await page.getByRole("link", { name: "Lantern Sea", exact: true }).press("Enter");
  const trail = page.getByRole("navigation", { name: "Article breadcrumb", exact: true });
  assert.deepEqual(await trail.getByRole("link").allTextContents(), ["World Codex", "Geography", "Oceans and Seas"]);
  await trail.getByRole("link", { name: "Oceans and Seas", exact: true }).press("Enter");
  await page.getByRole("link", { name: "Lantern Sea", exact: true }).waitFor();

  await page.goto(`${readerURL}#directory?q=Lantern%20Sea&codex=geography`);
  await page.locator(".reader-search-results").getByRole("link", { name: "Lantern Sea", exact: true }).waitFor();
  await page.goto(`${readerURL}#directory?q=Lantern%20Sea&codex=oceans-seas`);
  await page.locator(".reader-search-results").getByRole("link", { name: "Lantern Sea", exact: true }).waitFor();
  await page.goto(`${readerURL}#directory?q=Lantern%20Sea&codex=lakes-rivers`);
  await page.getByText(/^No matches for/).waitFor();
  await page.goto(`${readerURL}#directory?codex=location`);
  await page.getByText("Locations include settlements and sites. Geography covers regions and natural features.", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Beacon Harbor", exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Lantern Sea", exact: true }).count(), 0);
  assert.deepEqual(failures, []);
});

test("direct Events includes Event-typed articles filed in History while the nested listing stays canonical", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  const cases = [
    ["Anonymous Logbook Fragment", "demo-time-logbook-fragment"],
    ["Coastline Markers Erected", "demo-time-coast-markers"],
  ];

  await page.goto(`${readerURL}#directory?codex=history`);
  const history = page.locator('[data-codex-group="history"]');
  const nested = history.locator('[data-codex-group="event"]');
  await nested.locator("summary").press("Enter");
  await nested.getByRole("link", { name: "Sample Event", exact: true }).waitFor();
  assert.equal(await page.locator('[data-codex-group="event-elsewhere"]').count(), 0);
  for (const [title, id] of cases) {
    assert.equal(await nested.getByRole("link", { name: title, exact: true }).count(), 0);
    assert.equal(await history.locator(":scope > ul").getByRole("link", { name: title, exact: true }).getAttribute("href"), `#article/${id}`);
  }

  const directURL = `${readerURL}#directory?codex=event`;
  await page.goto(directURL);
  const elsewhere = page.locator('[data-codex-group="event-elsewhere"]');
  await page.getByText("Includes articles filed under Events and Event articles filed elsewhere.", { exact: true }).waitFor();
  assert.equal(await elsewhere.getAttribute("open"), "");
  assert.equal(await elsewhere.getByRole("link", { name: "Sample Event", exact: true }).count(), 0);
  assert.equal(await elsewhere.getByRole("link", { name: "Beacon Renewal Period", exact: true }).count(), 0);
  const filter = page.getByRole("textbox", { name: "Filter this directory", exact: true });
  await filter.fill("Anonymous Logbook Fragment");
  await elsewhere.getByRole("link", { name: "Anonymous Logbook Fragment", exact: true }).waitFor();
  await page.getByRole("button", { name: "Clear filter", exact: true }).press("Enter");

  for (const [title, id] of cases) {
    const link = elsewhere.getByRole("link", { name: title, exact: true });
    assert.equal(await link.getAttribute("href"), `#article/${id}`);
    assert.equal(await page.getByRole("link", { name: title, exact: true }).count(), 1);
    await link.press("Enter");
    const trail = page.getByRole("navigation", { name: "Article breadcrumb", exact: true });
    assert.deepEqual(await trail.getByRole("link").allTextContents(), ["World Codex", "History"]);
    await page.goBack();
    await link.waitFor();
    await page.goto(`${readerURL}#directory?q=${encodeURIComponent(title)}&codex=event`);
    const result = page.locator(".reader-search-results").getByRole("link", { name: title, exact: true });
    assert.equal(await result.getAttribute("href"), `#article/${id}`);
    await page.goto(directURL);
  }
  assert.deepEqual(failures, []);
});

test("Geography subtype inference leaves unknown values and the author category picker broad", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.goto(readerURL);
  const categories = await page.evaluate(() => {
    const type = { id: "geographic-feature", name: "Geographic Feature" };
    const kinds = ["  INLAND   LAKE  ", "river", "Deep Ocean", "forest", " Mountain-Pass ", "Historic landmark", "swamp", "ridge-facing wetland", "plateau", ""];
    return kinds.map((kind) => {
      const article = { values: { "geographic-feature-kind": kind } };
      return [WikiCodex.categoryFor(type, article), WikiCodex.readerCategoryFor(type, article)];
    });
  });
  assert.deepEqual(categories, [
    "lakes-rivers", "lakes-rivers", "oceans-seas", "forests", "mountains", "landmarks",
    "swamps-wetlands", "swamps-wetlands", "geography", "geography",
  ].map((child) => ["geography", child]));

  await page.goto(`${authorURL}#new`);
  const options = await page.getByLabel("Codex category", { exact: true }).locator("option").evaluateAll((items) =>
    items.map((option) => option.value));
  assert.ok(options.includes("geography"));
  assert.ok(!["oceans-seas", "lakes-rivers", "landmarks", "mountains", "forests", "swamps-wetlands"].some((child) => options.includes(child)));
});

test("affiliated Groups appear only in the reader Faction directory and unattached Groups remain browsable", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const failures = watchOffline(page);
  await page.goto(readerURL);
  await page.getByRole("button", { name: "Faction", exact: true }).press("Enter");

  const content = page.locator("#codex-category-content");
  const factionTitle = content.getByRole("heading", { name: "Faction", exact: true }).getByRole("link");
  await content.getByRole("link", { name: "Ebbwater Compact", exact: true }).waitFor();
  assert.equal(await content.locator("[data-home-faction-group]").count(), 0);
  await factionTitle.press("Enter");
  const faction = page.locator('[data-codex-group="faction"]');
  await faction.waitFor();
  await page.goBack();
  await factionTitle.waitFor();
  assert.equal(await factionTitle.evaluate((link) => link === document.activeElement), true);
  assert.equal(await content.locator("[data-home-faction-group]").count(), 0);
  await factionTitle.press("Enter");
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
  await groups.getByText("Groups without a listed faction.", { exact: true }).waitFor();
  await groups.getByRole("link", { name: "Sample Survey Group", exact: true }).waitFor();
  assert.equal(await groups.getByRole("link", { name: "Inlet Charting Office", exact: true }).count(), 0);
  assert.equal(await faction.getByRole("link", { name: "Inlet Charting Office", exact: true }).count(), 1);

  await groups.getByRole("link", { name: "Browse all Groups", exact: true }).press("Enter");
  await page.getByRole("link", { name: "Back to Faction", exact: true }).waitFor();
  await page.getByText("Includes all Groups, including those shown under their affiliated faction.", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Inlet Charting Office", exact: true }).waitFor();
  await page.getByRole("link", { name: "Sample Survey Group", exact: true }).waitFor();
  assert.deepEqual(failures, []);
});

import assert from "node:assert/strict";
import { mkdtemp, readFile, rmdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { alerionPreview, mapDemo } from "../scripts/map-demo.mjs";
import { authorURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

async function openPage(t, options) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true, acceptDownloads: true, viewport: { width: 1200, height: 800 }, ...options,
  });
  return { page, failures: watchOffline(page) };
}

function heading(page, name) {
  return page.getByRole("heading", { name, exact: true }).waitFor();
}

async function openCodexCategory(page, name) {
  await page.getByRole("button", { name, exact: true }).click();
  if (await page.locator("html").getAttribute("data-edition") === "reader") {
    await page.getByRole("heading", { name, exact: true }).getByRole("link").click();
  } else {
    await page.getByRole("link", { name: `Browse ${name}`, exact: true }).click();
  }
}

async function snapshot(t, page, label, fileName) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: label, exact: true }).click();
  const download = await pending;
  assert.equal(await download.failure(), null);
  const directory = await mkdtemp(join(tmpdir(), "hephastion-test-"));
  const path = join(directory, fileName);
  t.after(async () => {
    await unlink(path).catch((error) => { if (error.code !== "ENOENT") throw error; });
    await rmdir(directory);
  });
  await download.saveAs(path);
  return pathToFileURL(path).href;
}

test("reader groups and search work while authoring routes stay unavailable", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(readerURL);
  await openCodexCategory(page, "Character");
  await heading(page, "World Codex");
  const groups = page.locator(".reader-directory-groups > .reader-directory-group");
  const summaries = groups.locator(":scope > summary");
  assert.deepEqual(await summaries.allTextContents(), ["Character"]);
  await groups.getByRole("link", { name: "Sample Character", exact: true }).waitFor();

  await page.getByRole("link", { name: "All categories", exact: true }).click();
  assert.deepEqual(await summaries.allTextContents(), [
    "Character", "Location", "Faction", "Races", "History", "Geography",
    "Fauna and Monsters", "Professions", "Culture & Beliefs",
  ]);
  assert.equal(await page.locator(".reader-directory-group[open]").count(), 0);
  const history = groups.filter({ has: page.getByText("History", { exact: true }) });
  await history.locator(":scope > summary").click();
  await history.getByRole("link", { name: "Sample Undated Tradition", exact: true }).waitFor();
  const events = history.locator('[data-codex-group="event"]');
  const sampleEvent = events.getByRole("link", { name: "Sample Event", exact: true });
  assert.equal(await sampleEvent.isVisible(), false);
  await events.getByText("Events", { exact: true }).click();
  await sampleEvent.click();
  await heading(page, "Sample Event");
  await page.goBack();
  await sampleEvent.waitFor();
  const races = groups.filter({ has: page.getByText("Races", { exact: true }) });
  await races.locator("summary").click();
  await races.getByRole("link", { name: "Sample Race", exact: true }).waitFor();
  await summaries.filter({ hasText: /^Faction$/ }).click();
  await groups.getByRole("link", { name: "Sample Faction", exact: true }).waitFor();

  const search = page.getByRole("searchbox");
  await search.fill("Sample Event");
  await heading(page, "World Codex");
  await search.press("Enter");
  await heading(page, "Search results");
  await page.getByText(/^\d+ match(?:es)? for “Sample Event”$/).waitFor();
  await page.locator(".reader-search-results").getByRole("link", { name: /Sample Event/ }).waitFor();
  assert.equal(await groups.count(), 0);

  for (const route of ["new", "edit/sample-site-a", "types", "type/demo-place", "map-edit", "retire/sample-site-a", "registry"]) {
    await page.goto(readerURL + "#" + route);
    await heading(page, "Page unavailable");
    assert.equal(await page.locator("main form, [data-author-only], #import-file").count(), 0);
  }
  assert.deepEqual(failures, []);
});

test("reader search matches article titles and alternate names after publication", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(authorURL + "#directory");
  const fixture = structuredClone(alerionPreview);
  const entry = (id, typeId, title, fields = {}) => ({
    id, typeId, title, summary: "", body: "", aliases: [], links: [], values: {}, ...fields,
  });
  fixture.articles.push(
    entry("search-body", "demo-place", "Amber Archive", { body: "The word Sable is mentioned once." }),
    entry("search-summary", "demo-faction", "Quill House", { summary: "Known around Sable." }),
    entry("search-prefix", "demo-event", "Sable Visit"),
    entry("search-alias", "demo-character", "Archive Broker", { aliases: ["Sable"] }),
    entry("search-title", "demo-faction", "Sable"),
  );
  await page.locator("#import-file").setInputFiles({
    name: "search.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await heading(page, "Continent of Alerion");
  await openCodexCategory(page, "Location");
  const published = await snapshot(t, page, "Publish reader copy", "search-reader.html");
  await page.goto(published);
  const search = page.getByRole("searchbox");
  await search.fill(" sAbLe ");
  await search.press("Enter");
  await heading(page, "Search results");
  const links = page.locator(".reader-search-results a");
  await links.first().waitFor();
  assert.deepEqual(await links.evaluateAll((entries) => entries.map((link) => link.getAttribute("href"))),
    ["#article/search-title", "#article/search-prefix", "#article/search-alias"]);
  await links.nth(1).click();
  await heading(page, "Sable Visit");
  await search.fill("Iona");
  await search.press("Enter");
  await heading(page, "Search results");
  await page.getByText("1 match for “Iona”", { exact: true }).waitFor();
  assert.deepEqual(await links.allTextContents(), ["Iona Vale"]);
  await links.first().click();
  await heading(page, "Iona Vale");
  await page.goBack();
  await page.getByText("1 match for “Iona”", { exact: true }).waitFor();
  assert.equal(await search.inputValue(), "Iona");
  assert.deepEqual(failures, []);
});

test("author removal can be canceled, then reflected in an editable save and reader publication", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(authorURL + "#article/sample-site-a");
  await page.getByRole("button", { name: "Review removal" }).click();
  await heading(page, "Review removal");
  await page.getByRole("link", { name: "Sample Site B", exact: true }).waitFor();
  await page.getByText("Inline article link", { exact: true }).waitFor();
  await page.getByText("Reference field Nearby sample", { exact: true }).waitFor();
  await page.getByText("1 linked map pin will be removed.", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Cancel", exact: true }).click();
  await heading(page, "Sample Site A");
  assert.equal(await page.locator("#workspace-status").textContent(), "");

  await page.getByRole("button", { name: "Review removal" }).click();
  await page.getByRole("button", { name: "Remove article", exact: true }).click();
  await heading(page, "Browse articles");
  assert.equal(await page.locator('#article-list a[href="#article/sample-site-a"]').count(), 0);

  const published = await snapshot(t, page, "Publish reader copy", "reader.html");
  assert.equal(await page.locator("#workspace-status").textContent(), "Undownloaded changes");
  const editable = await snapshot(t, page, "Save author copy", "author.html");
  assert.equal(await page.locator("#workspace-status").textContent(), "");

  await page.goto(published + "#map");
  await heading(page, "Map");
  const pins = page.locator("[data-map-pin]");
  await pins.first().waitFor({ state: "attached" });
  assert.deepEqual(await pins.evaluateAll((markers) => markers.map((marker) => marker.dataset.mapPin)),
    alerionPreview.map.pins.map(({ articleId }) => articleId).filter((id) => id !== "sample-site-a"));
  assert.equal(await page.locator("[data-author-only]").count(), 0);
  await page.goto(published + "#article/sample-site-b");
  await heading(page, "Sample Site B");
  assert.equal(await page.locator('.article-infobox a[href^="#article/sample-site-a"]').count(), 0);
  assert.equal(await page.locator('.article-infobox a[href^="#map?location=sample-site-b"]').count(), 1);

  await page.goto(editable + "#article/sample-site-b");
  await page.getByRole("button", { name: "Edit article", exact: true }).waitFor();
  assert.equal(await page.locator("html").getAttribute("data-edition"), "author");
  assert.deepEqual(failures, []);
});

test("starter prompts are optional, preserve existing text, and work without facts or art", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(authorURL + "#new");
  await heading(page, "New article");
  await page.getByLabel("Title", { exact: true }).fill("Sparse location");
  const body = page.getByLabel("Body", { exact: true });
  const type = page.getByLabel("Article type", { exact: true });
  const sectionHints = page.getByText("Section starters", { exact: true });
  await page.getByLabel("Parent location", { exact: true }).waitFor();
  await sectionHints.click();
  await page.getByText("Record the events or changes that shaped this place.", { exact: true }).waitFor();
  const insert = page.getByRole("button", { name: "Insert section starters" });
  await insert.click();
  assert.match(await body.inputValue(), /## Geography\n\n### Places within\n\n## History/);
  await type.selectOption({ label: "Character" });
  assert.equal(await insert.isDisabled(), true);
  await page.getByText("Record the experiences that shaped this character.", { exact: true }).waitFor();
  assert.match(await body.inputValue(), /## Geography/);
  await type.selectOption({ label: "Location" });
  await page.getByLabel("Publication status").selectOption("approved");
  await page.getByRole("button", { name: "Apply changes" }).click();
  await heading(page, "Sparse location");
  const outline = page.getByRole("navigation", { name: "Article contents" });
  await outline.getByRole("link", { name: "Places within", exact: true }).click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "article-section-body-places-within");
  const articleHash = new URL(page.url()).hash;
  const published = await snapshot(t, page, "Publish reader copy", "sparse-reader.html");
  await page.goto(published + articleHash);
  await heading(page, "Sparse location");
  assert.equal(await page.locator(".article-infobox dt").count(), 1);
  assert.equal(await page.locator(".media-figure").count(), 0);
  assert.equal(await page.getByText("Section starters", { exact: true }).count(), 0);
  assert.deepEqual(failures, []);
});

test("an older backup can add an Era template and publish it to History and The Book of Time", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(authorURL + "#new");
  const defaultNames = await page.getByLabel("Article type", { exact: true }).locator("option").allTextContents();
  assert.deepEqual(defaultNames.slice(-5), ["Polity", "Institution or Order", "Geographic Feature", "Era", "Culture & Beliefs"]);

  const backup = structuredClone(alerionPreview);
  backup.title = "Older template backup";
  backup.types = [...mapDemo.types];
  backup.articles = mapDemo.articles;
  backup.map = mapDemo.map;
  backup.types.push({ id: "my-polity", name: "Polity", fields: [{ id: "custom-seat", name: "Custom seat", kind: "text" }] });
  await page.locator("#import-file").setInputFiles({
    name: "older.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  await heading(page, backup.title);
  await openCodexCategory(page, "History");
  await page.getByRole("button", { name: "Article types", exact: true }).click();
  const starter = page.getByLabel("Starter template", { exact: true });
  assert.equal(await starter.getByRole("option", { name: "Polity", exact: true }).count(), 0);
  await starter.selectOption("era");
  await page.getByRole("button", { name: "Add template", exact: true }).click();
  assert.equal(await starter.getByRole("option", { name: "Era", exact: true }).count(), 0);

  await page.getByRole("button", { name: "New article", exact: true }).click();
  await page.getByLabel("Article type", { exact: true }).selectOption("era");
  await page.getByLabel("Title", { exact: true }).fill("Sample Lantern Era");
  await page.getByLabel("Historical scope").fill("Test region");
  await page.getByText("Section starters", { exact: true }).click();
  await page.getByRole("button", { name: "Insert section starters" }).click();
  assert.match(await page.getByLabel("Body", { exact: true }).inputValue(), /## Period and scope/);
  await page.getByLabel("Date label").fill("c. 45–30 years ago");
  await page.getByLabel("Start (years before present)").fill("45");
  await page.getByLabel("End (years before present)").fill("30");
  await page.getByLabel("Approximate date").check();
  await page.getByLabel("Publication status").selectOption("approved");
  await page.getByRole("button", { name: "Apply changes" }).click();
  await heading(page, "Sample Lantern Era");

  const published = await snapshot(t, page, "Publish reader copy", "era-reader.html");
  await page.goto(published + "#directory?codex=history");
  await page.getByRole("link", { name: "Sample Lantern Era", exact: true }).waitFor();
  await page.goto(published + "#timeline");
  const entry = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Sample Lantern Era", exact: true }) });
  await entry.getByText("c. 45–30 years ago", { exact: false }).waitFor();
  assert.deepEqual(failures, []);
});

test("source-aware publishing excludes unpublished entries, links, pins, and private author fields", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(authorURL + "#directory");
  const fixture = structuredClone(alerionPreview);
  const a = fixture.articles.find(({ id }) => id === "sample-site-a");
  const b = fixture.articles.find(({ id }) => id === "sample-site-b");
  a.editorial = { status: "approved", source: "source-private-sentinel-A", notes: "note-private-sentinel-A" };
  a.links = [b.id, "sample-faction"];
  b.title = "draft-title-sentinel-B";
  b.editorial = { status: "draft", notes: "note-private-sentinel-B" };
  const restricted = fixture.articles.find(({ id }) => id === "sample-character");
  restricted.title = "restricted-title-sentinel-C";
  restricted.editorial = { status: "restricted" };
  await page.locator("#import-file").setInputFiles({
    name: "editorial.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await heading(page, "Continent of Alerion");
  await openCodexCategory(page, "Location");

  const published = await snapshot(t, page, "Publish reader copy", "redacted-reader.html");
  const output = await readFile(new URL(published), "utf8");
  for (const marker of [a.editorial.source, a.editorial.notes, b.title, b.editorial.notes, restricted.title]) {
    assert.ok(!output.includes(marker), `Published HTML contained private value ${marker}`);
  }
  await page.goto(published);
  const payload = JSON.parse(await page.locator("#wiki-data").textContent());
  const publicA = payload.articles.find(({ id }) => id === a.id);
  assert.equal(Object.hasOwn(publicA, "editorial"), false);
  assert.deepEqual(publicA.links, ["sample-faction"]);
  assert.equal(Object.hasOwn(publicA.values, "demo-related"), false);
  assert.deepEqual(payload.map.pins.map(({ articleId }) => articleId),
    fixture.map.pins.map(({ articleId }) => articleId).filter((id) => ![b.id, restricted.id].includes(id)));
  assert.deepEqual(failures, []);
});

test("registry preview preserves distinct source IDs and leaves the author workspace unchanged", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(authorURL + "#directory");
  await page.getByRole("button", { name: "Preview registry JSON" }).click();
  await heading(page, "Character registry preview");
  await page.getByLabel("Character registry JSON").setInputFiles({
    name: "example-registry.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      schema_version: "1.0",
      registry: "Synthetic example",
      characters: [
        { id: "REG-001", name: "Sample Name", epithet: "The Cartographer", secret_note: "private-preview-sentinel" },
        { id: "REG-002", name: "Sample Name", epithet: "The Herald", relationships: { aide: "A candidate" } },
      ],
    })),
  });
  const preview = page.getByRole("table", { name: "Character registry preview" });
  await preview.getByText("REG-001", { exact: true }).waitFor();
  await preview.getByText("REG-002", { exact: true }).waitFor();
  assert.equal(await preview.getByText("Repeated name", { exact: false }).count(), 2);
  assert.ok(!(await page.locator(".registry-preview").textContent()).includes("private-preview-sentinel"));

  const editable = await snapshot(t, page, "Save author copy", "registry-unmodified.html");
  await page.goto(editable);
  const saved = JSON.parse(await page.locator("#wiki-data").textContent());
  assert.equal(saved.articles.length, alerionPreview.articles.length);
  assert.ok(saved.articles.every(({ id }) => !id.startsWith("REG-")));
  assert.deepEqual(failures, []);
});

test("overlapping markers on a large map can each be selected on desktop and touch", async (t) => {
  const { page, failures } = await openPage(t);
  await page.goto(authorURL + "#directory");
  const fixture = structuredClone(alerionPreview);
  fixture.map.image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1000;
    const context = canvas.getContext("2d");
    context.fillStyle = "#dfede4";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  });
  fixture.map.pins = [
    { articleId: "sample-site-a", x: 0.50, y: 0.50 },
    { articleId: "sample-site-b", x: 0.50, y: 0.50 },
    { articleId: "sample-site-a", x: 0.52, y: 0.50 },
  ];
  await page.locator("#import-file").setInputFiles({
    name: "dense-map.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await page.getByRole("link", { name: "Map", exact: true }).click();
  const cluster = page.locator("button[data-map-cluster]");
  await cluster.first().waitFor();
  const published = await snapshot(t, page, "Publish reader copy", "dense-reader.html");
  await page.goto(published + "#map");
  await cluster.first().click();
  await page.locator('[data-map-cluster-choice="2"]').click();
  const pane = page.locator("[data-map-pane]");
  await pane.getByRole("link", { name: "Sample Site A", exact: true }).click();
  assert.match(page.url(), /\?pin=2$/);
  await page.locator(".article-mini-map").click();
  assert.match(page.url(), /[?&]pin=2$/);
  await pane.getByRole("link", { name: "Sample Site A", exact: true }).waitFor();
  await page.locator('[data-map-lore-card][data-state="latched"]').waitFor();

  const mobile = await openPage(t, { viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true });
  await mobile.page.goto(published + "#map");
  await mobile.page.locator("button[data-map-cluster]").first().tap();
  await mobile.page.locator('[data-map-cluster-choice="1"]').tap();
  await mobile.page.locator("[data-map-pane]").getByRole("link", { name: "Sample Site B", exact: true }).waitFor();
  assert.equal(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual([...failures, ...mobile.failures], []);
});

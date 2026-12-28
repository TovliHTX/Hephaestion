import assert from "node:assert/strict";
import { mkdtemp, readFile, rmdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { mapDemo } from "../scripts/map-demo.mjs";
import { authorURL, openBrowser, watchOffline } from "./browser-helpers.mjs";

const pageOptions = { offline: true, acceptDownloads: true, viewport: { width: 1200, height: 840 } };

function nonCanonWorkspace() {
  const fixture = structuredClone(mapDemo);
  fixture.title = "Non-canon offline workspace";
  fixture.map.alt = "Non-canon outline map for the offline round-trip test";
  const lookout = fixture.articles.find(({ id }) => id === "sample-site-a");
  const harbor = fixture.articles.find(({ id }) => id === "sample-site-b");
  lookout.title = "Offline fixture lookout";
  harbor.title = "Offline fixture harbor";
  const privateLocation = (id, title, status) => ({
    id, title, editorial: { status }, typeId: lookout.typeId,
    summary: "", body: "", aliases: [], links: [], values: {},
  });
  const draft = privateLocation("sample-draft-pass", "Offline fixture draft pass", "draft");
  const restricted = privateLocation("sample-restricted-vault", "Offline fixture restricted vault", "restricted");
  fixture.articles.push(draft, restricted);
  fixture.map.pins.push({ articleId: draft.id, x: 0.3, y: 0.25 }, { articleId: restricted.id, x: 0.8, y: 0.7 });
  lookout.editorial = { status: "approved", notes: "Non-canon private author note" };
  lookout.links = [harbor.id, draft.id, restricted.id];
  lookout.values["demo-related"] = restricted.id;
  return { fixture, lookout, harbor, draft, restricted };
}

async function saveDownload(page, action, destination) {
  const pendingDownload = page.waitForEvent("download");
  const control = page.getByRole("button", { name: action, exact: true });
  await control.click();
  const download = await pendingDownload;
  assert.equal(await download.failure(), null);
  assert.match(await page.locator('#notice[role="status"]').textContent(), /^Download requested for /);
  assert.equal(await control.evaluate((button) => button === document.activeElement), true);
  await download.saveAs(destination);
}

async function openMap(page, imageAlt) {
  await page.getByRole("link", { name: "Map", exact: true }).click();
  await page.getByRole("heading", { name: "Map", exact: true }).waitFor();
  await page.getByRole("img", { name: imageAlt, exact: true }).evaluate((image) => image.decode());
}

test("offline JSON and author HTML round-trip the workspace, then reader HTML reopens with only public pins and links", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const directory = await mkdtemp(join(tmpdir(), "hephastion-roundtrip-"));
  const backupPath = join(directory, "workspace.json");
  const authorPath = join(directory, "author.html");
  const readerPath = join(directory, "reader.html");
  t.after(async () => {
    await Promise.all([backupPath, authorPath, readerPath].map((path) =>
      unlink(path).catch((error) => { if (error.code !== "ENOENT") throw error; }),
    ));
    await rmdir(directory);
  });

  const { fixture, lookout, harbor, draft, restricted } = nonCanonWorkspace();
  const failures = [];
  const open = async (url) => {
    const page = await browser.newPage(pageOptions);
    failures.push(watchOffline(page));
    await page.goto(url);
    return page;
  };

  const writer = await open(authorURL + "#directory");
  await writer.locator("#import-file").setInputFiles({
    name: "non-canon-workspace.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await writer.getByRole("heading", { name: fixture.title, exact: true }).waitFor();
  await openMap(writer, fixture.map.alt);
  await saveDownload(writer, "Export JSON", backupPath);
  await writer.close();

  const backup = JSON.parse(await readFile(backupPath, "utf8"));
  assert.deepEqual(backup.map, fixture.map);
  const backedUpLookout = backup.articles.find(({ id }) => id === lookout.id);
  assert.deepEqual(backedUpLookout.links, lookout.links);
  assert.equal(backedUpLookout.values["demo-related"], restricted.id);
  assert.equal(backedUpLookout.editorial.notes, lookout.editorial.notes);

  const restored = await open(authorURL + "#directory");
  await restored.locator("#import-file").setInputFiles(backupPath);
  await restored.getByRole("heading", { name: fixture.title, exact: true }).waitFor();
  await openMap(restored, fixture.map.alt);
  await saveDownload(restored, "Save author copy", authorPath);
  await restored.close();

  const author = await open(pathToFileURL(authorPath).href);
  await openMap(author, fixture.map.alt);
  await author.getByRole("link", { name: `Show ${draft.title} on the map`, exact: true }).waitFor();
  await author.getByRole("link", { name: `Show ${restricted.title} on the map`, exact: true }).waitFor();
  await saveDownload(author, "Publish reader copy", readerPath);
  await author.close();

  const publishedHtml = await readFile(readerPath, "utf8");
  for (const privateValue of [draft.id, draft.title, restricted.id, restricted.title, lookout.editorial.notes]) {
    assert.ok(!publishedHtml.includes(privateValue), `Published HTML exposed ${privateValue}`);
  }

  const reader = await open(pathToFileURL(readerPath).href);
  await openMap(reader, fixture.map.alt);
  const pins = reader.locator("[data-map-pin]");
  assert.deepEqual(await pins.evaluateAll((markers) => markers.map(({ dataset }) => dataset.mapPin)),
    [lookout.id, harbor.id, "sample-region", "demo-beacon-harbor"]);
  await reader.getByRole("link", { name: `Show ${lookout.title} on the map`, exact: true }).click();
  await reader.locator("[data-map-pane]").getByRole("link", { name: lookout.title, exact: true }).click();
  await reader.getByRole("heading", { name: lookout.title, exact: true }).waitFor();
  const linkedArticles = reader.locator(".article-relations section").filter({
    has: reader.getByRole("heading", { name: "Links from this article", exact: true }),
  });
  await linkedArticles.getByRole("link", { name: harbor.title, exact: true }).click();
  await reader.getByRole("heading", { name: harbor.title, exact: true }).waitFor();

  const search = reader.getByRole("searchbox");
  await search.fill("Offline fixture");
  await search.press("Enter");
  await reader.getByRole("heading", { name: "Search results", exact: true }).waitFor();
  assert.deepEqual((await reader.locator(".reader-search-results a").allTextContents()).sort(),
    [harbor.title, lookout.title]);
  assert.deepEqual(failures.flat(), []);
});

import assert from "node:assert/strict";
import { mkdtemp, readFile, rmdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { alerionPreview } from "../scripts/map-demo.mjs";
import { authorURL, openBrowser, watchOffline } from "./browser-helpers.mjs";

test("an offline reader copy renders inline article links, sections, and backlinks", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, acceptDownloads: true });
  const failures = watchOffline(page);
  const fixture = structuredClone(alerionPreview);
  const source = fixture.articles.find(({ id }) => id === "sample-site-a");
  const target = fixture.articles.find(({ id }) => id === "sample-faction");
  const hidden = fixture.articles.find(({ id }) => id === "sample-character");
  target.title = "Renamed Sample Faction";
  hidden.title = "Hidden Inline Target";
  hidden.editorial = { status: "restricted" };
  source.body = `Meet [[article:${target.id}]] and [[article:${hidden.id}|hide-this-caption]].\n\n`
    + `## Reading notes\nSee [[article:${target.id}|<em>the crew</em>]].`;

  await page.goto(authorURL + "#directory");
  await page.locator("#import-file").setInputFiles({
    name: "inline-example.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await page.getByRole("heading", { name: fixture.title, exact: true }).waitFor();
  await page.goto(authorURL + "#article/" + source.id);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Publish reader copy", exact: true }).click();
  const download = await pending;

  const directory = await mkdtemp(join(tmpdir(), "hephastion-inline-"));
  const path = join(directory, "inline-reader.html");
  t.after(async () => {
    await unlink(path).catch((error) => { if (error.code !== "ENOENT") throw error; });
    await rmdir(directory);
  });
  await download.saveAs(path);
  const output = await readFile(path, "utf8");
  assert.doesNotMatch(output, /Hidden Inline Target|hide-this-caption|sample-character/);

  await page.goto(pathToFileURL(path).href + "#article/" + source.id);
  const outline = page.getByRole("navigation", { name: "Article contents" });
  const section = outline.getByRole("link", { name: "Reading notes", exact: true });
  await section.click();
  await page.waitForURL(/section=body-reading-notes$/);
  const prose = page.locator(".article-body");
  assert.equal(await prose.getByRole("link", { name: target.title, exact: true }).getAttribute("href"),
    "#article/" + target.id);
  const label = prose.getByRole("link", { name: "<em>the crew</em>", exact: true });
  assert.equal(await label.locator("em").count(), 0);
  await label.click();
  await page.getByRole("heading", { name: target.title, exact: true }).waitFor();
  await page.getByRole("link", { name: source.title, exact: true }).waitFor();
  assert.deepEqual(failures, []);
});

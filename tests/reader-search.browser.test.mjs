import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

test("reader search shows summaries and keeps its type filter and result focus through navigation", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 320, height: 740 } });
  const errors = watchOffline(page);
  await page.goto(readerURL);

  const search = page.getByRole("searchbox", { name: "Search articles" });
  const submit = page.getByRole("search", { name: "Search the wiki" }).getByRole("button", { name: "Search", exact: true });
  const type = page.getByRole("combobox", { name: "Article type" });
  const results = page.locator(".reader-search-results");
  const harbor = results.getByRole("link", { name: "Beacon Harbor", exact: true });
  const signalKeeper = results.getByRole("listitem").filter({ hasText: "Signal Keeper" });
  await search.fill("beacon");
  await submit.click();
  await harbor.waitFor();
  await page.getByRole("main").getByText("Search matches article titles and alternate names.", { exact: true }).waitFor();
  await results.getByText(/A tidal harbor where crews restored the inlet light/).waitFor();
  await signalKeeper.getByText("Alternate name: Beacon watchkeeper", { exact: true }).waitFor();

  await search.fill("zzzzz");
  await page.getByRole("status").getByText("Search pending. Choose Search to update the results.").waitFor();
  assert.equal(await results.isVisible(), false);
  assert.equal(await type.count(), 0);
  assert.equal(await search.evaluate((input) => document.activeElement === input), true);
  assert.equal(new URL(page.url()).hash, "#directory?q=beacon");
  await search.fill("beacon");
  await harbor.waitFor();
  assert.equal(await page.getByText(/^Search pending\./).count(), 0);

  await type.selectOption("demo-place");
  await page.waitForURL(/#directory\/demo-place\?q=beacon$/);
  assert.equal(await type.evaluate((element) => document.activeElement === element), true);
  assert.deepEqual(await results.getByRole("link").allTextContents(), ["Beacon Harbor"]);
  await harbor.press("Enter");
  await page.getByRole("heading", { name: "Beacon Harbor", exact: true }).waitFor();

  await page.goBack();
  await page.waitForFunction(() => document.activeElement?.getAttribute("href") === "#article/demo-beacon-harbor");
  assert.equal(await search.inputValue(), "beacon");
  assert.equal(await type.inputValue(), "demo-place");
  await page.reload();
  await harbor.waitFor();
  assert.equal(await search.inputValue(), "beacon");
  assert.equal(await type.inputValue(), "demo-place");
  assert.deepEqual(await results.getByRole("link").allTextContents(), ["Beacon Harbor"]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  assert.deepEqual(errors, []);
});

test("reader search explains empty results and preserves category scope when refining or clearing", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const errors = watchOffline(page);
  await page.goto(readerURL + "#directory/demo-character?q=Beacon&codex=location");

  const search = page.getByRole("searchbox", { name: "Search articles" });
  const type = page.getByRole("combobox", { name: "Article type" });
  await page.getByText(/^No Character articles match this search\./).waitFor();
  await page.getByRole("link", { name: "Show all types", exact: true }).press("Enter");
  await page.getByRole("link", { name: "Beacon Harbor", exact: true }).waitFor();
  assert.equal(await type.inputValue(), "");
  assert.equal(new URL(page.url()).hash, "#directory?q=Beacon&codex=location");
  assert.equal(await page.locator(".reader-search-results").getByRole("link", { name: "Signal Keeper", exact: true }).count(), 0);

  await type.selectOption("demo-place");
  await search.fill("zzzzz");
  await search.press("Enter");
  await page.waitForURL((url) => url.hash === "#directory/demo-place?q=zzzzz&codex=location");
  await page.getByText(/^No Location articles match this search\./).waitFor();
  await page.getByRole("link", { name: "Show all types", exact: true }).press("Enter");
  await page.getByText("Try a shorter title or an alternate name.", { exact: true }).waitFor();
  assert.equal(await page.locator(".reader-search-results").count(), 0);
  await search.fill("");
  await page.getByRole("status").getByText("Search pending. Choose Search or Clear search to return to the directory.").waitFor();
  await page.getByRole("link", { name: "Clear search", exact: true }).press("Enter");
  await page.getByRole("heading", { name: "World Codex", exact: true }).waitFor();
  assert.equal(await search.inputValue(), "");
  assert.equal(new URL(page.url()).hash, "#directory?codex=location");
  await page.goBack();
  await page.getByRole("heading", { name: "Search results", exact: true }).waitFor();
  assert.equal(await search.inputValue(), "zzzzz");
  assert.equal(new URL(page.url()).hash, "#directory?q=zzzzz&codex=location");
  assert.equal(await page.getByText(/^Search pending\./).count(), 0);
  assert.deepEqual(errors, []);
});

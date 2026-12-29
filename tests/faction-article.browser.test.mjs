import assert from "node:assert/strict";
import test from "node:test";
import { authorURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

const samples = [
  ["mistmere-capital", "Mistmere", "mistmere"],
  ["vaelen-stormward", "Vaelen Stormward", "mistmere"],
  ["pella", "Pella", "pella"],
  ["saint-lysander", "Saint Lysander", "pella"],
  ["valdris-capital", "Valdris", "valdris"],
  ["ilyas-fenmar", "Ilyas Fenmar", "valdris"],
];
const articleUrl = (id, base = readerURL) => new URL("#article/" + id, base).href;

test("the six illustrated faction samples preserve the native article and isolate their reader palette", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  const failures = watchOffline(page);

  for (const [id, expectedTitle, faction] of samples) {
    await page.goto(articleUrl(id));
    const title = page.getByRole("heading", { name: expectedTitle, exact: true, level: 1 });
    await title.waitFor();
    assert.equal(await page.locator("html").getAttribute("data-palette"), "article-" + faction);
    assert.match(await page.locator(".faction-article-copy .eyebrow").textContent(), /\bSample\b/);
    const art = page.locator(".faction-article-art img");
    assert.equal(await art.evaluate((image) => image.decode().then(() => image.naturalWidth)), 1728);
    assert.ok((await art.getAttribute("alt")).trim());
    assert.equal(await page.locator(".faction-article").getAttribute("aria-labelledby"), await title.getAttribute("id"));
    assert.ok(await page.locator(".article-outline [data-article-section]").count() >= 6);
    assert.ok(await page.locator(".article-infobox dl > div").count() >= 4);
    assert.ok(await page.locator('.article-body a[href^="#article/"]').count() > 0);
    assert.equal(await page.locator('.faction-article a[href^="http"], .article-mini-map .map-placeholder').count(), 0);
  }

  const theme = page.getByRole("switch", { name: "Dark theme" });
  await theme.press("Space");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "ink");
  await page.getByRole("navigation", { name: "Article breadcrumb" }).getByRole("link", { name: "World Codex" }).click();
  assert.equal(await page.locator("html").getAttribute("data-palette"), null);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "ink");
  await page.goBack();
  await page.locator(".faction-article").waitFor();
  assert.equal(await page.locator("html").getAttribute("data-palette"), "article-valdris");

  await page.goto(authorURL);
  assert.equal(await page.locator("html").getAttribute("data-palette"), null);
  assert.equal(await page.locator(".faction-article").count(), 0);
  assert.deepEqual(failures, []);
});

test("faction art keeps desktop focal points, blends above narrow copy, and yields to forced colors", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 1025, height: 890 } });
  const failures = watchOffline(page);

  for (const [id, focus] of [["vaelen-stormward", 82], ["saint-lysander", 71], ["ilyas-fenmar", 74]]) {
    await page.goto(articleUrl(id));
    const image = page.locator(".faction-article-art img");
    await image.waitFor();
    assert.equal(await image.evaluate((element) => getComputedStyle(element).objectPosition), `${focus}% 50%`);

    for (const width of [320, 785, 1024]) {
      await page.setViewportSize({ width, height: 790 });
      const geometry = await image.evaluate((element) => {
        const copy = element.closest(".faction-article-hero").querySelector(".faction-article-copy");
        return {
          image: element.getBoundingClientRect().toJSON(),
          copy: copy.getBoundingClientRect().toJSON(),
          position: getComputedStyle(element).objectPosition,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      assert.ok(geometry.image.height >= 136, `${id} motif at ${width}px`);
      assert.ok(geometry.image.bottom < geometry.copy.top, `${id} artwork and copy collide at ${width}px`);
      assert.equal(geometry.position, "100% 50%");
      assert.equal(geometry.overflow, false);
    }
    await page.setViewportSize({ width: 1025, height: 890 });
  }

  await page.emulateMedia({ forcedColors: "active" });
  const hero = page.locator(".faction-article-hero");
  assert.equal(await hero.evaluate((element) => getComputedStyle(element, "::before").display), "none");
  assert.equal(await hero.locator("figure").evaluate((element) => getComputedStyle(element).position), "static");
  assert.deepEqual(failures, []);
});

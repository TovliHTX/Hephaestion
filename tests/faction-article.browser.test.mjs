import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { authorURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

const samples = [
  ["mistmere-capital", "Mistmere", "mistmere"],
  ["vaelen-stormward", "Vaelen Stormward", "mistmere"],
  ["pella", "Pella", "pella"],
  ["saint-lysander", "Saint Lysander", "pella"],
  ["valdris-capital", "Valdris", "valdris"],
  ["ilyas-fenmar", "Ilyas Fenmar", "valdris"],
  ["thornspire-keep", "Thornspire Keep", "thornmark"],
  ["aldric-redhand", "Aldric Redhand", "thornmark"],
  ["city-of-acadia", "City of Acadia", "acadia"],
  ["caelen-valdrassis", "Caelen Valdrassis", "acadia"],
  ["hall-of-exchanges", "Hall of Exchanges", "wraithtown"],
  ["helena-valdris", "Helena Valdris", "wraithtown"],
  ["port-miraleth", "Port Miraleth", "solmarine"],
  ["nura-wind-rider", "Nura Wind-Rider", "solmarine"],
  ["karak-karandrim", "Karak Karandrim", "karaz"],
  ["torin-the-first-king", "Torin the First King", "karaz"],
];
const articleUrl = (id, base = readerURL) => new URL("#article/" + id, base).href;

test("the sixteen illustrated faction samples preserve the native article and isolate their reader palette", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  const failures = watchOffline(page);
  const root = page.locator("html");
  const theme = page.getByRole("switch", { name: "Dark theme" });
  const artwork = new Map();
  for (const faction of new Set(samples.map(([, , faction]) => faction))) {
    const filename = faction === "pella" ? "pellaspont" : faction;
    artwork.set(faction, await readFile(new URL(`../src/artwork/${filename}.png`, import.meta.url)));
  }

  for (const [id, expectedTitle, faction] of samples) {
    await page.goto(articleUrl(id));
    const title = page.getByRole("heading", { name: expectedTitle, exact: true, level: 1 });
    await title.waitFor();
    assert.equal(await root.getAttribute("data-palette"), "article-" + faction);
    assert.match(await page.locator(".faction-article-copy .eyebrow").textContent(), /\bSample\b/);
    const art = page.locator(".faction-article-art img");
    assert.deepEqual(await art.evaluate((image) => image.decode().then(() => [image.naturalWidth, image.naturalHeight])), [1728, 480]);
    const source = await art.getAttribute("src");
    assert.match(source, /^data:image\/png;base64,/);
    assert.ok(Buffer.from(source.split(",", 2)[1], "base64").equals(artwork.get(faction)), id + " uses its faction artwork");
    assert.ok((await art.getAttribute("alt")).trim());
    assert.equal(await page.locator(".faction-article").getAttribute("aria-labelledby"), await title.getAttribute("id"));
    assert.ok(await page.locator(".article-outline [data-article-section]").count() >= 6);
    assert.ok(await page.locator(".article-infobox dl > div").count() >= 4);
    assert.ok(await page.locator('.article-body a[href^="#article/"]').count() > 0);
    assert.equal(await page.locator('.faction-article a[href^="http"], .article-mini-map .map-placeholder').count(), 0);

    const headerColor = () => page.locator(".site-header").evaluate((header) => getComputedStyle(header).backgroundColor);
    assert.equal(await root.getAttribute("data-theme"), "paper");
    const lightHeader = await headerColor();
    await theme.press("Space");
    assert.equal(await root.getAttribute("data-theme"), "ink");
    assert.equal(await root.getAttribute("data-palette"), "article-" + faction);
    assert.notEqual(await headerColor(), lightHeader, id + " applies its dark palette to the header");
    await theme.press("Space");
  }

  await theme.press("Space");
  await page.getByRole("navigation", { name: "Article breadcrumb" }).getByRole("link", { name: "World Codex" }).click();
  assert.equal(await root.getAttribute("data-palette"), null);
  assert.equal(await root.getAttribute("data-theme"), "ink");
  await page.goBack();
  await page.locator(".faction-article").waitFor();
  assert.equal(await root.getAttribute("data-palette"), "article-karaz");
  await page.goto(articleUrl("sample-region"));
  await page.getByRole("heading", { name: "Sample Survey Region", exact: true, level: 1 }).waitFor();
  assert.equal(await root.getAttribute("data-palette"), null);
  assert.equal(await page.locator(".faction-article").count(), 0);

  await page.goto(authorURL);
  assert.equal(await root.getAttribute("data-palette"), null);
  assert.equal(await page.locator(".faction-article").count(), 0);
  assert.deepEqual(failures, []);
});

test("faction art keeps desktop focal points, blends above narrow copy, and yields to forced colors", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 1025, height: 890 } });
  const failures = watchOffline(page);

  const framing = [
    ["vaelen-stormward", 82, 82, .93, .60], ["saint-lysander", 71, 71, .93, .60], ["ilyas-fenmar", 74, 74, .93, .60],
    ["aldric-redhand", 100, 76, .87, .60], ["caelen-valdrassis", 100, 79, .87, .60],
    ["helena-valdris", 80, 78, .80, .56], ["nura-wind-rider", 100, 78, .87, .60], ["torin-the-first-king", 100, 79, .87, .60],
  ];
  const hero = page.locator(".faction-article-hero");
  const image = hero.locator("img");
  for (const [id, compactFocus, wideFocus, shade, protectedWidth] of framing) {
    await page.goto(articleUrl(id));
    await image.waitFor();
    for (const [width, focus] of [[1025, compactFocus], [1440, wideFocus]]) {
      await page.setViewportSize({ width, height: 890 });
      assert.equal(await image.evaluate((element) => getComputedStyle(element).objectPosition), `${focus}% 50%`);
      const treatment = await hero.evaluate((element) => ({
        scrim: getComputedStyle(element, "::before").backgroundImage,
        width: element.clientWidth,
        textEdge: Math.max(...Array.from(element.querySelectorAll(".eyebrow, h1, .article-summary"), (node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return Math.max(...Array.from(range.getClientRects(), ({ right }) => right));
        })) - element.getBoundingClientRect().left,
      }));
      assert.ok(treatment.scrim.includes(` ${shade}) ${Math.round(protectedWidth * 100)}%`), id + " uses its desktop scrim");
      assert.ok(treatment.textEdge < treatment.width * protectedWidth, id + " keeps copy inside its scrim");
    }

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
  for (const id of ["vaelen-stormward", "hall-of-exchanges"]) {
    await page.goto(articleUrl(id));
    await image.waitFor();
    assert.equal(await hero.evaluate((element) => getComputedStyle(element, "::before").display), "none");
    assert.equal(await hero.locator("figure").evaluate((element) => getComputedStyle(element).position), "static");
  }
  assert.deepEqual(failures, []);
});

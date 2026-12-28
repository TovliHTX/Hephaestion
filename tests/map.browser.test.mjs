import assert from "node:assert/strict";
import { test } from "node:test";
import { authorURL, demoURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

const siteA = "Sample Site A";
const siteB = "Sample Site B";

async function offlinePage(t, browser, overrides = {}) {
  const context = await browser.newContext({ offline: true, viewport: { width: 1120, height: 780 }, ...overrides });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const problems = watchOffline(page);
  t.after(async () => {
    await context.close();
    assert.deepEqual(problems, [], "The offline page must not make HTTP(S) requests or report browser errors");
  });
  return page;
}

function pin(page, articleId) {
  return page.locator(`[data-map-pin="${articleId}"]`).first();
}

function card(page, state) {
  return page.locator(`[data-map-lore-card]${state ? `[data-state="${state}"]` : ""}`);
}

async function cardNamed(page, state, name) {
  await card(page, state).getByRole("heading", { name, exact: true }).waitFor();
}

async function pressTabTo(page, target) {
  for (let index = 0; index < 40; index++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => document.activeElement === element)) return;
  }
  assert.fail("The map control was not reached by keyboard Tab");
}

async function assertNoHorizontalOverflow(page) {
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  assert.ok(dimensions.scroll <= dimensions.width, `Unexpected horizontal overflow at ${dimensions.width}px`);
}

test("offline map reader navigation and article media", { timeout: 45000 }, async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());

  await t.test("homepages use one map link with decorative pins and no previews", async (t) => {
    const page = await offlinePage(t, browser);
    for (const url of [readerURL, authorURL, demoURL]) {
      await page.goto(url);
      const widget = page.getByRole("link", { name: "Map", exact: true });
      await widget.waitFor();
      assert.equal(await widget.count(), 1, "Only the whole homepage map widget links to the map");
      assert.equal(await widget.getAttribute("href"), "#map");
      assert.equal(await widget.locator("a, [data-map-pin]").count(), 0, "A homepage widget has no interactive pins");

      const decorativePin = widget.locator(".map-pin").first();
      assert.equal(await decorativePin.getAttribute("aria-hidden"), "true");
      await widget.locator(".map-image").hover();
      const animation = await widget.getByRole("heading", { name: "Map", exact: true })
        .evaluate((heading) => getComputedStyle(heading).animationName);
      assert.equal(animation, "search-sweep", "Hovering the graphic should glow the widget heading");
      assert.equal(await card(page).count(), 0, "Homepage imagery never opens a lore card");

      await widget.click();
      await page.waitForURL((current) => current.hash === "#map");
      await page.getByRole("heading", { name: "Map", exact: true }).waitFor();
    }
  });

  await t.test("brief hover dismisses, dwell latches, and hovering another pin starts a new preview", async (t) => {
    const page = await offlinePage(t, browser);
    await page.goto(new URL("#map", demoURL).href);
    const first = pin(page, "sample-site-a");
    const second = pin(page, "sample-site-b");

    await first.hover();
    await cardNamed(page, "pending", siteA);
    await card(page, "pending").locator("[data-map-lore-progress]").waitFor();
    await page.mouse.move(5, 5);
    await card(page).waitFor({ state: "detached" });

    await first.hover();
    await cardNamed(page, "latched", siteA);
    await page.mouse.move(5, 5);
    // Allow the short pointer-leave grace period to expire before checking it stays latched.
    await page.waitForTimeout(250);
    await cardNamed(page, "latched", siteA);

    await second.hover();
    await cardNamed(page, "pending", siteB);
    await card(page, "pending").locator("[data-map-lore-progress]").waitFor();
    await cardNamed(page, "latched", siteB);
    await card(page).getByRole("button", { name: "Close map preview" }).click();
    await card(page).waitFor({ state: "detached" });
  });

  await t.test("a location opens its pane and article, whose miniature restores the exact marker", async (t) => {
    const page = await offlinePage(t, browser);
    await page.goto(new URL("#map", demoURL).href);
    const marker = pin(page, "sample-site-a");
    const markerHash = await marker.getAttribute("href");
    const index = await marker.getAttribute("data-map-pin-index");
    assert.match(markerHash, /^#map\?location=sample-site-a&pin=\d+$/);
    assert.equal(new URLSearchParams(markerHash.split("?")[1]).get("pin"), index);
    const pane = page.locator("[data-map-pane]");
    const articleLink = pane.getByRole("link", { name: siteA, exact: true });

    await marker.click();
    await page.waitForURL((current) => current.hash === markerHash);
    await articleLink.waitFor();
    await cardNamed(page, "latched", siteA);
    assert.equal(await marker.getAttribute("aria-current"), "location");
    const paneStyle = await pane.evaluate((element) => {
      const style = getComputedStyle(element);
      return { border: style.borderTopStyle, background: style.backgroundColor };
    });
    assert.deepEqual(paneStyle, { border: "none", background: "rgba(0, 0, 0, 0)" }, "The location pane is open text");
    await articleLink.hover();
    const titleStyle = await articleLink.evaluate((element) => {
      const style = getComputedStyle(element);
      return { animation: style.animationName, decoration: style.textDecorationLine };
    });
    assert.deepEqual(titleStyle, { animation: "title-glow", decoration: "none" }, "The location name glows on hover");
    const articleHash = `#article/sample-site-a?pin=${index}`;
    assert.equal(await articleLink.getAttribute("href"), articleHash);

    await articleLink.click();
    await page.waitForURL((current) => current.hash === articleHash);
    await page.getByRole("heading", { name: siteA, exact: true }).waitFor();
    const miniMap = page.getByRole("link", { name: `View ${siteA} on the map`, exact: true });
    assert.equal(await miniMap.getAttribute("href"), markerHash);
    assert.equal(await miniMap.locator(".map-pin").count(), 1);
    await miniMap.click();
    await page.waitForURL((current) => current.hash === markerHash);
    await articleLink.waitFor();
    await cardNamed(page, "latched", siteA);
    assert.equal(await marker.getAttribute("aria-current"), "location");

    await page.goBack();
    await page.waitForURL((current) => current.hash === articleHash);
    await page.goBack();
    await page.waitForURL((current) => current.hash === markerHash);
    await articleLink.waitFor();
    await cardNamed(page, "latched", siteA);
  });

  await t.test("map selection works by keyboard and touch on a narrow viewport", async (t) => {
    const viewport = { width: 360, height: 740 };
    const keyboard = await offlinePage(t, browser, { viewport, reducedMotion: "reduce" });
    await keyboard.goto(new URL("#map", demoURL).href);
    const keyboardPin = pin(keyboard, "sample-site-a");
    await pressTabTo(keyboard, keyboardPin);
    await cardNamed(keyboard, "pending", siteA);
    const progressAnimation = await card(keyboard, "pending").locator("[data-map-lore-progress] span")
      .evaluate((bar) => getComputedStyle(bar).animationName);
    assert.equal(progressAnimation, "none", "Reduced motion suppresses the dwell animation");
    await keyboard.keyboard.press("Enter");
    const selected = keyboard.locator("[data-map-pane]").getByRole("link", { name: siteA, exact: true });
    await selected.waitFor();
    assert.equal(await selected.evaluate((element) => element === document.activeElement), true);
    await assertNoHorizontalOverflow(keyboard);
    await keyboard.keyboard.press("Enter");
    await keyboard.getByRole("heading", { name: siteA, exact: true }).waitFor();
    await assertNoHorizontalOverflow(keyboard);

    const touch = await offlinePage(t, browser, { viewport, hasTouch: true, isMobile: true });
    await touch.goto(new URL("#map", demoURL).href);
    await pin(touch, "sample-site-b").tap();
    const selectedByTouch = touch.locator("[data-map-pane]").getByRole("link", { name: siteB, exact: true });
    await selectedByTouch.waitFor();
    await cardNamed(touch, "latched", siteB);
    await assertNoHorizontalOverflow(touch);
    await selectedByTouch.tap();
    await touch.getByRole("heading", { name: siteB, exact: true }).waitFor();
    await assertNoHorizontalOverflow(touch);
  });

  await t.test("the article renders its GIF as an autoplaying image with an infinite loop", async (t) => {
    const page = await offlinePage(t, browser);
    await page.goto(new URL("#article/sample-site-b", demoURL).href);
    const image = page.locator(".article-infobox img[src^='data:image/gif;']");
    await image.waitFor();
    assert.ok(await image.evaluate((element) => element.decode().then(() => element.naturalWidth)));
    assert.equal(await page.getByRole("button", { name: /(?:play|stop) gif/i }).count(), 0);
    const source = await image.getAttribute("src");
    const bytes = Buffer.from(source.split(",", 2)[1], "base64");
    const loopBlock = Buffer.from("\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00", "latin1");
    assert.ok(bytes.includes(loopBlock), "The native image must carry a zero-count GIF loop extension");
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { authorURL, demoURL, openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";
import { populatedReaderURL } from "./populated-reader.mjs";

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

test("offline map reader navigation and article media", { timeout: 75000 }, async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());

  await t.test("homepages use one map link with decorative pins and unfold the full map", async (t) => {
    const page = await offlinePage(t, browser);
    const frame = page.locator(".map-reader > .map-frame");
    const unfold = () => frame.evaluate((element) => getComputedStyle(element).animationName);
    const populated = await populatedReaderURL(t);
    for (const url of [readerURL, populated, authorURL, demoURL]) {
      await page.goto(url);
      const widget = page.getByRole("link", { name: "Map", exact: true });
      await widget.waitFor();
      assert.equal(await widget.count(), 1, "Only the whole homepage map widget links to the map");
      assert.equal(await widget.getAttribute("href"), "#map");
      assert.equal(await widget.locator("a, [data-map-pin]").count(), 0, "A homepage widget has no interactive pins");

      if (url !== readerURL) {
        const decorativePin = widget.locator(".map-pin").first();
        assert.equal(await decorativePin.getAttribute("aria-hidden"), "true");
      }
      await widget.locator(".map-image").hover();
      const animation = await widget.getByRole("heading", { name: "Map", exact: true })
        .evaluate((heading) => getComputedStyle(heading).animationName);
      assert.equal(animation, "search-sweep", "Hovering the graphic should glow the widget heading");
      assert.equal(await card(page).count(), 0, "Homepage imagery never opens a lore card");

      await widget.click();
      await page.waitForURL((current) => current.hash === "#map");
      await page.getByRole("heading", { name: "Map", exact: true }).waitFor();
      const motion = await frame.evaluate((element) => ({
        name: getComputedStyle(element).animationName,
        duration: getComputedStyle(element).animationDuration,
        crease: getComputedStyle(element, "::after").animationName,
        creaseHitTest: getComputedStyle(element, "::after").pointerEvents,
      }));
      if (url === authorURL) {
        assert.equal(motion.name, "map-unfold");
        assert.equal(motion.duration, "0.31s");
        assert.equal(motion.crease, "none");
      } else {
        assert.deepEqual(motion, {
          name: "map-paper-unfold", duration: "0.54s", crease: "map-paper-crease", creaseHitTest: "none",
        });
      }
      assert.equal(await page.getByRole("region", { name: "Map viewport" }).count(), 1);
      assert.equal(await page.getByRole("region", { name: "Map viewport" }).evaluate((map) => map.tabIndex), 0);
    }
    await page.goBack();
    await page.goForward();
    assert.equal(await unfold(), "none", "Forward restores the map without replaying the widget entrance");

    await page.reload();
    assert.equal(await unfold(), "none", "A direct map URL has no entrance animation");
  });

  await t.test("the reader opens the map without folding motion when motion or forced colors are restricted", async (t) => {
    for (const preference of [{ reducedMotion: "reduce" }, { forcedColors: "active" }]) {
      const page = await offlinePage(t, browser, preference);
      await page.goto(readerURL);
      await page.getByRole("link", { name: "Map", exact: true }).click();
      await page.waitForURL((url) => url.hash === "#map");
      const frame = page.locator(".map-reader > .map-frame");
      assert.equal(await frame.evaluate((element) => getComputedStyle(element).animationName), "none");
      assert.equal(await frame.evaluate((element) => getComputedStyle(element, "::after").content), "none");
      assert.equal(await page.getByRole("region", { name: "Map viewport" }).evaluate((map) => map.tabIndex), 0);
    }
  });

  await t.test("a short reader opens the map in view without scrolling", async (t) => {
    const page = await offlinePage(t, browser, { viewport: { width: 320, height: 480 }, reducedMotion: "no-preference" });
    await page.goto(readerURL);
    await page.getByRole("link", { name: "Map", exact: true }).press("Enter");
    await page.waitForURL((url) => url.hash === "#map");
    const frame = page.locator(".map-reader > .map-frame");
    await frame.and(page.locator(".map-unfold")).waitFor();
    assert.equal(await frame.evaluate((element) => element.getBoundingClientRect().top < innerHeight), true);
    assert.equal(await page.getByRole("region", { name: "Map viewport" }).evaluate((map) => map.tabIndex), 0);
    assert.equal(await page.evaluate(() => window.scrollY), 0);

    await page.goBack();
    await page.goForward();
    assert.equal(await frame.evaluate((element) => getComputedStyle(element).animationName), "none");
  });

  await t.test("a settled reader map has the same pin groups after unfolding and direct entry", async (t) => {
    const page = await offlinePage(t, browser, { viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
    const frame = page.locator(".map-reader > .map-frame");
    const grouping = () => frame.evaluate(async (element) => {
      await element.querySelector("img").decode();
      const unfold = element.getAnimations().find((animation) => animation.animationName === "map-paper-unfold");
      if (unfold) await unfold.finished;
      await new Promise(requestAnimationFrame);
      return {
        clusters: [...element.querySelectorAll("[data-map-cluster]")].map((pin) => pin.getAttribute("aria-label")).sort(),
        individuals: [...element.querySelectorAll("[data-map-pin]:not([hidden])")].map((pin) => pin.dataset.mapPinIndex).sort(),
      };
    });

    await page.goto(await populatedReaderURL(t));
    await page.getByRole("link", { name: "Map", exact: true }).click();
    await frame.and(page.locator(".map-unfold")).waitFor();
    const unfoldingEntry = await grouping();

    await page.reload();
    assert.equal(await frame.evaluate((element) => getComputedStyle(element).animationName), "none");
    const directEntry = await grouping();
    assert.ok(directEntry.clusters.length > 1 && directEntry.individuals.length > 0);
    assert.deepEqual(unfoldingEntry, directEntry);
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
    assert.equal(await card(page).count(), 0);
    assert.equal(await marker.getAttribute("aria-current"), "location");
    const paneStyle = await pane.evaluate((element) => {
      const style = getComputedStyle(element);
      return { border: style.borderInlineEndStyle, background: style.backgroundColor };
    });
    assert.equal(paneStyle.border, "solid");
    assert.notEqual(paneStyle.background, "rgba(0, 0, 0, 0)", "The overlay is legible over the terrain");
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
    assert.equal(await card(page).count(), 0);
    assert.equal(await marker.getAttribute("aria-current"), "location");

    await page.goBack();
    await page.waitForURL((current) => current.hash === articleHash);
    await page.goBack();
    await page.waitForURL((current) => current.hash === markerHash);
    await articleLink.waitFor();
    assert.equal(await card(page).count(), 0);
  });

  await t.test("map selection works by keyboard and touch on a narrow viewport", async (t) => {
    const viewport = { width: 360, height: 740 };
    const keyboard = await offlinePage(t, browser, { viewport, reducedMotion: "reduce" });
    await keyboard.goto(demoURL);
    await keyboard.getByRole("link", { name: "Map", exact: true }).press("Enter");
    const frame = keyboard.locator(".map-reader > .map-frame");
    assert.equal(await frame.evaluate((element) => getComputedStyle(element).animationName), "none");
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
    assert.equal(await card(keyboard).count(), 0);
    await assertNoHorizontalOverflow(keyboard);
    await keyboard.keyboard.press("Enter");
    await keyboard.getByRole("heading", { name: siteA, exact: true }).waitFor();
    await assertNoHorizontalOverflow(keyboard);

    const touch = await offlinePage(t, browser, { viewport, hasTouch: true, isMobile: true });
    await touch.goto(new URL("#map", demoURL).href);
    await pin(touch, "sample-site-b").tap();
    const selectedByTouch = touch.locator("[data-map-pane]").getByRole("link", { name: siteB, exact: true });
    await selectedByTouch.waitFor();
    assert.equal(await card(touch).count(), 0);
    await assertNoHorizontalOverflow(touch);
    await selectedByTouch.tap();
    await touch.getByRole("heading", { name: siteB, exact: true }).waitFor();
    await assertNoHorizontalOverflow(touch);
  });

  await t.test("reader GIFs autoplay with controls and start still with reduced motion", async (t) => {
    const page = await offlinePage(t, browser);
    await page.goto(new URL("#article/sample-site-b", demoURL).href);
    const figure = page.locator(".article-infobox .media-figure");
    const image = figure.locator("img[src^='data:image/gif;']");
    await image.waitFor();
    assert.ok(await image.evaluate((element) => element.decode().then(() => element.naturalWidth)));
    const animation = await image.getAttribute("src");
    const still = await figure.locator("source").getAttribute("srcset");
    assert.notEqual(still, animation);
    const waitForSource = (locator, source) => locator.evaluate((element, expected) =>
      element.decode().then(() => element.currentSrc === expected), source);
    assert.equal(await waitForSource(image, animation), true);
    const bytes = Buffer.from(animation.split(",", 2)[1], "base64");
    const loopBlock = Buffer.from("\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00", "latin1");
    assert.ok(bytes.includes(loopBlock), "The native image must carry a zero-count GIF loop extension");

    await figure.getByRole("button", { name: "Stop GIF" }).press("Space");
    const play = figure.getByRole("button", { name: "Play GIF" });
    assert.equal(await play.evaluate((element) => document.activeElement === element), true);
    assert.equal(await waitForSource(image, still), true);
    await play.press("Enter");
    assert.equal(await waitForSource(image, animation), true);

    const reduced = await offlinePage(t, browser, { reducedMotion: "reduce", viewport: { width: 320, height: 680 } });
    await reduced.goto(new URL("#article/sample-site-b", demoURL).href);
    const reducedFigure = reduced.locator(".article-infobox .media-figure");
    const reducedImage = reducedFigure.locator("img");
    await reducedImage.waitFor();
    assert.equal(await waitForSource(reducedImage, still), true);
    await reducedFigure.getByRole("button", { name: "Play GIF" }).press("Enter");
    assert.equal(await waitForSource(reducedImage, animation), true);
    await assertNoHorizontalOverflow(reduced);
  });
});

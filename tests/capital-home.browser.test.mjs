import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

const capitals = ["mistmere", "pella", "valdris", "karandrim", "miraleth", "acadia", "wraithtown", "thornspire"];
const sceneCanvas = ".home-intro .study-scene";

async function assertCapital(page, key) {
  await page.locator(sceneCanvas).waitFor();
  assert.equal(await page.locator("html").getAttribute("data-palette"), "home-" + key);
  assert.equal(await page.locator(sceneCanvas).count(), 1);
}

async function readerPage(browser, options) {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1100, height: 720 },
    ...options,
  });
  const errors = watchOffline(page);
  return { page, errors };
}

test("all eight homepage scenes are available offline without headings or controls of their own", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  for (const [index, key] of capitals.entries()) {
    const { page, errors } = await readerPage(browser, { reducedMotion: "reduce" });
    await page.addInitScript((random) => { Math.random = () => random; }, (index + .5) / capitals.length);
    await page.goto(readerURL);
    await assertCapital(page, key);
    const canvas = page.locator(sceneCanvas);
    assert.deepEqual(await canvas.evaluate((element) => [element.width, element.height]), [576, 160]);
    assert.equal(await canvas.getAttribute("aria-hidden"), "true");
    const hero = page.locator(".home-intro");
    assert.equal(await hero.locator("button, select, .capital-controls, .capital-caption").count(), 0);
    assert.deepEqual(await hero.locator(".study-hero-copy > *").evaluateAll((children) =>
      children.map((child) => child.tagName),
    ), ["H1", "P"]);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test("the capital changes on a new visit and reload while reader interactions keep it in place", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const { page, errors } = await readerPage(browser, { reducedMotion: "reduce" });
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto(readerURL);
  await assertCapital(page, "mistmere");
  const intro = page.locator(".home-intro .intro-copy");
  const originalIntro = await intro.textContent();
  const mark = page.locator(".brand .study-glyph");
  const lightGlyph = await mark.getAttribute("src");
  const canvas = page.locator(sceneCanvas);
  const startingFrame = await canvas.evaluate((element) => element.toDataURL());

  await page.getByRole("switch", { name: "Dark theme" }).click();
  assert.notEqual(await mark.getAttribute("src"), lightGlyph);
  assert.equal(await canvas.evaluate((element) => element.toDataURL()), startingFrame);
  const category = page.getByRole("button", { name: "Location", exact: true });
  await category.click();
  await page.getByRole("searchbox").fill("Beacon");
  await assertCapital(page, "mistmere");
  assert.equal(await intro.textContent(), originalIntro);
  assert.equal(await category.getAttribute("aria-expanded"), "true");

  const site = page.locator("#codex-category-content").getByRole("link", { name: "Sample Site A", exact: true });
  await site.click();
  await page.getByRole("heading", { name: "Sample Site A", exact: true }).waitFor();
  assert.doesNotMatch(await page.locator("html").getAttribute("data-palette") ?? "", /^home-/);
  assert.equal(await canvas.count(), 0);
  assert.equal(await mark.count(), 0);

  await page.goBack();
  await assertCapital(page, "pella");
  assert.equal(await category.getAttribute("aria-expanded"), "true");
  assert.equal(await page.getByRole("searchbox").inputValue(), "Beacon");
  assert.equal(await intro.textContent(), originalIntro);
  assert.equal(await mark.count(), 1);

  await page.reload();
  await assertCapital(page, "mistmere");
  assert.deepEqual(errors, []);
});

test("capital visits avoid repeats within the reader when tab storage is inaccessible", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const { page, errors } = await readerPage(browser, { reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Math.random = () => 0;
    Object.defineProperty(window, "sessionStorage", {
      get() { throw new DOMException("Storage blocked", "SecurityError"); },
    });
  });
  await page.goto(readerURL);
  await assertCapital(page, "mistmere");
  await page.getByRole("link", { name: "Full timeline" }).click();
  await page.getByRole("heading", { name: "The Book of Time", exact: true }).waitFor();
  await page.goBack();
  await assertCapital(page, "pella");
  await page.getByRole("link", { name: "Map", exact: true }).click();
  await page.getByRole("heading", { name: "Map", exact: true }).waitFor();
  await page.goBack();
  await assertCapital(page, "mistmere");
  assert.deepEqual(errors, []);
});

test("the homepage animation loops automatically and respects page visibility and reduced motion", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const { page, errors } = await readerPage(browser, { reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    Math.random = () => 0;
    const timers = new Map();
    const nativeSet = window.setInterval.bind(window);
    const nativeClear = window.clearInterval.bind(window);
    let nextId = -1;
    let hidden = false;
    window.setInterval = (handler, interval, ...args) => {
      if (interval !== 1000 / 12) return nativeSet(handler, interval, ...args);
      timers.set(nextId, handler);
      return nextId--;
    };
    window.clearInterval = (id) => {
      if (id < 0) timers.delete(id);
      else nativeClear(id);
    };
    Object.defineProperty(document, "hidden", { get: () => hidden });
    window.capitalMotionTest = {
      timerCount: () => timers.size,
      stepFrames(count) {
        for (const draw of timers.values()) {
          for (let frame = 0; frame < count; frame++) draw();
        }
      },
      setHidden(next) {
        hidden = next;
        document.dispatchEvent(new Event("visibilitychange"));
      },
    };
  });
  await page.goto(readerURL);
  await assertCapital(page, "mistmere");

  const canvas = page.locator(sceneCanvas);
  const frame = () => canvas.evaluate((element) => element.toDataURL());
  const timerCount = (count) => page.waitForFunction((expected) => window.capitalMotionTest.timerCount() === expected, count);
  const step = (count) => page.evaluate((frames) => window.capitalMotionTest.stepFrames(frames), count);
  await timerCount(1);
  const still = await frame();
  await step(3);
  const moving = await frame();
  assert.notEqual(moving, still);
  await step(93);
  assert.equal(await frame(), still);
  await step(96);
  assert.equal(await frame(), still);
  await step(3);
  assert.equal(await frame(), moving);

  await page.evaluate(() => window.capitalMotionTest.setHidden(true));
  await timerCount(0);
  await step(3);
  assert.equal(await frame(), moving);
  await page.evaluate(() => window.capitalMotionTest.setHidden(false));
  await timerCount(1);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForFunction(() => document.querySelector(".home-intro").getBoundingClientRect().bottom < 0);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  await timerCount(1);
  await step(3);
  const scrolledFrame = await frame();
  assert.notEqual(scrolledFrame, moving);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await timerCount(0);
  await step(3);
  assert.equal(await frame(), scrolledFrame);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await timerCount(1);
  await step(3);
  assert.notEqual(await frame(), scrolledFrame);

  await page.getByRole("link", { name: "Full timeline" }).click();
  await page.getByRole("heading", { name: "The Book of Time", exact: true }).waitFor();
  await timerCount(0);
  await page.goBack();
  await assertCapital(page, "pella");
  await timerCount(1);
  assert.deepEqual(errors, []);
});

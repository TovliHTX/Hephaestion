import assert from "node:assert/strict";
import { test } from "node:test";
import { openBrowser, watchOffline } from "./browser-helpers.mjs";

const reader = new URL("../releases/v0.3b/Hephastion.html", import.meta.url);
const viewport = (page) => page.getByRole("region", { name: "Map viewport" });
const card = (page) => page.locator("[data-map-lore-card]");
const marker = (page, id) => viewport(page).locator(`[data-map-pin="${id}"]`);
const title = (page, id) => marker(page, id).locator(".mistmere-map-name");

async function withPage(t, width, height) {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height }, offline: true });
  const errors = watchOffline(page);
  t.after(() => assert.deepEqual(errors, []));
  page.setDefaultTimeout(8000);
  return page;
}

async function settle(page) {
  await page.waitForFunction(() => {
    const stage = document.querySelector(".map-stage");
    if (!stage) return false;
    const scale = Number(stage.style.getPropertyValue("--map-scale")) || 1;
    return Math.abs(scale * 100 - parseInt(document.querySelector("[data-map-zoom-status]").textContent, 10)) < .05;
  });
}

async function wheelAndSettle(page, delta) {
  const readout = page.locator("[data-map-zoom-status]");
  const previous = await readout.textContent();
  await page.mouse.wheel(0, delta);
  await page.waitForFunction((previous) => document.querySelector("[data-map-zoom-status]").textContent !== previous, previous);
  await settle(page);
}

async function aim(page, id, { edge = "right", fitThreshold = false } = {}) {
  const point = await title(page, id).evaluate(async (name, { edge, fitThreshold }) => {
    const view = name.closest(".map-viewport");
    const scene = view.getBoundingClientRect();
    if (fitThreshold) {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      view.scrollLeft += name.getBoundingClientRect().right - (scene.right - 13 - 17 * rem);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    const bounds = name.getBoundingClientRect();
    const candidates = [];
    for (let x = Math.max(Math.ceil(bounds.left), scene.left + 3); x < Math.min(bounds.right, scene.right - 3); x++) {
      for (let y = Math.max(Math.ceil(bounds.top), scene.top + 3); y < Math.min(bounds.bottom, scene.bottom - 3); y++) {
        if (document.elementFromPoint(x, y)?.closest("text") === name) candidates.push({ x, y });
      }
    }
    return candidates.sort((a, b) => edge === "left" ? a.x - b.x : b.x - a.x)[0];
  }, { edge, fitThreshold });
  assert.ok(point, `${id} has a hittable glyph at ${edge}`);
  await page.mouse.move(point.x, point.y);
  return point;
}

async function startFrames(page, id, point) {
  await page.evaluate(({ id, point }) => {
    const name = document.querySelector(`[data-map-pin="${id}"] .mistmere-map-name`);
    const original = document.querySelector("[data-map-lore-card]");
    const frames = [];
    window.stopHoverSample = () => { cancelAnimationFrame(frame); return frames; };
    let frame = requestAnimationFrame(function sample() {
      const glyph = name.getBoundingClientRect();
      const preview = document.querySelector("[data-map-lore-card]");
      const panel = preview?.getBoundingClientRect();
      let side;
      if (panel?.left >= glyph.right + 2) side = "right";
      else if (panel?.right <= glyph.left - 2) side = "left";
      else if (panel?.top >= glyph.bottom + 2) side = "below";
      else if (panel?.bottom <= glyph.top - 2) side = "above";
      frames.push({
        same: preview === original, side, state: preview?.dataset.state,
        relative: panel ? [panel.x - glyph.x, panel.y - glyph.y] : null,
        coversPointer: preview?.contains(document.elementFromPoint(point.x, point.y)),
      });
      frame = requestAnimationFrame(sample);
    });
  }, { id, point });
}

function assertSteady(frames) {
  assert.ok(frames.length > 12, "Sampled real animation frames");
  assert.ok(frames.every(({ same, state }) => same && state), "The same hover card survived the wheel sequence");
  assert.ok(frames.every(({ side }) => side && side === frames[0].side), "The preview never swaps sides or overlaps its label");
  assert.ok(frames.every(({ coversPointer }) => !coversPointer), "Positioning never moves the card beneath the stationary pointer");
  const jumps = frames.slice(1).map(({ relative }, index) =>
    Math.hypot(relative[0] - frames[index].relative[0], relative[1] - frames[index].relative[1]));
  assert.ok(Math.max(...jumps) <= 5, `Relative frame jump was ${Math.max(...jumps).toFixed(1)} px`);
}

test("Mistmere hover stays anchored across wheel reversals before and after dwell", { timeout: 50000 }, async (t) => {
  const page = await withPage(t, 1280, 760);
  await page.goto(new URL("#map", reader).href);
  await viewport(page).locator("img").evaluate((image) => image.decode());
  const point = await aim(page, "mistmere-capital");
  await card(page).waitFor();
  await startFrames(page, "mistmere-capital", point);
  for (const delta of [-67, 67, -67, 67]) {
    await wheelAndSettle(page, delta);
  }
  await page.locator('[data-map-lore-card][data-state="latched"]').waitFor();
  for (const delta of [-67, 67, -67, 67]) {
    await wheelAndSettle(page, delta);
  }
  const frames = await page.evaluate(() => window.stopHoverSample());
  assert.ok(frames.some(({ state }) => state === "pending"));
  assert.ok(frames.some(({ state }) => state === "latched"));
  assertSteady(frames);
});

test("Lake Belfalas preview holds its side at the narrow viewport fit threshold", { timeout: 55000 }, async (t) => {
  const page = await withPage(t, 390, 740);
  await page.goto(new URL("#map", reader).href);
  const map = viewport(page);
  await map.locator("img").evaluate((image) => image.decode());
  const zoom = page.locator("[data-map-zoom-status]");
  while (parseInt(await zoom.textContent(), 10) < 280) await map.press("=");
  await settle(page);
  const point = await aim(page, "mis-lake-belfalas", { edge: "left", fitThreshold: true });
  await page.locator('[data-map-lore-card][data-state="latched"]').waitFor();
  await startFrames(page, "mis-lake-belfalas", point);
  for (const delta of [-72, 72, -72, 72, -72, 72, -72, 72]) {
    await wheelAndSettle(page, delta);
  }
  assertSteady(await page.evaluate(() => window.stopHoverSample()));
});

test("the preview remains reachable by keyboard after the homepage unfold", { timeout: 50000 }, async (t) => {
  const page = await withPage(t, 1280, 760);
  await page.goto(reader.href);
  const widget = page.getByRole("link", { name: "Map", exact: true });
  await widget.locator(".map-image").evaluate((image) => image.decode());
  await widget.press("Enter");
  const unfolded = page.locator(".map-reader > .map-frame.map-unfold");
  await unfolded.waitFor();
  const pin = marker(page, "mistmere-capital");
  await pin.focus();
  await card(page).waitFor();
  const close = card(page).getByRole("button", { name: "Close map preview" });
  await page.keyboard.press("Tab");
  assert.equal(await close.evaluate((button) => document.activeElement === button), true);
  await close.press("Escape");
  assert.equal(await card(page).count(), 0);
  assert.equal(await pin.evaluate((element) => document.activeElement === element), true);

  await viewport(page).focus();
  await page.mouse.move(10, 10);
  await aim(page, "mistmere-capital");
  await card(page).waitFor();
  const scene = await viewport(page).boundingBox();
  await page.mouse.move(scene.x + 20, scene.y + scene.height - 30);
  await card(page).waitFor({ state: "hidden" });
});

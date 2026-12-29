import assert from "node:assert/strict";
import test from "node:test";
import { openBrowser, readerURL, watchOffline } from "./browser-helpers.mjs";

const palettes = ["mistmere", "pella", "valdris", "karandrim", "miraleth", "acadia", "wraithtown", "thornspire"];

function luminance(value) {
  const channels = value.startsWith("#")
    ? value.slice(1).match(/.{2}/g).map((part) => parseInt(part, 16))
    : value.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(Number);
  return channels.reduce((light, channel, index) => {
    const unit = channel / 255;
    const linear = unit <= .04045 ? unit / 12.92 : ((unit + .055) / 1.055) ** 2.4;
    return light + [.2126, .7152, .0722][index] * linear;
  }, 0);
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + .05) / (dark + .05);
}

test("capital palettes retain text, search, and control contrast in Light and Dark", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  const failures = watchOffline(page);
  await page.goto(readerURL);
  await page.locator(".home-intro .study-scene").waitFor();

  // Test CSS independently of the runtime's random scene selection.
  const styles = await page.evaluate((keys) => {
    const root = document.documentElement;
    const saved = { ...root.dataset };
    const field = document.querySelector("header .global-search input");
    const search = document.querySelector("header .global-search button");
    const palettes = [];
    for (const theme of ["paper", "ink"]) {
      root.dataset.theme = theme;
      for (const key of keys) {
        root.dataset.palette = "home-" + key;
        const tokens = getComputedStyle(root);
        const property = (name) => tokens.getPropertyValue("--" + name).trim();
        const input = getComputedStyle(field);
        const button = getComputedStyle(search);
        palettes.push({
          label: key + " " + theme,
          accent: property("accent"),
          accentAlt: property("accent-alt"),
          focus: property("focus"),
          header: getComputedStyle(field.closest("header")).backgroundColor,
          surface: input.backgroundColor,
          border: input.borderTopColor,
          ink: input.color,
          placeholder: getComputedStyle(field, "::placeholder").color,
          buttonInk: button.color,
          buttonSurface: button.backgroundColor,
        });
      }
    }
    root.dataset.theme = saved.theme;
    root.dataset.palette = saved.palette;
    return palettes;
  }, palettes);

  for (const style of styles) {
    for (const [name, foreground, background, threshold] of [
      ["input text", style.ink, style.surface, 4.5],
      ["placeholder", style.placeholder, style.surface, 4.5],
      ["search button", style.buttonInk, style.buttonSurface, 4.5],
      ["widget link", style.accent, style.surface, 4.5],
      ["timeline date", style.accentAlt, style.surface, 4.5],
      ["input boundary", style.border, style.surface, 3],
      ["focus on surface", style.focus, style.surface, 3],
      ["focus against header", style.focus, style.header, 3],
    ]) {
      const ratio = contrast(foreground, background);
      assert.ok(ratio >= threshold, `${style.label}: ${name} at ${ratio.toFixed(2)}:1`);
    }
  }
  assert.deepEqual(failures, []);
});

test("the narrow capital hero preserves its copy, keyboard focus and the map’s original colors", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce", viewport: { width: 320, height: 680 } });
  const failures = watchOffline(page);
  await page.goto(readerURL);
  const hero = page.locator(".home-intro");
  const canvas = hero.locator(".study-scene");
  await canvas.waitFor();
  const setting = await page.evaluate(() => {
    const workspace = JSON.parse(document.getElementById("wiki-data").textContent);
    return { title: workspace.title, introduction: workspace.appearance.introduction };
  });
  const normalize = (value) => value.replace(/\s+/g, " ").trim();
  assert.equal(normalize(await hero.innerText()), normalize(setting.title + " " + setting.introduction));
  assert.equal(await hero.locator("button, select, .capital-controls, .capital-caption, figcaption").count(), 0);
  assert.equal(await canvas.evaluate((element) => getComputedStyle(element).position), "relative");
  await page.keyboard.press("Tab");
  const search = page.getByRole("banner").getByRole("searchbox");
  assert.ok(await search.evaluate((element) => document.activeElement === element &&
    element.matches(":focus-visible") && getComputedStyle(element).outlineStyle === "solid"));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.emulateMedia({ forcedColors: "active" });
  assert.equal(await hero.evaluate((element) => getComputedStyle(element, "::after").display), "none");
  assert.equal(await search.evaluate((element) => getComputedStyle(element).outlineStyle), "solid");
  await page.emulateMedia({ forcedColors: "none" });

  const chart = page.locator(".map-widget-link .map-image");
  for (const theme of ["Light", "Dark"]) {
    if (theme === "Dark") await page.getByRole("switch", { name: "Dark theme" }).click();
    assert.deepEqual(await chart.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.filter, style.mixBlendMode];
    }), ["none", "normal"], theme);
  }

  assert.deepEqual(failures, []);
});

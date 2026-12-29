import assert from "node:assert/strict";
import test from "node:test";
import { demoURL, openBrowser, watchOffline } from "./browser-helpers.mjs";

function contrast(first, second) {
  function luminance(rgb) {
    return rgb.match(/\d+/g).slice(0, 3).map(Number).reduce((total, channel, index) => {
      const value = channel / 255;
      const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      return total + linear * [0.2126, 0.7152, 0.0722][index];
    }, 0);
  }
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("reader layouts fit small screens and preserve keyboard focus, contrast, and reduced motion", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true, reducedMotion: "reduce", viewport: { width: 320, height: 680 },
  });
  const failures = watchOffline(page);
  await page.goto(demoURL);

  const header = page.getByRole("banner");
  const search = header.getByRole("searchbox");
  await page.keyboard.press("Tab");
  assert.equal(await search.evaluate((input) => input === document.activeElement), true);
  await search.hover();
  for (const theme of ["paper", "ink"]) {
    await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
    const styles = await search.evaluate((input) => {
      const style = getComputedStyle(input);
      return {
        text: style.color, placeholder: getComputedStyle(input, "::placeholder").color,
        surface: style.backgroundColor, border: style.borderTopColor, focus: style.outlineColor,
        outline: style.outlineStyle, hint: getComputedStyle(input.nextElementSibling).display,
      };
    });
    assert.equal(styles.outline, "solid");
    assert.equal(styles.hint, "none");
    assert.ok(contrast(styles.focus, styles.surface) >= 3, `${theme} focus contrast`);
    assert.ok(contrast(styles.border, styles.surface) >= 3, `${theme} input boundary contrast`);
    assert.ok(contrast(styles.placeholder, styles.surface) >= 4.5, `${theme} placeholder contrast`);
    assert.ok(contrast(styles.text, styles.surface) >= 4.5, `${theme} text contrast`);
  }

  const map = page.getByRole("link", { name: "Map", exact: true });
  await map.hover();
  const animation = await map.getByRole("heading").evaluate((element) => getComputedStyle(element).animationName);
  assert.equal(animation, "none");
  await page.getByRole("button", { name: "Character", exact: true }).click();
  await page.getByRole("heading", { name: "Character", exact: true }).getByRole("link").waitFor();

  async function fits() {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }

  await fits();
  for (const [route, title] of [
    ["#directory", "World Codex"],
    ["#article/sample-character", "Sample Character"],
    ["#timeline", "The Book of Time"],
    ["#map", "Map"],
  ]) {
    await page.goto(new URL(route, demoURL).href);
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    await fits();
  }
  assert.deepEqual(failures, []);
});

test("the Light and Dark switch persists, while navigation keeps clear static cues with reduced motion", async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 1100, height: 760 } });
  const failures = watchOffline(page);
  await page.goto(demoURL);

  const theme = page.getByRole("switch", { name: "Dark theme" });
  assert.equal(await theme.getAttribute("aria-checked"), "false");
  await theme.press("Space");
  assert.equal(await theme.getAttribute("aria-checked"), "true");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "ink");
  await page.reload();
  assert.equal(await theme.getAttribute("aria-checked"), "true");

  await page.getByRole("button", { name: "Character", exact: true }).click();
  const browse = page.getByRole("heading", { name: "Character", exact: true }).getByRole("link");
  await browse.hover();
  assert.equal(await browse.evaluate((link) => getComputedStyle(link).animationName), "search-sweep");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await browse.evaluate((link) => getComputedStyle(link).animationName), "none");
  assert.equal(await browse.evaluate((link) => getComputedStyle(link).textDecorationLine), "underline");
  await theme.press("Space");
  assert.equal(await theme.getAttribute("aria-checked"), "false");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "paper");
  assert.deepEqual(failures, []);
});

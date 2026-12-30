import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { openBrowser, watchOffline } from "./browser-helpers.mjs";

const reader = new URL("../releases/v0.3b/Hephastion.html", import.meta.url);
const source = JSON.parse(await readFile(new URL("../src/mistmere-map.json", import.meta.url), "utf8"));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const terrainDigest = "33295a7e9d338d788fcb9e684b93cd4dcd3bd393a39b839ae140924aa02fa8a9";

test("Alpha v0.3b uses the approved art, exact geometry, and public targets", async () => {
  const artwork = await readFile(new URL("../src/artwork/mistmere-map.webp", import.meta.url));
  const page = await readFile(reader, "utf8");
  assert.equal(hash(artwork), terrainDigest);
  assert.ok(page.includes(artwork.toString("base64")), "The release embeds the exact hill-removal raster");
  assert.equal(source.placements.length, 28);
  assert.equal(new Set(source.placements.map(({ articleId }) => articleId)).size, 28);
  assert.deepEqual(source.frame, { width: 1824, height: 1368 });
  assert.deepEqual(Object.values(source.labels).map((label) => label.curve?.station).filter(Number.isFinite).sort((a, b) => a - b),
    [74.885, 95.464, 106.472, 116.219, 303.035]);
  assert.deepEqual(source.placements.find(({ articleId }) => articleId === "mis-latchford-rise"),
    { articleId: "mis-latchford-rise", x: 844.9, y: 305.6 });
  assert.equal(source.labels["mis-latchford-rise"].offset, undefined);
  assert.equal(source.labels["mis-lake-belfalas"].overviewSize.min, .73);
  assert.equal(Object.values(source.labels).some((label) => label.ink === "forest"), false);
  assert.equal(page.includes("Export placements"), false, "The private placement editor is absent");
});

test("Mistmere map names retain reader links, artwork geometry, and zoom handoff offline", { timeout: 70000 }, async (t) => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  for (const width of [1280, 390]) {
    await t.test(`${width}px`, async () => {
      const context = await browser.newContext({
        offline: true, viewport: { width, height: 900 }, reducedMotion: "reduce", hasTouch: width === 390,
      });
      try {
        const page = await context.newPage();
        const problems = watchOffline(page);
        await page.goto(reader.href + "#map");
        const stage = page.locator("[data-mistmere-label-stage]");
        await stage.waitFor();
        const pins = stage.locator("a[data-map-pin][data-map-pin-index]");
        assert.equal(await pins.count(), 28);
        assert.equal(await pins.locator("a").count(), 0, "Art names share one canonical reader link per point");
        assert.equal(await stage.locator("textPath").count(), 5);
        assert.deepEqual(await stage.locator("img.map-image").evaluate(async (image) => {
          await image.decode();
          return [image.naturalWidth, image.naturalHeight];
        }), [3648, 2736]);
        const ids = await pins.evaluateAll((anchors) => anchors.map((anchor) => anchor.dataset.mapPin).sort());
        assert.deepEqual(ids, source.placements.map(({ articleId }) => articleId).sort());
        const latchford = stage.locator('[data-map-pin="mis-latchford-rise"] .mistmere-map-name');
        assert.equal(await latchford.getAttribute("x"), "844.9");
        assert.equal(await latchford.getAttribute("y"), "305.6");
        assert.equal(await latchford.getAttribute("text-anchor"), "middle");
        assert.equal(await latchford.getAttribute("dx"), null);
        assert.equal(await latchford.getAttribute("dy"), null);
        const curves = await stage.locator("textPath").evaluateAll((runs) => runs.map((run) => ({
          articleId: run.closest("[data-map-pin]").dataset.mapPin,
          d: document.querySelector(run.getAttribute("href")).getAttribute("d"),
          station: Number(run.getAttribute("startOffset")),
        })));
        for (const { articleId, d, station } of curves) assert.deepEqual({ d, station }, source.labels[articleId].curve);

        const styles = page.locator(".mistmere-label-styles");
        assert.equal(await styles.count(), 1);
        assert.equal(await styles.getAttribute("open"), null);
        assert.equal(await styles.locator(".mistmere-label-style-samples li").count(), 8);
        assert.equal(await styles.locator('[data-ink="forest"]').textContent(), "Forests");
        assert.equal(await stage.locator('[data-ink="forest"]').count(), 0);

        // Exercise exact zoom samples with the released renderer on the same registered article names.
        const layout = await stage.evaluate((mounted) => {
          const model = WikiMistmereMapData;
          const articles = [...mounted.querySelectorAll("[data-map-pin]")].map((pin) =>
            ({ id: pin.dataset.mapPin, title: pin.querySelector("text").textContent }));
          const testStage = document.createElement("div");
          testStage.style.cssText = "position:absolute;width:912px;height:684px;top:-710px;left:0";
          for (const { id } of articles) {
            const pin = document.createElement("a");
            pin.dataset.mapPin = id;
            pin.className = "map-pin";
            testStage.append(pin);
          }
          document.body.append(testStage);
          const render = WikiMistmereLabels.create(testStage, { pins: [...testStage.children], workspace: { articles } });
          const text = (id) => testStage.querySelector(`[data-map-pin="${id}"] .mistmere-map-name`);
          const pin = (id) => text(id).closest("[data-map-pin]");
          const alpha = (id) => Number(getComputedStyle(text(id)).opacity);
          const size = (id, scale) => parseFloat(getComputedStyle(text(id)).fontSize) * scale;
          const natural = { layer: "natural", settlements: true };
          const ward = { layer: "ward", settlements: true };
          const lake = "mis-lake-belfalas";
          const fen = "mis-fen-veloth";
          const east = "mis-eastmarch";
          const bay = "mis-bay-of-veils";
          const clocks = [ .66, .94, 1.16, 1.47 ].map((scale) => {
            render.draw({ scale, zoom: scale / .4 }, natural);
            return alpha(fen);
          });
          render.draw({ scale: .4, zoom: 1 }, natural);
          const lakeRelative = size(lake, .4) / size("mistmere-capital", .4);
          render.draw({ scale: .95, zoom: 2.375 }, natural);
          const naturalLayer = [alpha(fen), alpha(east), alpha(bay)];
          render.draw({ scale: .95, zoom: 2.375 }, ward);
          const wardLayer = [alpha(fen), alpha(east), alpha(bay)];
          render.draw({ scale: 1.5, zoom: 3.75 }, { ...natural, selectedId: fen });
          const selectedAnchor = pin(fen).querySelector(".mistmere-map-anchor").getAttribute("visibility");
          const hiddenHit = text(fen).classList.contains("mistmere-map-name-hit");
          const fadedRect = render.bounds(pin(fen));
          render.destroy();
          testStage.remove();
          return { clocks, lakeRelative, naturalLayer, wardLayer, selectedAnchor, hiddenHit, rectangle: fadedRect.toJSON(), frame: model.frame };
        });
        assert.deepEqual(layout.frame, source.frame);
        assert.ok(layout.clocks[0] === 1 && layout.clocks[1] > layout.clocks[2] && layout.clocks[2] > 0 && layout.clocks[3] === 0);
        assert.ok(Math.abs(layout.lakeRelative - .73) < .005);
        assert.ok(layout.naturalLayer[0] > 0 && layout.naturalLayer[1] === 0);
        assert.ok(layout.wardLayer[0] === 0 && layout.wardLayer[1] > 0);
        assert.equal(layout.naturalLayer[2], layout.wardLayer[2]);
        assert.equal(layout.selectedAnchor, "visible");
        assert.equal(layout.hiddenHit, false);
        assert.equal(layout.rectangle.width, 0);

        const filters = page.getByTitle("Map filters", { exact: true });
        const capital = pins.filter({ has: page.getByText("Mistmere", { exact: true }) });
        await filters.click();
        const lakeName = stage.locator('[data-map-pin="mis-lake-belfalas"] .mistmere-map-name');
        const naturalName = stage.locator('[data-map-pin="mis-fen-veloth"] .mistmere-map-name');
        await page.getByRole("radio", { name: "Wards", exact: true }).check();
        assert.equal(await naturalName.getAttribute("visibility"), "hidden");
        assert.equal(await lakeName.getAttribute("visibility"), "visible");
        const settlements = page.getByRole("checkbox", { name: "Settlements", exact: true });
        await settlements.uncheck();
        assert.equal(await capital.locator("text").getAttribute("visibility"), "hidden");
        await settlements.check();
        await page.getByRole("radio", { name: "Natural features", exact: true }).check();
        await filters.click();

        const point = await capital.locator("text").evaluate((name) => {
          const box = name.getBoundingClientRect();
          for (let y = Math.ceil(box.top); y < box.bottom; y += 1) {
            for (let x = Math.ceil(box.left); x < box.right; x += 1) {
              if (document.elementFromPoint(x, y)?.closest("text") === name) return { x, y };
            }
          }
          return null;
        });
        assert.ok(point, "A visible capital glyph can activate its canonical map link");
        if (width === 390) await page.touchscreen.tap(point.x, point.y);
        else await page.mouse.click(point.x, point.y);
        await page.waitForURL((url) => url.hash.includes("location=mistmere-capital"));
        await page.locator("[data-map-pane]").getByRole("heading", { name: "Mistmere", exact: true }).waitFor();
        assert.deepEqual(problems, []);
      } finally {
        await context.close();
      }
    });
  }
});

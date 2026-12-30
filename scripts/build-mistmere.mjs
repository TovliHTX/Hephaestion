// The published 0.3 snapshot contains the approved Codex, chronology and reader
// shell. Use it as an immutable base without access to any editorial workspaces.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Script } from "node:vm";

const root = new URL("../", import.meta.url);
const file = (path) => new URL(path, root);
const source = async (name) => (await readFile(file("src/" + name), "utf8")).replaceAll("\r\n", "\n");
const image = async (name, format) =>
  `data:image/${format};base64,${await readFile(file("src/artwork/" + name), "base64")}`;
const inline = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
const sha = (data) => createHash("sha256").update(data).digest("hex");
const prior = (await readFile(file("releases/v0.3/Hephastion.html"), "utf8")).replaceAll("\r\n", "\n");
if (sha(prior) !== "a02c43ff05725b219f139baff7484e05e87da2e183b4fa44a43a8a5562d44490") {
  throw new Error("Restore the original v0.3 release snapshot before building Mistmere.");
}

const atlas = JSON.parse(await source("mistmere-map.json"));
const { width, height } = atlas.frame;
const startData = '<script type="application/json" id="wiki-data">';
const data = JSON.parse(prior.split(startData)[1].split("</script>")[0]);
const articles = new Set(data.articles.map(({ id }) => id));
const ids = new Set();
const pins = atlas.placements.map(({ articleId, x, y }) => {
  if (!articles.has(articleId) || ids.has(articleId) || !Object.hasOwn(atlas.labels, articleId) ||
      !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > width || y < 0 || y > height) {
    throw new Error("Invalid public map placement for " + articleId);
  }
  ids.add(articleId);
  return { articleId, x: x / width, y: y / height };
});
if (width !== 1824 || height !== 1368 || ids.size !== 28 || Object.keys(atlas.labels).length !== ids.size) {
  throw new Error("Unexpected Mistmere map frame or incomplete label set.");
}
data.map = { image: await image("mistmere-map.webp", "webp"), alt: data.map.alt, pins };

const styles = (await Promise.all(["mistmere-home.css", "mistmere-labels.css", "mistmere-viewer.css"].map(source))).join("\n");
const scripts = [
  `const WikiMistmereMapData = ${inline(atlas)};`,
  await source("mistmere-labels.js"),
  await source("mistmere-viewer.js"),
  (await source("map.js")).replaceAll("/* @mistmere */ ", ""),
].join("\n\n");
const capital = [
  `const WikiMistmereHomeArtwork = ${inline(await image("mistmere-capital.png", "png"))};`,
  await source("mistmere-home-motion.js"),
  await source("mistmere-home.js"),
].join("\n\n");
if (/<\/style[\s/>]/i.test(styles) || /<\/script[\s/>]/i.test(scripts + capital)) {
  throw new Error("A reader module contains an unsafe inline closing tag.");
}

// Replace complete modules by their unique boundaries. Everything else, including
// the curated timeline exclusions and the approved article wording, stays intact.
let html = prior;
function replaceBlock(start, end, content) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from + start.length);
  if (from < 0 || to < 0 || from !== html.lastIndexOf(start)) throw new Error("Missing or ambiguous reader block " + start);
  html = html.slice(0, from) + content + html.slice(to);
}
replaceBlock(startData, "</script>", startData + inline(data));
replaceBlock("const WikiMap = (() => {", "const WikiGlance = (() => {", scripts + "\n\n");
replaceBlock("const WikiCapitalHome = (() => {", "const WikiFactionArticle = (() => {", capital + "\n\n");
// Unplaced locations still link to the overall map. Only the explicitly
// mapped articles have a location-specific URL and an individual marker.
html = html.replace("</head>", () => `<style>\n${styles}\n</style>\n</head>`)
  .replace("if (!unmarked(map)) return;", "if (!map) return;")
  .replace('[data-edition=reader] [data-map-result-pin]";',
    '[data-edition=reader] [data-map-result-pin], [data-mistmere-label-stage] [data-map-pin]";')
  .replace('<span class="brand">Alpha v0.3</span>', '<span class="brand">Alpha v0.3b</span>')
  .replace('eyebrow.textContent, "Alpha v0.3"]', 'eyebrow.textContent, "Alpha v0.3b"]');
new Script(html.split("<script>")[1].split("</script>")[0], { filename: "Hephastion.html" });

const output = file("releases/v0.3b/Hephastion.html");
if (process.argv.includes("--check")) {
  if ((await readFile(output, "utf8")).replaceAll("\r\n", "\n") !== html) {
    throw new Error("Alpha v0.3b is out of date. Run npm run build:mistmere.");
  }
} else {
  await mkdir(new URL(".", output), { recursive: true });
  await writeFile(output, html);
}
console.log(`Alpha v0.3b · ${articles.size} articles · ${pins.length} map labels · SHA-256 ${sha(html)}`);

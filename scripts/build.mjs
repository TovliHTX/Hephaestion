import { mkdir, readFile, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "./article-templates.mjs";
import { alerionPreview, alerionReaderPreview, mapDemo } from "./map-demo.mjs";
import { mapScaleDemo } from "./map-scale-demo.mjs";

const source = new URL("../src/", import.meta.url);
const examples = new URL("../examples/", import.meta.url);
const files = [
  "shell.html", "map.css", "article.css", "media.css", "home.css", "timeline.css", "registry.css",
  "placeholders.css", "motion.css",
  "templates.js", "codex.js", "model.js", "article.js", "media.js", "article-view.js", "offline.js",
  "map.js", "glance.js", "home.js", "timeline.js", "registry.js", "retire.js", "search.js", "app.js",
];
const content = new Map(await Promise.all(
  files.map(async (name) => [name, await readFile(new URL(name, source), "utf8")]),
));
const scripts = files.filter((name) => name.endsWith(".js")).map((name) => content.get(name));
const shell = content.get("shell.html");
const mapStyles = content.get("map.css");
const articleStyles = content.get("article.css");
const mediaStyles = content.get("media.css");
const codexStyles = ["home.css", "timeline.css", "registry.css", "placeholders.css", "motion.css"]
  .map((name) => content.get(name)).join("\n\n");
const presetData = JSON.stringify(articleTemplates).replace(/</g, "\\u003c");
const presets = `const WIKI_ARTICLE_TEMPLATES = ${presetData};`;
const script = [presets, ...scripts].join("\n\n");
const model = runInNewContext(
  [presets, ...["templates.js", "codex.js", "model.js"].map((name) => content.get(name)), "WikiModel"].join("\n"),
  { atob, crypto },
);

if (/<\/script[\s/>]/i.test(script)) {
  throw new Error("Inline JavaScript cannot contain a literal closing script tag.");
}
if ([mapStyles, articleStyles, mediaStyles, codexStyles].some((css) => /<\/style[\s/>]/i.test(css))) {
  throw new Error("Inline styles cannot contain a literal closing style tag.");
}

function replaceMarker(html, marker, replacement) {
  if (html.split(marker).length !== 2) {
    throw new Error(`Expected one ${marker} marker in the HTML shell.`);
  }
  return html.replace(marker, () => replacement);
}

const mapStyled = replaceMarker(shell, "<!-- WIKI_MAP_STYLES -->", `<style>\n${mapStyles}\n</style>`);
const articleStyled = replaceMarker(mapStyled, "<!-- WIKI_ARTICLE_STYLES -->", `<style>\n${articleStyles}\n</style>`);
const mediaStyled = replaceMarker(articleStyled, "<!-- WIKI_MEDIA_STYLES -->", `<style>\n${mediaStyles}\n</style>`);
const styled = replaceMarker(mediaStyled, "<!-- WIKI_CODEX_STYLES -->", `<style>\n${codexStyles}\n</style>`);
const template = replaceMarker(styled, "<!-- WIKI_APP -->", `<script>\n${script}\n</script>`);

function render(workspace, edition) {
  const snapshot = edition === "reader" ? model.forReader(workspace) : model.validateWorkspace(workspace);
  const data = JSON.stringify(snapshot).replace(/</g, "\\u003c");
  const marked = replaceMarker(template, "<!-- WIKI_EDITION -->", edition);
  const shell = edition === "reader"
    ? marked.replace(/<!-- WIKI_AUTHOR_START -->[\s\S]*?<!-- WIKI_AUTHOR_END -->\s*/g, "")
    : marked.replace(/<!-- WIKI_AUTHOR_(?:START|END) -->\s*/g, "");
  return replaceMarker(shell, "<!-- WIKI_DATA -->", `<script type="application/json" id="wiki-data">${data}</script>`);
}

const outputs = [
  { file: new URL("../Hephastion.html", import.meta.url), name: "Hephastion.html", workspace: alerionReaderPreview, edition: "reader" },
  { file: new URL("../author.html", import.meta.url), name: "author.html", workspace: alerionPreview, edition: "author" },
  { file: new URL("map-demo.html", examples), name: "examples/map-demo.html", workspace: mapDemo, edition: "reader" },
  { file: new URL("map-scale.html", examples), name: "examples/map-scale.html", workspace: mapScaleDemo, edition: "reader" },
];

const check = process.argv.includes("--check");
if (!check) await mkdir(examples, { recursive: true });
for (const { file, name, workspace, edition } of outputs) {
  const html = render(workspace, edition).replace(/\r\n/g, "\n");
  if (check) {
    const built = await readFile(file, "utf8");
    if (built.replace(/\r\n/g, "\n") !== html) {
      throw new Error(`${name} is out of date. Run node scripts/build.mjs.`);
    }
  } else {
    await writeFile(file, html, "utf8");
  }
}

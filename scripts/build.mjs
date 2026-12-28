import { mkdir, readFile, writeFile } from "node:fs/promises";
import { mapDemo } from "./map-demo.mjs";

const source = new URL("../src/", import.meta.url);
const examples = new URL("../examples/", import.meta.url);
const [shell, mapStyles, articleStyles, mediaStyles, ...scripts] = await Promise.all(
  ["shell.html", "map.css", "article.css", "media.css", "model.js", "article.js", "media.js", "article-view.js",
    "offline.js", "map.js", "home.js", "app.js"].map(
    (name) => readFile(new URL(name, source), "utf8"),
  ),
);
const script = scripts.join("\n\n");

if (/<\/script[\s/>]/i.test(script)) {
  throw new Error("Inline JavaScript cannot contain a literal closing script tag.");
}
if ([mapStyles, articleStyles, mediaStyles].some((css) => /<\/style[\s/>]/i.test(css))) {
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
const styled = replaceMarker(articleStyled, "<!-- WIKI_MEDIA_STYLES -->", `<style>\n${mediaStyles}\n</style>`);
const template = replaceMarker(styled, "<!-- WIKI_APP -->", `<script>\n${script}\n</script>`);

function render(workspace) {
  const data = JSON.stringify(workspace).replace(/</g, "\\u003c");
  return replaceMarker(template, "<!-- WIKI_DATA -->", `<script type="application/json" id="wiki-data">${data}</script>`);
}

const outputs = [
  { file: new URL("../wiki.html", import.meta.url), name: "wiki.html", workspace: null },
  { file: new URL("map-demo.html", examples), name: "examples/map-demo.html", workspace: mapDemo },
];

const check = process.argv.includes("--check");
if (!check) await mkdir(examples, { recursive: true });
for (const { file, name, workspace } of outputs) {
  const html = render(workspace).replace(/\r\n/g, "\n");
  if (check) {
    const built = await readFile(file, "utf8");
    if (built.replace(/\r\n/g, "\n") !== html) {
      throw new Error(`${name} is out of date. Run node scripts/build.mjs.`);
    }
  } else {
    await writeFile(file, html, "utf8");
  }
}

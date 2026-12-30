import { mkdir, readFile, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "./article-templates.mjs";
import { factionByArticle } from "./faction-samples.mjs";
import { alerionPreview, alerionReaderPreview, mapDemo } from "./map-demo.mjs";
import { mapScaleDemo } from "./map-scale-demo.mjs";
import { brandReader, readerFile } from "./reader-brand.mjs";

const source = new URL("../src/", import.meta.url);
const examples = new URL("../examples/", import.meta.url);
const files = [
  "shell.html", "map.css", "article.css", "media.css", "home.css", "timeline.css", "registry.css",
  "placeholders.css", "motion.css",
  "templates.js", "codex.js", "model.js", "article.js", "media.js", "article-view.js", "offline.js",
  "map.js", "glance.js", "home.js", "timeline.js", "registry.js", "retire.js", "search.js",
];
const readerStyles = ["reader-palette.css", "capital-home.css", "faction-article.css"];
const readerScripts = ["capital-art.js", "capital-home.js", "faction-article.js", "reader-map.js"];
const content = new Map(await Promise.all(
  [...files, ...readerStyles, ...readerScripts, "app.js"].map(async (name) =>
    [name, await readFile(new URL(name, source), "utf8")]),
));
// The shared camera and reader controller have optional hooks for the Mistmere atlas.
// Generic examples and the author edition do not include the atlas modules.
const scripts = files.filter((name) => name.endsWith(".js")).map((name) =>
  name === "map.js" ? content.get(name).replace(/^ *\/\* @mistmere \*\/ .*\r?\n/gm, "") : content.get(name));
const shell = content.get("shell.html");
const mapStyles = content.get("map.css");
const articleStyles = content.get("article.css");
const mediaStyles = content.get("media.css");
const codexStyles = ["home.css", "timeline.css", "registry.css", "placeholders.css", "motion.css"]
  .map((name) => content.get(name)).join("\n\n");
const inlineJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const presets = `const WIKI_ARTICLE_TEMPLATES = ${inlineJson(articleTemplates)};`;
const model = runInNewContext(
  [presets, ...["templates.js", "codex.js", "model.js"].map((name) => content.get(name)), "WikiModel"].join("\n"),
  { atob, crypto },
);

const paletteStyles = readerStyles.map((name) => content.get(name)).join("\n\n");
if ([mapStyles, articleStyles, mediaStyles, codexStyles, paletteStyles].some((css) => /<\/style[\s/>]/i.test(css))) {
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

async function illustration(file, faction, alt) {
  const data = await readFile(new URL(`artwork/${file}`, source), "base64");
  return { faction, alt, image: `data:image/png;base64,${data}` };
}

const factionArt = {
  mistmere: await illustration("mistmere.png", "Mistmere Dominion", "Books, reeds and a lamp on a library table."),
  pella: await illustration("pellaspont.png", "Holy Pellaspont Empire", "Crimson banners bearing a golden sunburst."),
  valdris: await illustration("valdris.png", "Trade Republic of Valdris", "A brass sextant, coins and a nautical chart."),
  thornmark: await illustration("thornmark.png", "Principality of Thornmark",
    "A heavy chain, folded banner and granite under the hanging banners of a highland hall."),
  acadia: await illustration("acadia.png", "Duchy of Acadia",
    "A ducal seal stamp and ears of wheat on court records in a sunlit writing room."),
  wraithtown: await illustration("wraithtown.png", "Free City of Wraithtown",
    "Two rows of councillors’ desks face each other across a narrow aisle. A guild-fair mask, contract and salt dish rest on one of the desks in the right row."),
  solmarine: await illustration("solmarine.png", "Solmarine Sultanate",
    "A rolled letter of marque and salt crystals inside a nomadic tent overlooking sunlit dunes."),
  karaz: await illustration("karaz.png", "Dwarven holds of Karaz Grundil",
    "A treaty tablet, hammer and chisel by the glow of a mountain forge."),
};
for (const [id, key] of Object.entries(factionByArticle)) {
  if (!Object.hasOwn(factionArt, key) || !alerionReaderPreview.articles.some((article) => article.id === id)) {
    throw new Error(`Invalid faction artwork binding: ${id} → ${key}`);
  }
}

// Only the main reader ships Alerion art. Strip its controller calls from the
// author and generic map examples so those files remain independent of it.
function createTemplate(alerion) {
  const app = content.get("app.js").replace(/^( *)\/\* @alerion \*\/ (.*)\r?\n/gm,
    (_, indent, call) => alerion ? indent + call + "\n" : "");
  const extensions = alerion ? [
    `const WikiFactionArt = ${inlineJson(factionArt)};`,
    `const factionByArticle = ${inlineJson(factionByArticle)};`,
    ...readerScripts.map((name) => content.get(name)),
  ] : [];
  const script = [presets, ...scripts, ...extensions, app].join("\n\n");
  if (/<\/script[\s/>]/i.test(script)) {
    throw new Error("Inline JavaScript cannot contain a literal closing script tag.");
  }
  const page = alerion ? replaceMarker(styled, "</head>", `<style>\n${paletteStyles}\n</style>\n</head>`) : styled;
  return replaceMarker(page, "<!-- WIKI_APP -->", `<script>\n${script}\n</script>`);
}

const baseTemplate = createTemplate(false);
const readerTemplate = createTemplate(true);

function render(workspace, edition) {
  const template = workspace === alerionReaderPreview ? readerTemplate : baseTemplate;
  const snapshot = edition === "reader" ? model.forReader(workspace) : model.validateWorkspace(workspace);
  const data = edition === "reader"
    ? inlineJson(snapshot).replaceAll("Hephastion article template", "Hephaestion article template")
    : inlineJson(snapshot);
  const marked = replaceMarker(template, "<!-- WIKI_EDITION -->", edition);
  const shell = edition === "reader"
    ? marked.replace(/<!-- WIKI_AUTHOR_START -->[\s\S]*?<!-- WIKI_AUTHOR_END -->\s*/g, "")
    : marked.replace(/<!-- WIKI_AUTHOR_(?:START|END) -->\s*/g, "");
  const html = replaceMarker(shell, "<!-- WIKI_DATA -->", `<script type="application/json" id="wiki-data">${data}</script>`);
  return edition === "reader" ? brandReader(html) : html;
}

const outputs = [
  { file: new URL(`../${readerFile}`, import.meta.url), name: readerFile, workspace: alerionReaderPreview, edition: "reader" },
  { file: new URL("../author.html", import.meta.url), name: "author.html", workspace: alerionPreview, edition: "author" },
  { file: new URL("map-demo.html", examples), name: "examples/map-demo.html", workspace: mapDemo, edition: "reader" },
  { file: new URL("map-scale.html", examples), name: "examples/map-scale.html", workspace: mapScaleDemo, edition: "reader" },
];

const check = process.argv.includes("--check");
const readerOnly = process.argv.includes("--reader");
if (!check && !readerOnly) await mkdir(examples, { recursive: true });
for (const { file, name, workspace, edition } of outputs) {
  if (readerOnly && workspace !== alerionReaderPreview) continue;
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

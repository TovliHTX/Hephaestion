import { readFile, writeFile } from "node:fs/promises";

const source = new URL("../src/", import.meta.url);
const file = new URL("../wiki.html", import.meta.url);
const [shell, ...scripts] = await Promise.all(
  ["shell.html", "model.js", "offline.js", "home.js", "app.js"].map(
    (name) => readFile(new URL(name, source), "utf8"),
  ),
);
const script = scripts.join("\n\n");

if (/<\/script[\s/>]/i.test(script)) {
  throw new Error("Inline JavaScript cannot contain a literal closing script tag.");
}

function replaceMarker(html, marker, replacement) {
  if (html.split(marker).length !== 2) {
    throw new Error(`Expected one ${marker} marker in the HTML shell.`);
  }
  return html.replace(marker, () => replacement);
}

const template = replaceMarker(
  shell,
  "<!-- WIKI_DATA -->",
  '<script type="application/json" id="wiki-data">null</script>',
);
const html = replaceMarker(template, "<!-- WIKI_APP -->", `<script>\n${script}\n</script>`);
if (process.argv.includes("--check")) {
  const built = await readFile(file, "utf8");
  if (built.replace(/\r\n/g, "\n") !== html.replace(/\r\n/g, "\n")) {
    throw new Error("wiki.html is out of date. Run node scripts/build.mjs.");
  }
} else {
  await writeFile(file, html, "utf8");
}

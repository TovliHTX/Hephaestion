import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { readerMapFixture } from "../scripts/map-scale-fixture.mjs";
import { readerFile } from "../scripts/reader-brand.mjs";
import { readerURL } from "./browser-helpers.mjs";

// Exercise the production reader renderer with survey entities that are not in the shipped map.
export async function populatedReaderURL(t) {
  const html = await readFile(new URL(readerURL), "utf8");
  const data = /(<script type="application\/json" id="wiki-data">)([\s\S]*?)(<\/script>)/;
  const match = data.exec(html);
  if (!match) throw new Error("The built reader has no embedded workspace data.");
  const workspace = JSON.parse(match[2]);
  const articles = new Set(workspace.articles.map(({ id }) => id));
  workspace.articles.push(...readerMapFixture.articles.filter(({ id }) => !articles.has(id)));
  workspace.map = readerMapFixture.map;
  const snapshot = JSON.stringify(workspace).replace(/</g, "\\u003c");
  const directory = await mkdtemp(join(tmpdir(), "hephaestion-populated-reader-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, readerFile);
  await writeFile(file, html.replace(data, (_whole, open, _json, close) => open + snapshot + close));
  return pathToFileURL(file).href;
}

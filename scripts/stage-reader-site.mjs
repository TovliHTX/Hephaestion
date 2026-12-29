import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Reader QA supplies the digest of the tested file. Never rebuild during promotion.
const [approved, site] = process.argv.slice(2);
if (!/^[a-f0-9]{64}$/.test(approved) || !site) {
  throw new Error("Usage: node scripts/stage-reader-site.mjs <approved-sha256> <site-checkout>");
}
const html = await readFile(new URL("../Hephastion.html", import.meta.url));
const digest = createHash("sha256").update(html).digest("hex");
if (digest !== approved) throw new Error("Reader differs from the build approved by Reader QA.");
if (!/<html\b[^>]*\bdata-edition="reader"/i.test(html.toString("utf8", 0, 512))) {
  throw new Error("Only a reader edition can be published.");
}

const manifest = JSON.parse(await readFile(join(site, ".openai", "hosting.json"), "utf8"));
if (!manifest.project_id || manifest.static?.directory !== "dist") {
  throw new Error("Expected a static Sites checkout configured to serve dist/.");
}
const output = join(site, "dist");
await mkdir(output, { recursive: true });
const files = await readdir(output, { withFileTypes: true });
if (files.some((file) => file.name !== "index.html" || !file.isFile())) {
  throw new Error("Unexpected content in dist/. Only the reader may be served.");
}
const pending = join(site, `.reader-${process.pid}.tmp`);
await writeFile(pending, html, { flag: "wx" });
await rename(pending, join(output, "index.html"));
console.log(`Staged reader ${digest} as dist/index.html for ${manifest.project_id}`);

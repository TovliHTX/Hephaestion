import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "../scripts/article-templates.mjs";
import { alerionPreview, alerionReaderPreview, mapDemo } from "../scripts/map-demo.mjs";
import { mapScaleDemo } from "../scripts/map-scale-demo.mjs";
import { readerMapFixture } from "../scripts/map-scale-fixture.mjs";

const modules = await Promise.all(["templates.js", "codex.js", "model.js", "retire.js"].map(
  (file) => readFile(new URL(`../src/${file}`, import.meta.url), "utf8"),
));
const { WikiModel, WikiRetire, WikiTemplates, WikiCodex } = runInNewContext(
  `${modules.join("\n")}\n({ WikiModel, WikiRetire, WikiTemplates, WikiCodex })`,
  { WIKI_ARTICLE_TEMPLATES: articleTemplates, crypto: globalThis.crypto, atob },
);

test("canonical and seeded types have optional starter fields and writing prompts", () => {
  const workspace = WikiModel.createWorkspace("Starter test");
  const seeded = WikiModel.validateWorkspace(alerionPreview);
  const core = ["Location", "Character", "Event", "Faction"];
  const additions = ["Polity", "Institution or Order", "Geographic Feature", "Era", "Culture & Beliefs"];
  assert.deepEqual(Array.from(workspace.types, (type) => type.name), [...core, ...additions]);

  assert.deepEqual(Array.from(seeded.types.slice(0, 4), (type) => type.name), core);
  assert.deepEqual(Array.from(seeded.types.slice(-5), (type) => type.name), additions);
  for (const type of [...workspace.types, ...seeded.types.slice(0, 4), ...seeded.types.slice(-5)]) {
    const template = WikiTemplates.forType(type);
    assert.equal(template.name, type.name);
    assert.ok(type.fields.some(({ kind }) => kind === "reference"));
    assert.equal(template.sections[0].level, 2);
    assert.ok(template.sections.some(({ level }) => level === 3));
    assert.equal(new Set(Array.from(type.fields, (field) => field.name.toLowerCase())).size, type.fields.length);
  }
  assert.equal(WikiTemplates.forType({ id: "custom", name: "Language" }), undefined);

  const olderTypes = [...seeded.types.slice(0, -5), { id: "my-polity", name: "Polity", fields: [] }];
  assert.deepEqual(Array.from(WikiTemplates.missingTypes(olderTypes), (type) => type.name), additions.slice(1));
  assert.equal(WikiTemplates.missingTypes(seeded.types).length, 0);
  assert.deepEqual(Array.from(workspace.types.slice(-5), (type) => WikiCodex.categoryFor(type)),
    ["faction", "groups", "geography", "history", "culture-beliefs"]);
  const era = workspace.types.find(({ id }) => id === "era");
  assert.equal(WikiCodex.categoryFor(era, { codexCategory: "event" }), "event");
  assert.equal(WikiCodex.categoryFor({ id: "my-era", name: "Era" }), "");
});

test("retirement reports and clears only inbound links, reference fields, and matching pins", () => {
  const target = "sample-site-a";
  const fixture = structuredClone(mapDemo);
  const neighbor = fixture.articles.find(({ id }) => id === "sample-site-b");
  neighbor.links = [target, "sample-event"];
  neighbor.values["demo-position"] = target;
  fixture.map.pins.push({ articleId: target, x: 0.2, y: 0.18 });
  const original = WikiModel.validateWorkspace(fixture);
  const savedBeforeRemoval = JSON.stringify(original);

  const impact = WikiRetire.review(original, target);
  assert.equal(impact.pinCount, 2);
  const affected = impact.inbound.find(({ article }) => article.id === neighbor.id);
  assert.equal(affected.linked, true);
  assert.deepEqual(Array.from(affected.fields, ({ name }) => name), ["Nearby sample"]);

  const copy = WikiModel.validateWorkspace(WikiRetire.remove(original, target));
  assert.equal(copy.articles.some(({ id }) => id === target), false);
  const updatedNeighbor = copy.articles.find(({ id }) => id === neighbor.id);
  assert.deepEqual(Array.from(updatedNeighbor.links), ["sample-event"]);
  assert.equal(updatedNeighbor.values["demo-position"], target);
  assert.equal(updatedNeighbor.values["demo-related"], undefined);
  assert.equal(copy.map.image, original.map.image);
  assert.deepEqual(Array.from(copy.map.pins, ({ articleId }) => articleId),
    [neighbor.id, "sample-region", "demo-beacon-harbor"]);
  assert.equal(JSON.stringify(original), savedBeforeRemoval);
  assert.equal(WikiRetire.review(copy, target), null);
});

test("reader projection keeps approved facts and strips editorial data and unpublished references", () => {
  const fixture = structuredClone(mapDemo);
  const a = fixture.articles.find(({ id }) => id === "sample-site-a");
  const b = fixture.articles.find(({ id }) => id === "sample-site-b");
  a.editorial = { status: "approved", source: "internal-source-test", notes: "internal-note-test" };
  a.links = [b.id, "sample-faction"];
  b.editorial = { status: "draft", source: "draft-source-test", notes: "" };
  fixture.articles.find(({ id }) => id === "sample-character").editorial = { status: "restricted" };
  const reader = WikiModel.forReader(fixture);
  const entry = reader.articles.find(({ id }) => id === a.id);
  assert.equal(reader.articles.some(({ id }) => [b.id, "sample-character"].includes(id)), false);
  assert.equal(Object.hasOwn(entry, "editorial"), false);
  assert.equal(entry.values["demo-related"], undefined);
  assert.equal(entry.values["demo-position"], a.values["demo-position"]);
  assert.deepEqual(Array.from(entry.links), ["sample-faction"]);
  assert.deepEqual(Array.from(reader.map.pins, ({ articleId }) => articleId),
    [a.id, "sample-region", "demo-beacon-harbor"]);
  assert.equal(WikiModel.validateWorkspace(reader).articles.length, fixture.articles.length - 2);
  assert.equal(fixture.articles.find(({ id }) => id === a.id).editorial.notes, "internal-note-test");
});

test("map areas and settlement types round-trip and private or retired area links are removed", () => {
  const fixture = structuredClone(mapDemo);
  const points = [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.1 }, { x: 0.2, y: 0.2 }];
  fixture.map.pins[0].kind = "city";
  fixture.map.areas = [
    { articleId: "sample-region", layer: "regional", points },
    { articleId: "sample-site-b", layer: "political", points },
  ];
  fixture.articles.find(({ id }) => id === "sample-site-b").editorial = { status: "draft" };
  const workspace = WikiModel.validateWorkspace(fixture);
  assert.deepEqual(JSON.parse(JSON.stringify(workspace.map)), fixture.map);
  const reader = WikiModel.forReader(workspace);
  assert.deepEqual(Array.from(reader.map.areas, ({ articleId }) => articleId), ["sample-region"]);
  assert.equal(reader.map.pins[0].kind, "city");
  assert.equal(WikiRetire.review(workspace, "sample-region").areaCount, 1);
  const remaining = WikiModel.validateWorkspace(WikiRetire.remove(workspace, "sample-region"));
  assert.deepEqual(Array.from(remaining.map.areas, ({ articleId }) => articleId), ["sample-site-b"]);
  assert.equal(workspace.map.areas.length, 2);

  for (const [change, error] of [
    [{ articleId: "missing-area" }, /links to an unknown article/],
    [{ layer: "invalid" }, /unknown layer/],
    [{ points: points.slice(0, 2) }, /three points/],
    [{ points: [...points.slice(0, 2), { x: 1.01, y: 0.2 }] }, /within the map image/],
  ]) {
    const bad = structuredClone(fixture);
    Object.assign(bad.map.areas[0], change);
    assert.throws(() => WikiModel.validateWorkspace(bad), error);
  }
  fixture.map.pins[0].kind = "invalid";
  assert.throws(() => WikiModel.validateWorkspace(fixture), /unknown settlement type/);
});

test("the main reader embeds Alerion artwork and keeps its sample articles with an empty map", async () => {
  const { articles, map } = WikiModel.forReader(alerionReaderPreview);
  const artwork = await readFile(new URL("../src/artwork/alerion.webp", import.meta.url));
  assert.equal(map.image, `data:image/webp;base64,${artwork.toString("base64")}`);
  assert.match(map.alt, /Continent of Alerion.*coastlines.*rivers/);
  assert.equal(map.pins.length, 0);
  assert.equal(Object.hasOwn(map, "areas"), false);

  const byId = new Map(articles.map((article) => [article.id, article]));
  for (const demoArticle of WikiModel.forReader(mapDemo).articles) {
    const readerArticle = byId.get(demoArticle.id);
    if (demoArticle.id === "sample-site-a" || demoArticle.id === "sample-site-b") {
      assert.match(readerArticle.summary, /separate map demo/);
      assert.match(readerArticle.body, /The separate map demo places this sample site/);
      assert.doesNotMatch(readerArticle.body, /The numbered marker opens/);
      assert.equal(readerArticle.values["demo-position"],
        `${demoArticle.values["demo-position"]} side of the separate map demo’s chart`);
      assert.deepEqual(structuredClone({
        ...readerArticle,
        summary: demoArticle.summary,
        body: demoArticle.body,
        values: { ...readerArticle.values, "demo-position": demoArticle.values["demo-position"] },
      }), structuredClone(demoArticle));
    } else {
      assert.deepEqual(readerArticle, demoArticle);
    }
  }
  for (const { id, body, links } of readerMapFixture.articles) {
    assert.equal(byId.get(id)?.body, body);
    assert.deepEqual(Array.from(byId.get(id).links), links);
  }
  assert.equal(mapDemo.map.pins.length, 4);
});

test("the populated reader fixture preserves map tiers, areas, and linked examples", () => {
  const author = WikiModel.validateWorkspace(alerionPreview);
  const { articles, map } = WikiModel.forReader({ ...alerionReaderPreview, map: readerMapFixture.map });
  const image = Buffer.from(map.image.split(",")[1], "base64");
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [2400, 1500]);
  assert.equal(map.pins.length, 15);
  assert.deepEqual(new Set(Array.from(map.pins, ({ kind }) => kind)),
    new Set(["capital", "city", "town", "village", "outpost"]));
  assert.deepEqual(map.areas, author.map.areas);
  assert.equal(map.areas.length, 7);
  assert.deepEqual(new Set(Array.from(map.areas, ({ layer }) => layer)),
    new Set(["regional", "political", "water", "feature"]));
  assert.ok(map.areas.some(({ articleId }) => articleId === "sample-region"));
  assert.ok(!map.pins.some(({ articleId }) => articleId === "sample-region"));

  const readerIds = new Set(articles.map(({ id }) => id));
  const surveyIds = new Set(articles.filter(({ id }) => id.startsWith("scale-site-")).map(({ id }) => id));
  assert.equal(surveyIds.size, 12);
  assert.deepEqual(surveyIds, new Set(map.pins.filter(({ articleId }) => articleId.startsWith("scale-site-"))
    .map(({ articleId }) => articleId)));
  for (const id of ["sample-site-a", "sample-site-b", "demo-beacon-harbor", "scale-site-001"]) {
    assert.ok(map.pins.some(({ articleId }) => articleId === id));
  }
  assert.ok(author.articles.every(({ id }) => id.startsWith("scale-site-") || readerIds.has(id)));
  assert.equal(author.map.pins.length, 123);
  assert.equal(WikiModel.forReader(mapScaleDemo).map.pins.length, 120);
});

test("workspace validation rejects malformed and dangling link, reference, and pin IDs before publication", () => {
  const testCases = [
    [/ link must be a safe identifier/, (entry) => { entry.links = ["bad/target"]; }],
    [/refers to unknown article "missing-link"/, (entry) => { entry.links = ["missing-link"]; }],
    [/field "Nearby sample" must be a safe identifier/, (entry) => { entry.values["demo-related"] = "bad/target"; }],
    [/refers to unknown article "missing-reference"/, (entry) => { entry.values["demo-related"] = "missing-reference"; }],
    [/Map pin 1 article ID must be a safe identifier/, (_entry, pin) => { pin.articleId = "bad/target"; }],
    [/Map pin 1 links to an unknown article/, (_entry, pin) => { pin.articleId = "missing-pin"; }],
  ];
  for (const [error, introduceBrokenId] of testCases) {
    const fixture = structuredClone(mapDemo);
    const location = fixture.articles.find(({ id }) => id === "sample-site-a");
    location.editorial = { status: "draft" };
    introduceBrokenId(location, fixture.map.pins[0]);
    assert.throws(() => WikiModel.validateWorkspace(fixture), error);
    assert.throws(() => WikiModel.forReader(fixture), error);
  }
});

test("retiring the last pinned article leaves an empty map that can still be published", () => {
  const fixture = structuredClone(mapDemo);
  const [lastPin] = fixture.map.pins;
  fixture.map.pins = [lastPin];
  const source = fixture.articles.find(({ id }) => id === "sample-site-b");
  source.links = [lastPin.articleId];
  const workspace = WikiModel.validateWorkspace(fixture);

  const remaining = WikiRetire.remove(workspace, lastPin.articleId);
  const reader = WikiModel.forReader(remaining);
  assert.equal(reader.map.pins.length, 0);
  assert.equal(reader.map.image, fixture.map.image);
  assert.equal(reader.articles.some(({ id }) => id === lastPin.articleId), false);
  const publicSource = reader.articles.find(({ id }) => id === source.id);
  assert.equal(publicSource.links.length, 0);
  assert.equal(Object.hasOwn(publicSource.values, "demo-related"), false);
  assert.equal(workspace.map.pins[0].articleId, lastPin.articleId);
});

test("chronology keeps source wording and rejects reversed bounds", () => {
  const fixture = structuredClone(alerionPreview);
  const event = fixture.articles.find(({ id }) => id === "sample-event");
  const unplaced = fixture.articles.find(({ id }) => id === "sample-undated");
  assert.deepEqual(JSON.parse(JSON.stringify(WikiModel.validateWorkspace(fixture)
    .articles.find(({ id }) => id === event.id).chronology)), event.chronology);
  assert.equal(WikiModel.validateWorkspace(fixture).articles.find(({ id }) => id === unplaced.id).chronology.start, null);
  event.chronology = { start: 100, end: 120, label: "", approximate: false };
  assert.throws(() => WikiModel.validateWorkspace(fixture), /earlier or equal start/);
});

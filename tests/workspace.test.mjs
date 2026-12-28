import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "../scripts/article-templates.mjs";
import { alerionPreview, mapDemo } from "../scripts/map-demo.mjs";

const modules = await Promise.all(["templates.js", "codex.js", "model.js", "retire.js"].map(
  (file) => readFile(new URL(`../src/${file}`, import.meta.url), "utf8"),
));
const { WikiModel, WikiRetire, WikiTemplates } = runInNewContext(
  `${modules.join("\n")}\n({ WikiModel, WikiRetire, WikiTemplates })`,
  { WIKI_ARTICLE_TEMPLATES: articleTemplates, crypto: globalThis.crypto, atob },
);

test("canonical and seeded types have optional starter fields and writing prompts", () => {
  const workspace = WikiModel.createWorkspace("Starter test");
  const seeded = WikiModel.validateWorkspace(alerionPreview);
  assert.deepEqual(Array.from(workspace.types, (type) => type.name), ["Location", "Character", "Event", "Faction"]);

  assert.deepEqual(Array.from(seeded.types.slice(0, 4), (type) => type.name), ["Location", "Character", "Event", "Faction"]);
  for (const type of [...workspace.types, ...seeded.types.slice(0, 4)]) {
    const template = WikiTemplates.forType(type);
    assert.equal(template.name, type.name);
    assert.ok(type.fields.some(({ kind }) => kind === "reference"));
    assert.equal(template.sections[0].level, 2);
    assert.ok(template.sections.some(({ level }) => level === 3));
    assert.equal(new Set(Array.from(type.fields, (field) => field.name.toLowerCase())).size, type.fields.length);
  }
  assert.equal(WikiTemplates.forType({ id: "custom", name: "Language" }), undefined);
});

test("retirement reports and clears only inbound links, reference fields, and matching pins", () => {
  const target = "sample-site-a";
  const fixture = structuredClone(alerionPreview);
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
  const fixture = structuredClone(alerionPreview);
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

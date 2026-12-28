import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "../scripts/article-templates.mjs";
import { alerionPreview } from "../scripts/map-demo.mjs";

const modules = await Promise.all(["templates.js", "model.js", "retire.js"].map(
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

  for (const type of [...workspace.types, ...seeded.types]) {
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
  assert.deepEqual(Array.from(copy.map.pins, ({ articleId }) => articleId), [neighbor.id]);
  assert.equal(JSON.stringify(original), savedBeforeRemoval);
  assert.equal(WikiRetire.review(copy, target), null);
});

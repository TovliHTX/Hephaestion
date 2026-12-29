import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "../scripts/article-templates.mjs";
import { factionByArticle } from "../scripts/faction-samples.mjs";
import { alerionPreview, alerionReaderPreview, mapDemo } from "../scripts/map-demo.mjs";
import { readerMapFixture } from "../scripts/map-scale-fixture.mjs";

const modules = await Promise.all(["templates", "codex", "model", "article"].map(
  (name) => readFile(new URL(`../src/${name}.js`, import.meta.url), "utf8"),
));
const { WikiArticle, WikiCodex, WikiModel } = runInNewContext(
  `${modules.join("\n")}\n({ WikiArticle, WikiCodex, WikiModel })`,
  { WIKI_ARTICLE_TEMPLATES: articleTemplates, crypto: globalThis.crypto, atob },
);

const pairs = [
  {
    faction: "mistmere", factionName: "Mistmere Dominion",
    city: ["mistmere-capital", "Mistmere"], character: ["vaelen-stormward", "Vaelen Stormward"],
  },
  {
    faction: "pella", factionName: "Holy Pellaspont Empire",
    city: ["pella", "Pella"], character: ["saint-lysander", "Saint Lysander"],
  },
  {
    faction: "valdris", factionName: "Trade Republic of Valdris",
    city: ["valdris-capital", "Valdris"], character: ["ilyas-fenmar", "Ilyas Fenmar"],
  },
];

test("the reader samples retain their titles, facts, sections, categories, and reciprocal inline links", () => {
  const reader = WikiModel.forReader(alerionReaderPreview);
  const expectedFactions = {};
  for (const { faction, factionName, city, character } of pairs) {
    for (const [[id, title], [targetId], category] of [[city, character, "location"], [character, city, "character"]]) {
      const article = reader.articles.find((entry) => entry.id === id);
      assert.equal(article.title, title);
      assert.ok(article.summary.trim().length);
      assert.doesNotMatch(article.summary, /^(?:non-canon )?sample\b/i);
      const type = reader.types.find((entry) => entry.id === article.typeId);
      assert.equal(WikiCodex.readerCategoryFor(type, article), category);
      const facts = WikiArticle.summary(reader, article).facts;
      assert.equal(facts.length, 5);
      assert.equal(facts.find(({ name }) => name === "Faction").value, factionName);
      assert.equal(WikiArticle.content(article.body).sections.length, 5);
      assert.deepEqual(Array.from(WikiModel.getOutgoing(reader, article)), [targetId]);
      assert.deepEqual(Array.from(WikiModel.getBacklinks(reader, id), (entry) => entry.id), [targetId]);
      assert.equal(article.featured, false);
      assert.equal(article.chronology, null);
      assert.equal(Object.hasOwn(article, "editorial"), false);
      assert.doesNotMatch(article.body, /https?:\/\//);
      expectedFactions[id] = faction;
    }
  }
  assert.deepEqual(factionByArticle, expectedFactions);
});

test("reader-only sample fields reuse existing types without changing author, map, or existing featured entries", () => {
  const sampleIds = new Set(Object.keys(factionByArticle));
  const authorTypes = new Map(alerionPreview.types.map((type) => [type.id, type]));
  assert.deepEqual(alerionReaderPreview.types.map(({ id }) => id), alerionPreview.types.map(({ id }) => id));
  for (const type of alerionReaderPreview.types) {
    const authorType = authorTypes.get(type.id);
    if (type.id !== "demo-place" && type.id !== "demo-character") {
      assert.deepEqual(type, authorType);
      continue;
    }
    assert.deepEqual(type.fields.slice(0, authorType.fields.length), authorType.fields);
    assert.ok(type.fields.slice(authorType.fields.length).every(({ kind }) => kind === "text"));
    assert.equal(new Set(type.fields.map(({ name }) => name.toLowerCase())).size, type.fields.length);
  }
  for (const fixture of [alerionPreview, mapDemo]) {
    assert.ok(fixture.articles.every(({ id }) => !sampleIds.has(id)));
    assert.doesNotMatch(fixture.appearance.introduction, /reed beds of Fen Veloth/);
  }
  assert.match(alerionReaderPreview.appearance.introduction, /reed beds of Fen Veloth/);
  assert.deepEqual(alerionReaderPreview.map, readerMapFixture.map);
  const featured = (workspace) => workspace.articles.filter(({ featured }) => featured).map(({ id }) => id);
  assert.deepEqual(featured(alerionReaderPreview), featured(alerionPreview));
});

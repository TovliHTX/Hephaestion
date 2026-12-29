import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "../scripts/article-templates.mjs";
import { factionByArticle } from "../scripts/faction-samples.mjs";
import { factionStudySamples } from "../scripts/faction-study-samples.mjs";
import { alerionPreview, alerionReaderPreview, mapDemo } from "../scripts/map-demo.mjs";
import { mapScaleDemo } from "../scripts/map-scale-demo.mjs";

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
    place: { id: "mistmere-capital", title: "Mistmere", fact: ["River harbor", "Drowned Quays"], section: "The High Rise and the Pinnacle" },
    character: { id: "vaelen-stormward", title: "Vaelen Stormward", fact: ["Rank", "Magister-Commander"], section: "The Storm of Artiem" },
  },
  {
    faction: "pella", factionName: "Holy Pellaspont Empire",
    place: { id: "pella", title: "Pella", fact: ["Landmark", "Grand Basilica of Pella"], section: "The crown and the Council of Pella" },
    character: { id: "saint-lysander", title: "Saint Lysander", fact: ["Emblem", "Sunburst of Lysander"], section: "The first crown at Pella" },
  },
  {
    faction: "valdris", factionName: "Trade Republic of Valdris",
    place: { id: "valdris-capital", title: "Valdris", fact: ["Island", "Fen Rhun"], section: "Merchant quays and the Grand Harbor" },
    character: { id: "ilyas-fenmar", title: "Ilyas Fenmar", fact: ["Named instrument", "Northfinder, an Admiralty sextant"], section: "Northern Fleet service" },
  },
  {
    faction: "thornmark", factionName: "Principality of Thornmark",
    place: { id: "thornspire-keep", title: "Thornspire Keep", fact: ["Assembly", "Council of Clans"], section: "Chains and clan banners" },
    character: { id: "aldric-redhand", title: "Aldric Redhand", fact: ["Office", "High Marshal of the Highlands"], section: "Hearth-Oath" },
  },
  {
    faction: "acadia", factionName: "Duchy of Acadia",
    place: { id: "city-of-acadia", title: "City of Acadia", fact: ["Repository", "Archive of Free Lands"], section: "A harbor west of the Sindar" },
    character: { id: "caelen-valdrassis", title: "Caelen Valdrassis", fact: ["Style", "Guardian of the Free Lands"], section: "Law from the palace" },
  },
  {
    faction: "wraithtown", factionName: "Free City of Wraithtown",
    place: { id: "hall-of-exchanges", title: "Hall of Exchanges", fact: ["Presiding office", "Speaker of the Exchange"], section: "Who holds a seat" },
    character: { id: "helena-valdris", title: "Helena Valdris", fact: ["Office", "Salt Guild Master"], section: "One voice among twelve" },
  },
  {
    faction: "solmarine", factionName: "Solmarine Sultanate",
    place: { id: "port-miraleth", title: "Port Miraleth", fact: ["Waterfront", "Victory Quays"], section: "The Sky Dock" },
    character: { id: "nura-wind-rider", title: "Nura Wind-Rider", fact: ["Command", "Leviathan’s Breath"], section: "The Whale-Song Chamber" },
  },
  {
    faction: "karaz", factionName: "Dwarven holds of Karaz Grundil",
    place: { id: "karak-karandrim", title: "Karak Karandrim", fact: ["Repositories", "Deep Archive and Hall of Names"], section: "The Hall of Deep Stone" },
    character: { id: "torin-the-first-king", title: "Torin the First King", fact: ["Approximate period", "6,500–5,500 years ago"], section: "The choice of mountain" },
  },
];

test("the reader samples retain their titles, facts, sections, categories, and reciprocal inline links", () => {
  const reader = WikiModel.forReader(alerionReaderPreview);
  const expectedFactions = {};
  for (const { faction, factionName, place, character } of pairs) {
    const articles = [
      [place, character.id, "demo-place", "location"],
      [character, place.id, "demo-character", "character"],
    ];
    for (const [{ id, title, fact, section }, targetId, typeId, category] of articles) {
      const article = reader.articles.find((entry) => entry.id === id);
      assert.ok(article, id);
      assert.equal(article.title, title);
      assert.equal(article.typeId, typeId);
      assert.ok(article.summary.trim().length);
      assert.doesNotMatch(article.summary, /^(?:non-canon )?sample\b/i);
      const type = reader.types.find((entry) => entry.id === article.typeId);
      assert.equal(WikiCodex.readerCategoryFor(type, article), category);
      const facts = WikiArticle.summary(reader, article).facts;
      assert.equal(facts.length, 5);
      assert.equal(facts.find(({ name }) => name === "Faction").value, factionName);
      assert.equal(facts.find(({ name }) => name === fact[0])?.value, fact[1]);
      const { sections } = WikiArticle.content(article.body);
      assert.equal(sections.length, 5);
      assert.ok(sections.every(({ level, body }) => level === 2 && body.trim().length > 0));
      assert.ok(sections.some(({ title }) => title === section), section);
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

test("the ten faction study records preserve all approved prose and fact fields in the reader", () => {
  const reader = WikiModel.forReader(alerionReaderPreview);
  assert.equal(factionStudySamples.length, 10);
  for (const sample of factionStudySamples) {
    const article = reader.articles.find(({ id }) => id === sample.id);
    assert.equal(article.summary, sample.summary);
    assert.equal(article.body, sample.body);
    const { facts } = WikiArticle.summary(reader, article);
    assert.deepEqual(Object.fromEntries(facts.map(({ name, value }) => [name, value])), Object.fromEntries(sample.facts));
    const type = reader.types.find(({ id }) => id === article.typeId);
    const existingType = alerionPreview.types.find(({ id }) => id === article.typeId);
    for (const [label, value] of sample.facts) {
      const key = label.toLowerCase();
      const existingField = existingType.fields.find(({ name }) => name.toLowerCase() === key);
      const fieldId = existingField?.id ?? `sample-article-${key.replaceAll(" ", "-")}`;
      assert.equal(type.fields.find(({ name }) => name === label)?.id, fieldId);
      assert.equal(article.values[fieldId], value);
    }
  }
});

test("reader-only sample fields reuse existing types without changing author, demos, or existing featured entries", () => {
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
  for (const fixture of [alerionPreview, mapDemo, mapScaleDemo]) {
    assert.ok(fixture.articles.every(({ id }) => !sampleIds.has(id)));
    assert.doesNotMatch(fixture.appearance.introduction, /reed beds of Fen Veloth/);
  }
  assert.match(alerionReaderPreview.appearance.introduction, /reed beds of Fen Veloth/);
  assert.match(alerionReaderPreview.appearance.introduction, /non-canon sample articles/);
  assert.doesNotMatch(alerionReaderPreview.appearance.introduction, /non-canon map/);
  const featured = (workspace) => workspace.articles.filter(({ featured }) => featured).map(({ id }) => id);
  assert.deepEqual(featured(alerionReaderPreview), featured(alerionPreview));
});

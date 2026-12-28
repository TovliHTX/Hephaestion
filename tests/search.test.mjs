import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../src/search.js", import.meta.url), "utf8");
const { rank } = runInNewContext(`${source}\nWikiSearch`);

function entry(id, title, typeId, fields = {}) {
  return { id, title, typeId, aliases: [], summary: "", body: "", ...fields };
}

function ids(articles, query, typeId) {
  return Array.from(rank(articles, query, typeId), ({ id }) => id);
}

test("search returns exact and partial titles only, with the exact title first", () => {
  const articles = [
    entry("body", "A Sample Chronicle", "event", { body: "The gathering happened near Sample Harbor." }),
    entry("summary", "A Sample Lieutenant", "character", { summary: "A representative at Sample Harbor." }),
    entry("title-phrase", "Sample Harbor Council", "faction"),
    entry("alias-phrase", "Harbor District", "location", { aliases: ["Upper Sample Harbor"] }),
    entry("alias-exact", "East Anchorage", "location", { aliases: ["Sample Harbor"] }),
    entry("title-exact", "Sample Harbor", "location"),
    entry("unrelated", "Other Example", "event"),
  ];
  assert.deepEqual(ids(articles, "  SAMPLE\t HARBOR  "), [
    "title-exact", "title-phrase",
  ]);
});

test("search matches adjacent title word prefixes and respects the type filter", () => {
  const articles = [
    entry("title", "Sample Harbor", "location"),
    entry("alias", "Example District", "location", { aliases: ["Northern Sample Harbor"] }),
    entry("other-type", "Sample-Harbor Committee", "faction"),
    entry("summary", "A Neutral Example", "character", { summary: "The draft calls it Sam Har." }),
    entry("out-of-order", "Harbor Sample", "location"),
  ];
  assert.deepEqual(ids(articles, "sam har"), ["title", "other-type"]);
  assert.deepEqual(ids(articles, "sam har", "location"), ["title"]);
});

test("search handles missing queries and breaks equal ranks with title and ID", () => {
  const articles = [
    entry("last", "Zeta Example", "location"),
    entry("b", "Same Title", "character"),
    entry("a", "Same Title", "faction"),
  ];
  const order = ["a", "b", "last"];
  assert.deepEqual(ids(articles, "same"), ["a", "b"]);
  assert.deepEqual(ids(articles), order);
  assert.deepEqual(ids(articles, "   "), order);
  assert.deepEqual(ids(articles, "no such title"), []);
  assert.deepEqual(ids([], "sample"), []);
});

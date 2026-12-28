import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { articleTemplates } from "../scripts/article-templates.mjs";
import { alerionPreview } from "../scripts/map-demo.mjs";

const modules = await Promise.all(["templates.js", "codex.js", "model.js", "article.js", "retire.js"].map(
  (file) => readFile(new URL(`../src/${file}`, import.meta.url), "utf8"),
));
const { WikiArticle, WikiModel, WikiRetire } = runInNewContext(
  `${modules.join("\n")}\n({ WikiArticle, WikiModel, WikiRetire })`,
  { WIKI_ARTICLE_TEMPLATES: articleTemplates, atob },
);

test("inline links use stable IDs, resolve renamed titles, and contribute backlinks", () => {
  const fixture = structuredClone(alerionPreview);
  const source = fixture.articles.find(({ id }) => id === "sample-site-a");
  const target = fixture.articles.find(({ id }) => id === "sample-faction");
  source.summary = "";
  source.body = "Meet [[article:sample-faction]] and [[article:sample-faction|the crew]]. [[field note]]";
  source.links = [target.id];
  target.title = "Renamed Sample Faction";
  const workspace = WikiModel.validateWorkspace(fixture);
  const article = workspace.articles.find(({ id }) => id === source.id);

  assert.equal(article.body, source.body);
  assert.equal(WikiArticle.summary(workspace, article).text,
    "Meet Renamed Sample Faction and the crew. [[field note]]");
  assert.deepEqual(Array.from(WikiModel.getOutgoing(workspace, article)), ["sample-faction", "sample-site-b"]);
  assert.deepEqual(Array.from(WikiModel.getBacklinks(workspace, target.id), ({ id }) => id),
    ["sample-site-a"]);
});

test("publication and retirement strip private inline labels and destinations", () => {
  const fixture = structuredClone(alerionPreview);
  const source = fixture.articles.find(({ id }) => id === "sample-site-a");
  const draft = fixture.articles.find(({ id }) => id === "sample-character");
  const restricted = fixture.articles.find(({ id }) => id === "sample-faction");
  const publicEntry = fixture.articles.find(({ id }) => id === "sample-event");
  draft.editorial = { status: "draft" };
  restricted.editorial = { status: "restricted" };
  source.body = `See [[article:${draft.id}|draft label]] and [[article:${restricted.id}|hidden label]].\n`
    + `## [[article:${publicEntry.id}]]\nThis section stays readable.`;
  const workspace = WikiModel.validateWorkspace(fixture);
  const published = WikiModel.forReader(workspace);
  const publishedArticle = published.articles.find(({ id }) => id === source.id);
  assert.equal(publishedArticle.body,
    `See […] and […].\n## [[article:${publicEntry.id}]]\nThis section stays readable.`);
  assert.doesNotThrow(() => WikiModel.validateWorkspace(published));

  const impact = WikiRetire.review(workspace, restricted.id);
  assert.equal(impact.inbound.find(({ article }) => article.id === source.id).inlineLinked, true);
  const retired = WikiModel.validateWorkspace(WikiRetire.remove(workspace, restricted.id));
  const retiredArticle = retired.articles.find(({ id }) => id === source.id);
  assert.match(retiredArticle.body, /draft label.*\[…\]/);
  assert.doesNotMatch(retiredArticle.body, /sample-faction|hidden label/);
});

test("dangling well-formed inline destinations are rejected and ordinary brackets remain text", () => {
  const fixture = structuredClone(alerionPreview);
  const article = fixture.articles.find(({ id }) => id === "sample-site-a");
  article.body = "Here are [[editor notes]] with [[article:unresolved/path]].";
  assert.doesNotThrow(() => WikiModel.validateWorkspace(fixture));
  article.body += " See [[article:missing-id]].";
  assert.throws(() => WikiModel.validateWorkspace(fixture), /refers to unknown article "missing-id"/);
});

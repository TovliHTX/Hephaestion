import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../src/registry.js", import.meta.url), "utf8");
const WikiRegistry = runInNewContext(`${source}\nWikiRegistry`);

test("registry preview preserves source IDs and distinguishes same-name records", () => {
  const input = {
    schema_version: "1.0",
    registry: "Test registry",
    characters: [
      { id: "TEST-001", name: "River", epithet: "The Surveyor", role: "Cartographer", life_status: "Living" },
      { id: "TEST-002", name: "river", epithet: "The Archivist", rank: "Senior archivist", legacy: {} },
    ],
  };
  const before = JSON.stringify(input);
  const preview = WikiRegistry.analyze(input);

  assert.equal(preview.shape, "Character registry 1.0");
  assert.deepEqual(Array.from(preview.rows, ({ id, epithet, role, status }) => [id, epithet, role, status]), [
    ["TEST-001", "The Surveyor", "Cartographer", "Living"],
    ["TEST-002", "The Archivist", "Senior archivist", "Legacy profile"],
  ]);
  assert.ok(preview.rows.every((row) => row.duplicateName && !row.duplicateId));
  assert.equal(JSON.stringify(input), before);
});

test("missing, duplicate, and unsuitable IDs are visible for review", () => {
  const preview = WikiRegistry.analyze({
    schema_version: 1,
    characters: [
      { id: "TEST-001", name: "Aster" },
      { id: "TEST-001", name: "Bramble" },
      { id: null, name: "Clover" },
      { id: 2, name: "Dune" },
      { id: " source id " },
    ],
  });

  assert.deepEqual(Array.from(preview.rows, ({ duplicateId }) => duplicateId), [true, true, false, false, false]);
  assert.equal(preview.rows[2].id, "");
  assert.equal(preview.rows[2].invalidId, false);
  assert.equal(preview.rows[3].invalidId, true);
  assert.equal(preview.rows[4].id, " source id ");
  assert.equal(preview.rows[4].invalidId, true);
  assert.equal(preview.rows[4].name, "");
});

test("unmapped values and relationship details are excluded from the preview", () => {
  const preview = WikiRegistry.analyze({
    schema_version: "1.0",
    file_note: "sample-private-file-value",
    characters: [
      {
        name: "Harbor",
        roles: ["Guide", "Scribe"],
        secret_role: "sample-private-role-value",
        relationships: { mentor: "sample-unresolved-link" },
        canon: {
          cross_references: ["sample-unresolved-cross-reference"],
          open_questions: ["sample-private-question"],
        },
      },
      { name: "Ivy", cross_references: [], relationships: {} },
    ],
  });

  assert.equal(preview.rows[0].role, "Guide, Scribe");
  assert.equal(preview.rows[0].linkReview, true);
  assert.equal(preview.rows[1].linkReview, false);
  assert.deepEqual(Array.from(preview.additionalFields), ["File field file_note", "secret_role"]);
  assert.doesNotMatch(JSON.stringify(preview), /sample-private|sample-unresolved/);
});

test("bare and grouped legacy arrays can be previewed without inventing IDs", () => {
  const bare = WikiRegistry.parse("\uFEFF" + JSON.stringify([{ name: "Jade", position: "Example position" }]));
  assert.equal(bare.shape, "Legacy character list");
  assert.equal(bare.rows[0].id, "");
  assert.deepEqual(Array.from(bare.additionalFields), ["position"]);

  const groups = WikiRegistry.analyze({
    legendary_figures: [{ name: "Kestrel" }],
    council: [{ name: "Lark" }],
    current_leaders: [{ role: "Unidentified leader" }],
    coordinates: [1, 2],
  });
  assert.equal(groups.shape, "Legacy group file");
  assert.deepEqual(Array.from(groups.rows, ({ group, name }) => [group, name]), [
    ["legendary figures", "Kestrel"],
    ["council", "Lark"],
    ["current leaders", ""],
  ]);
  assert.deepEqual(Array.from(groups.additionalFields), ["File field coordinates"]);
});

test("unrecognized layouts, unsupported versions, and invalid rows get useful errors", () => {
  assert.throws(() => WikiRegistry.parse("{"), /not valid JSON/);
  assert.throws(() => WikiRegistry.analyze(null), /character registry or a list/);
  assert.throws(() => WikiRegistry.analyze({ positions: [{ x: 1, y: 2 }] }), /no character list/);
  assert.throws(() => WikiRegistry.analyze([{ x: 1 }]), /no named character records/);
  assert.throws(() => WikiRegistry.analyze({ schema_version: "2.0", characters: [] }), /version is unsupported/);
  assert.throws(() => WikiRegistry.analyze({ schema_version: "1.0", characters: {} }), /needs a characters array/);
  assert.throws(() => WikiRegistry.analyze({ legendary_figures: [null] }), /Record 1 in legendary figures/);
});

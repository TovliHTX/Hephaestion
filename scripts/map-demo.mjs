import { readFile } from "node:fs/promises";
import { articleTemplates, loreArticleTemplates } from "./article-templates.mjs";
import { withFactionSamples } from "./faction-samples.mjs";
import { primaryMapFixture, readerMapFixture } from "./map-scale-fixture.mjs";
import { showcasePeople } from "./showcase-people.mjs";
import { showcasePlaces } from "./showcase-places.mjs";
import { templateShowcase } from "./template-showcase.mjs";
import { timelineDemo } from "./timeline-demo.mjs";

// Small raster diagram drawn for this fixture. It depicts no setting geography.
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAANAAAAB6CAMAAAD5/S3OAAAAD1BMVEXk8O/w9vbs4L2gmHTWxJolmOwQAAAEHUlEQVR42u2c61bDIAyAu5L3f2aPR20h5AYE6Gb4pXO4fCXkAsmO14eN43WU491/D6AACqAACqAACqAACqAACqB5QJEPhcoFUAAFUAD9V6BEjgcBETJJ70/c2A4kiCTMTymd1LDOnwd0YRAiiUAnM2zzpwFRT/qSiJ/P8+REe4BokeT5SQK6kTYA8TtBmq/wXEjrgVjJZIHKWXAP9B+W50OYJxfpWx52WoVSz/8hWpsPJUKykoicf00rVoR4qdnRDgIVPIRIWJzbxP+9lVJWCWk6ECVDSZSouEDiQXp3miMPj1DnpDWnVDuChFU4bZGmAglPmiBSpJb+2BA5jADJmiNKW72DMNoYaTZQvhP0rS3+/UYpkZDBTDOBch26PhY9ZJko4+EfQ000CSjfEhkPkoEhwtziypZIk4ASyXMCtTVOKsJRNBPpXVMo1BWM5haL0hyCiCARVtHg1fyASgNM7wTCfln8jW2RfIHw8oCq+WbLLRp1NrgbA0rc8kihQh8PMuGs2g0BsTjkztZpoMnz2mK7oynzSerzMwZqAMYlZIgc8iFe2wR/w6AYNxi7SPIKmSMDi+9jtaqZRCLyAeKUX5ESulEEtRMOIs2hTpu2uY46TPIE6vM3XkS/Pw0DkScHq3AKtQNsuLuA6DOadTh5TIh1rhNoN88dynsAUZn2YpwsancE4iLR+TCCnesAqhdoIQ/2YTAOdFuE9bYN2CB+CAgfHSyjERxSP1ClcLDUCLA8w0AAe2IDhac5H9qzQEziYbh3elmvS7byQMNthHqGsMEi4OPgkm/gkIS4x1mzQILdPrUbPbGOIJHn6usia+CrBTqA0q4cCFp47EAsz2wi3j+kkbNtgWcyEb1dr6KoPqAk8sw1DlB9QlHh1QVE35asIQKcJtjL1fQMVbidm0QEVSLnUnhRrVB2BzpzI1F5nE/xUknE3JsCHp7pgjOQVP0FQ9cJ/EUenBSPX3mZQAR9Fz6A7vHLxSafmieQNxF/FVGvGNwmwbN/yJVIuntkV7K5WE7JhwqipDrbvssvaS/5l2j+MtS1VI1EXTinqXKk8UyhrCwviHirDZ08eDPNADpKVy2W8jLFO+gEmfNY1avG2p7BOgUbEelT6rISUHDW1G1LSHngJ/BUXrbWtZWtAiaiO5YFbSeBhLOkEF0k4jeG0TLsaLdpIGq0dLsaosgmJtlBgRXnKS1rSiU24HSa1bXH9ODJFcKYp+LqNtMTgRKdqyOeF9d+5ySPX1MhKgbKG07yY0ImtHKTx7FLst4YKCBw2SMLv09B69lKPenN1u9TUJvqjnfrNFb6Ho83BGJ8TEMzxrN6wdlGIT+zvKO5vcZqaGh6brd+e2/4w4EKrONjgOIbLwIogAIogAJoUT4U3y8XKhdAARRAARRAHwf0BaTCVFipnKLlAAAAAElFTkSuQmCC";

// Small geometric fixtures for the article's static and animated media paths.
const still = {
  image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAaCAMAAADyku75AAAADFBMVEXs8+s0aE2jwKvNqGJCuJZkAAAASklEQVR4nNXSQQoAIAhEUcf7HzoiIgrM765cPxDHMftzJOqYlJDsyD2nw+VyukQudqe7i+XpQokhXs2P4fEUAucv5KUo1IwX97lpjeABOQCYv1gAAAAASUVORK5CYII=",
  alt: "Green diamond on a pale background",
  caption: "Still-image placeholder",
};

const animation = {
  image: "data:image/gif;base64,R0lGODlhGAAQAIEAAOzz6zRoTaPAq82oYiH/C05FVFNDQVBFMi4wAwEAAAAh+QQEMgAAACwAAAAAGAAQAAAC/wRBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEATDMARBEARBEARBEARBEARBEAzDMAxBEARBEARBEARBEARBEAzDMAxFURRFURRFEQRBEARBEAzDMAxBEARBEARBEARBEARBEATDMARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBECIEQRAEQRAEQRAEQRAEQRAEQRAEQRAEQRAEQRAEQRAEQRAFACH5BAQyAAAALAAAAAAYABAAAAL/BEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQDMMQBEEQBEEQBEEQBEEQBEEwDMMwBEEQBEEQBEVRFEVRFEUxDMMwBEEQBEEQBEEQBEEQBEEwDMMwBEEQBEEQBEEQBEEQBEEQDMMQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQBEEQIgRBEARBEARBEARBEARBEARBEARBEARBEARBEARBEARBEAUAOw==",
  alt: "A dot alternates between two positions on a short line",
  caption: "Animated GIF placeholder",
};

function sampleEntry(id, typeId, title, summary, lines, values, media = []) {
  return { id, typeId, title, summary, body: lines.join("\n\n"), aliases: [], links: [], values, media };
}

function samplePlace(id, title, summary, position, related, media) {
  return sampleEntry(id, "demo-place", title, summary, [
    "This sample article demonstrates navigation from a map pin to an article and back.",
    "## Location",
    `This is the ${position} sample location on the demonstration map.`,
    "### Map marker",
    "The numbered marker opens this location’s details on the map. Its lore card uses this article’s summary and facts.",
    "## Related location",
    "The nearby sample location is linked in the infobox.",
  ], { "demo-position": position, "demo-related": related }, media);
}

function sampleType(id, templateId, sampleFields) {
  const template = articleTemplates.find((entry) => entry.id === templateId);
  const existing = new Set(sampleFields.map(({ name }) => name.toLowerCase()));
  const additional = template.fields.filter(({ name }) => !existing.has(name.toLowerCase()));
  return { id, name: template.name, fields: [...sampleFields, ...additional] };
}

const additionalTopics = [
  {
    type: { id: "demo-group", name: "Group", fields: [] },
    article: { id: "sample-group", title: "Sample Survey Group", summary: "A non-canon example of an informal group.", related: "sample-profession" },
  },
  {
    type: { id: "demo-race", name: "Race", fields: [] },
    article: { id: "sample-race", title: "Sample Race", summary: "A non-canon example of a people described in the Codex.", related: "sample-region" },
  },
  {
    type: { id: "demo-geography", name: "Geography", fields: [] },
    article: { id: "sample-region", title: "Sample Survey Region", summary: "A non-canon region on the demonstration map.", related: "sample-group", aliases: ["Test Basin"] },
  },
  {
    type: { id: "demo-fauna", name: "Fauna", fields: [] },
    article: { id: "sample-fauna", title: "Sample Field Creature", summary: "A non-canon example of a fauna entry.", related: "sample-region" },
  },
  {
    type: { id: "demo-profession", name: "Profession", fields: [] },
    article: { id: "sample-profession", title: "Sample Surveyor", summary: "A non-canon example of a profession.", related: "sample-group" },
  },
];

export const mapDemo = {
  schemaVersion: 1,
  id: "map-demo",
  title: "Hephaestion Map Demo",
  appearance: {
    introduction: "This demonstration uses non-canon articles, locations, and map art.",
    theme: "paper",
    background: "grain",
  },
  types: [
    sampleType("demo-place", "location", [
      { id: "demo-position", name: "Map position", kind: "text" },
      { id: "demo-related", name: "Nearby sample", kind: "reference" },
    ]),
    sampleType("demo-character", "character", [
      { id: "demo-role", name: "Role", kind: "text" },
      { id: "demo-character-location", name: "Location", kind: "reference" },
    ]),
    sampleType("demo-event", "event", [
      { id: "demo-date", name: "Date", kind: "text" },
      { id: "demo-event-location", name: "Location", kind: "reference" },
    ]),
    sampleType("demo-faction", "faction", [
      { id: "demo-purpose", name: "Purpose", kind: "text" },
      { id: "demo-contact", name: "Contact", kind: "reference" },
    ]),
    ...additionalTopics.map(({ type }) => type),
  ],
  articles: [
    sampleEntry("sample-character", "demo-character", "Sample Character", "Example of an article with a role and linked location.", [
      "## Background",
      "This sample stands in for a character's biography.",
      "### Connections",
      "For an example of a link in the article text, open [[article:sample-site-a]].",
      "## Current Status",
      "An optional section for a current figure.",
    ], { "demo-role": "Example role", "demo-character-location": "sample-site-a", "character-era": "Example era" }),
    sampleEntry("sample-faction", "demo-faction", "Sample Faction", "Example of an article about a group.", [
      "## Purpose",
      "This section can describe a group's aims.",
      "### Members",
      "The infobox links to an example member.",
    ], { "demo-purpose": "Example purpose", "demo-contact": "sample-character" }),
    {
      ...sampleEntry("sample-event", "demo-event", "Sample Event", "Example of an article documenting an event.", [
        "## Summary",
        "This section can record what happened.",
        "### Context",
        "The infobox links to the event's location.",
      ], { "demo-date": "Example date", "demo-event-location": "sample-site-b" }),
      featured: true,
      chronology: { label: "c. 120–100 years ago", start: 120, end: 100, approximate: true },
    },
    {
      ...sampleEntry("sample-undated", "demo-event", "Sample Undated Tradition", "An example of a tradition without a reliable date.", [
        "## Account",
        "This placeholder shows how an undated tradition can be represented.",
      ], {}),
      codexCategory: "history",
      chronology: { label: "Date unknown", start: null, end: null, approximate: true },
    },
    {
      ...sampleEntry("sample-survey-entry", "demo-event", "Sample Early Survey", "A dated, non-canon history entry.", [
        "## Account",
        "This example represents a dated research note in the historical record.",
      ], {}),
      codexCategory: "history",
      chronology: { label: "240 years ago", start: 240, end: null, approximate: false },
    },
    samplePlace("sample-site-a", "Sample Site A", "The example pin on the west side of the map.", "western", "sample-site-b", [still, animation]),
    samplePlace("sample-site-b", "Sample Site B", "The example pin on the east side of the map.", "eastern", "sample-site-a", [animation]),
    ...additionalTopics.map(({ type, article }) => ({
      ...sampleEntry(article.id, type.id, article.title, article.summary, [
        "## Overview", "This article is a demo fixture for browsing and linking.",
      ], {}),
      aliases: article.aliases ?? [],
      links: [article.related],
    })),
    ...showcasePeople,
    ...showcasePlaces,
    ...timelineDemo,
  ],
  map: {
    image,
    alt: "Example map with a simple land outline on a square grid",
    pins: [
      { articleId: "sample-site-a", x: 0.35, y: 0.51 },
      { articleId: "sample-site-b", x: 0.66, y: 0.42 },
      { articleId: "sample-region", x: 0.88, y: 0.20 },
      { articleId: "demo-beacon-harbor", x: 0.54, y: 0.86 },
    ],
  },
};

function alerionFixture({ articles, map }) {
  return {
    ...mapDemo,
    id: "alerion-working-preview",
    title: "Continent of Alerion",
    types: [...mapDemo.types, ...loreArticleTemplates.map(({ id, name, fields }) => ({ id, name, fields }))],
    articles: [...templateShowcase, ...mapDemo.articles, ...articles],
    map,
    appearance: {
      ...mapDemo.appearance,
      introduction: "The map and sample articles in this preview are non-canon.",
    },
  };
}

export const alerionPreview = alerionFixture(primaryMapFixture);
const readerPreview = alerionFixture(readerMapFixture);
const alerionArtwork = await readFile(new URL("../src/artwork/alerion.webp", import.meta.url), "base64");
export const alerionReaderPreview = withFactionSamples({
  ...readerPreview,
  articles: readerPreview.articles.map((article) => {
    if (article.id !== "sample-site-a" && article.id !== "sample-site-b") return article;
    const position = article.values["demo-position"];
    return {
      ...article,
      summary: `A non-canon location on the ${position} side of the separate map demo’s chart.`,
      body: [
        "This sample article demonstrates how a location entry can be organized.",
        "## Location",
        `The separate map demo places this sample site on the ${position} side of its chart.`,
        "### Map marker",
        "The map demo uses this entry to illustrate a lore card built from an article’s summary and facts.",
        "## Related location",
        "The infobox links to the other sample site.",
      ].join("\n\n"),
      values: { ...article.values, "demo-position": `${position} side of the separate map demo’s chart` },
    };
  }),
  map: {
    image: `data:image/webp;base64,${alerionArtwork}`,
    alt: "Engraved map of the Continent of Alerion, showing coastlines, islands, rivers, mountains, and forests.",
    pins: [],
  },
  appearance: {
    ...readerPreview.appearance,
    introduction: "From the reed beds of Fen Veloth to the Dwarven halls beneath the mountains, explore Alerion through its people and places. This preview includes non-canon sample articles.",
  },
});

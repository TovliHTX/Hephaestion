import { ionaValeArt } from "./pixel-art.mjs";

export const showcasePeople = [
  {
    id: "demo-iona-vale",
    typeId: "demo-character",
    title: "Iona Vale",
    aliases: ["I. Vale"],
    summary: "Harbor surveyor and expedition lead in the non-canon beacon restoration demo.",
    body: `## Background

Iona Vale learned harbor surveying by tracing why familiar marks looked different from a boat and from the quay. At [[article:demo-beacon-harbor]], she kept separate sighting notes for each vantage point so later crews could repeat them.

## Beacon expedition

Vale directed the [[article:demo-night-survey]]. The shore team kept the temporary amber lamp at a fixed height while the boat crew marked where it first became visible on the approach.

### Working relationships

Vale led the field party for the [[article:demo-beacon-circle]]. She left the permanent watch records with the [[article:demo-signal-keeper|signal keepers]], who would repeat the approach observations after repairs.`,
    links: [],
    values: {
      "demo-role": "Harbor surveyor",
      "character-rank": "Expedition lead",
      "character-affiliation": "demo-beacon-circle",
      "demo-character-location": "demo-beacon-harbor",
    },
    media: [ionaValeArt],
  },
  {
    id: "demo-beacon-circle",
    typeId: "demo-faction",
    title: "Beacon Circle",
    aliases: ["Harbor Beacon Circle"],
    summary: "A volunteer association that restores harbor marks and keeps repair records in the non-canon demo.",
    body: `## Purpose

The Beacon Circle cares for the approach marks around [[article:demo-beacon-harbor]]. It records what crews can see from the water and uses their observations to decide which repairs to undertake first.

## Beacon restoration

The old lens was still repairable. Based on the [[article:demo-night-survey]], the Circle also proposed a low approach marker for boats entering the inlet before the main lamp came into view.

### Work assignments

[[article:demo-iona-vale]] coordinated the survey. The [[article:demo-signal-keeper|signal keepers]] took charge of the recurring checks, while other volunteers repaired the lens and prepared the approach marker.`,
    links: ["demo-windglass-coast"],
    values: {
      "demo-purpose": "Maintain harbor marks and document repairs",
      "faction-seat": "demo-beacon-harbor",
      "demo-contact": "demo-iona-vale",
    },
    media: [],
  },
  {
    id: "demo-signal-keeper",
    typeId: "demo-profession",
    title: "Signal Keeper",
    aliases: ["Beacon watchkeeper"],
    summary: "A keeper who checks navigation marks and records sighting conditions in the non-canon harbor demo.",
    body: `## Duties

A signal keeper checks that a harbor mark shows the expected light, remains visible from the water, and can be identified in the watch log. A missed sighting records an observation for the next watch to verify.

## Watch records

The keeper notes the vantage point, tide, visibility, and the first confirmed sighting. Shore and boat reports stay separate so the [[article:demo-beacon-circle]] can compare them when planning repairs.

### Field example

During the [[article:demo-night-survey]], the temporary amber lamp gave both teams a common sightline. The same check could later show whether the repaired beacon and low approach marker were visible in the intended order.`,
    links: ["demo-beacon-harbor"],
    values: {},
    media: [],
  },
];

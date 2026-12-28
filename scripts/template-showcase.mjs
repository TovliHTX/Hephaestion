function sampleArticle(id, typeId, title, summary, body, values) {
  return {
    id, typeId, title,
    summary: `Non-canon demo. ${summary}`,
    body: `This non-canon sample illustrates a Hephastion article template.\n\n${body}`,
    values,
    aliases: [], links: [], media: [],
  };
}

export const templateShowcase = [
  sampleArticle("demo-ebbwater-compact", "polity", "Ebbwater Compact",
    "A chartered harbor league with a rotating council and a shared pilot service.",
    `## Territory and jurisdiction

The compact administers public quays and marked channels near [[article:demo-beacon-harbor]]. Its pilots service the approaches to [[article:demo-ternstep-shoals]], but the charter does not grant control of the open coast.

## Government

Each member quay sends a delegate to approve the maintenance budget. A different delegate chairs the council each season.

### Institutions and offices

The [[article:demo-inlet-charting-office]] publishes the council's pilot notices. The [[article:demo-beacon-circle]] remains a separate volunteer association.

## History

The participating quays adopted a shared chart register during the [[article:demo-beacon-renewal-period]].`,
    {
      "polity-kind": "Chartered harbor league",
      "polity-government": "Rotating council of quay delegates",
      "polity-seat": "demo-beacon-harbor",
    }),
  sampleArticle("demo-inlet-charting-office", "organization", "Inlet Charting Office",
    "A public office that reconciles pilot notes, tide readings, and marker changes into harbor charts.",
    `## Purpose and remit

The office issues chart corrections for [[article:demo-ebbwater-compact|the compact's marked channels]]. It records disputed soundings separately until a pilot can repeat them.

## Structure and membership

A chart clerk maintains the register, and two harbor pilots check each notice before copies are posted on the public quay.

### Offices and seats

The public chart desk is at [[article:demo-beacon-harbor]]. The office keeps intake notes separate from the final charts so a correction can be traced to its observers.

## History and relationships

The record of the [[article:demo-night-survey]] became an early example of how the office pairs shore and boat observations.`,
    {
      "organization-kind": "Public charting office",
      "organization-parent": "demo-ebbwater-compact",
      "organization-seat": "demo-beacon-harbor",
    }),
  sampleArticle("demo-ternstep-shoals", "geographic-feature", "Ternstep Shoals",
    "A chain of shallow gravel banks off the Windglass Coast.",
    `## Location and extent

The shoals line the outer approach to [[article:demo-beacon-harbor]] on the [[article:demo-windglass-coast]]. Their exposed banks trace a loose crescent at low tide.

## Physical characteristics

Gravel ridges shift after heavy seas. Two submerged gaps separate the larger banks, and neither gap stays deep enough to serve as a reliable channel.

### Routes and nearby places

Pilots steer south of the outer bank before turning toward the harbor's approach lights. The [[article:demo-inlet-charting-office]] publishes notices when surveyed depths change.`,
    {
      "geographic-feature-kind": "Intertidal gravel shoals",
      "geographic-feature-region": "demo-windglass-coast",
      "geographic-feature-anchor": "demo-beacon-harbor",
    }),
  {
    ...sampleArticle("demo-beacon-renewal-period", "era", "Beacon Renewal Period",
      "A roughly twenty-year span when several quays standardized navigation lights and pilot records.",
      `## Period and scope

The period covers the first shared harbor surveys through the adoption of common maintenance records on the [[article:demo-windglass-coast]]. Its start and end are approximate because the quays adopted the new practices at different times.

## Major developments

The [[article:demo-ebbwater-compact]] consolidated notices at a public chart desk, while independent crews continued repairing individual lights.

### Key events

During the [[article:demo-night-survey]], crews tested how far an amber lamp could be seen from the water. Their observations helped establish a low approach marker at the bend.

## Transition and legacy

By the end of the period, keepers routinely compared shore and boat reports after repairs and storms.`,
      {
        "era-scope": "Regional maritime navigation",
        "era-region": "demo-windglass-coast",
        "era-polity": "demo-ebbwater-compact",
      }),
    chronology: { label: "c. 72–52 years ago", start: 72, end: 52, approximate: true },
  },
  sampleArticle("demo-first-lantern-observance", "culture-beliefs", "First-Lantern Observance",
    "A harbor custom that marks the first evening after the approach lights are checked for winter.",
    `## Overview

On the first clear evening after the winter check, households at [[article:demo-beacon-harbor]] place a shaded lamp in a shore-facing window. Participants describe it as a thank-you to the crews who maintain the channel marks.

## Practices and observances

The public quay keeps its lamps unlit until the harbor beacon is visible. The household lamps are screened from the water so they cannot be mistaken for approach lights.

### Practitioners and institutions

The [[article:demo-beacon-circle]] announces the date, and [[article:demo-signal-keeper|signal keepers]] check that the extra lamps do not interfere with navigation.

## Origins and variants

One account ties the custom to the [[article:demo-night-survey]]. Another credits older winter watches. The precise origin is uncertain in this example.`,
    {
      "culture-beliefs-kind": "Seasonal harbor observance",
      "culture-beliefs-community": "demo-beacon-circle",
      "culture-beliefs-place": "demo-beacon-harbor",
    }),
];

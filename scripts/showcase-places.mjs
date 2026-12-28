import { beaconHarborArt, nightSurveyArt } from "./pixel-art.mjs";

const surveyDate = "c. 65–60 years ago";

export const showcasePlaces = [
  {
    id: "demo-beacon-harbor",
    typeId: "demo-place",
    title: "Beacon Harbor",
    summary: "A tidal harbor where crews restored the inlet light to guide boats past the outer shoals. Non-canon demo.",
    aliases: ["Glasswater Harbor"],
    body: [
      "Beacon Harbor lies at the mouth of a shallow inlet on the [[article:demo-windglass-coast]]. At low water, the taller masts can still see the harbor light from the channel, while smaller boats lose it behind the outer ledge.",
      "## Geography",
      "The sheltered landing sits behind a curved shingle bank. Boats coming off the coast turn around the bank and line up with the quay before they enter the narrow channel.",
      "### The inlet light",
      "The stone light tower stands above the quay. A low marker at the channel bend gives boats a second light to line up with the tower.",
      "## Restoration",
      "The [[article:demo-beacon-circle]] commissioned the [[article:demo-night-survey]] after several crews reported that they could see the tower only after making the turn. [[article:demo-iona-vale]] used the survey notes to plan repairs to the old lens and choose a site for the low marker.",
    ].join("\n\n"),
    links: [],
    values: {
      "location-kind": "Tidal harbor",
      "location-parent": "demo-windglass-coast",
      "location-affiliation": "demo-beacon-circle",
    },
    featured: true,
    media: [beaconHarborArt],
  },
  {
    id: "demo-night-survey",
    typeId: "demo-event",
    title: "Night Survey",
    summary: "A harbor expedition that tested an amber lamp from shore and sea before restoring the old inlet light. Non-canon demo.",
    aliases: ["Amber Survey"],
    body: [
      "Crews conducted the Night Survey to find out which parts of the approach to [[article:demo-beacon-harbor]] were visible after dark.",
      "## Preparation",
      "The [[article:demo-beacon-circle]] supplied a temporary amber lamp. The crews agreed to record the tide and the boat's position whenever the light vanished or came back into view.",
      "### Participants",
      "[[article:demo-iona-vale]] coordinated the boat and shore crews. The [[article:demo-signal-keeper|signal keepers]] relayed observations from the quay.",
      "## Findings",
      "Pairs of observers repeated the run at two tide heights. From a low deck, the outer ledge cut off the tower light just before the bend. A portable lamp below the tower stayed visible from that stretch of water.",
      "## Aftermath",
      "The crews repaired the tower lens and installed a permanent low marker at the bend. Their sighting notes gave later keepers a route for checking both lights after storms.",
    ].join("\n\n"),
    links: [],
    values: {
      "demo-date": surveyDate,
      "demo-event-location": "demo-beacon-harbor",
    },
    featured: true,
    chronology: { label: surveyDate, start: 65, end: 60, approximate: true },
    media: [nightSurveyArt],
  },
  {
    id: "demo-windglass-coast",
    typeId: "demo-geography",
    title: "Windglass Coast",
    summary: "A stretch of shingle banks and tidal channels on the approach to Beacon Harbor. Non-canon demo.",
    aliases: ["Windglass Reach"],
    body: [
      "The Windglass Coast takes its name from the smooth glass that washes onto its shingle banks after winter storms.",
      "## Landforms",
      "Low dunes shelter the inlets. Outside them, ledges and shoals appear as the tide falls, while storm runs can reshape the shingle banks that mark the entrances.",
      "## Navigation",
      "Crews follow the shore until they reach the channel into [[article:demo-beacon-harbor]]. The paired lights established after the [[article:demo-night-survey]] help small boats find the turn from the open water.",
    ].join("\n\n"),
    links: [],
    values: {},
    featured: true,
  },
];

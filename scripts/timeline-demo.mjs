// Non-canon fixtures for testing dense and sparse stretches of the same timeline.
const entries = [
  {
    id: "open-water-record", title: "First Open-Water Record", start: 900, history: true,
    summary: "An early account marks the outer shoals.",
    account: "The writer recorded which headland disappeared first during a crossing of the Windglass Coast.",
  },
  {
    id: "coast-markers", title: "Coastline Markers Erected", start: 730, history: true,
    summary: "Crews mark two headlands above the inlet.",
    account: "The shore crews used pale stone for the western marker and left the eastern marker dark.",
  },
  {
    id: "shared-charts", title: "First Shared Charts", start: 480, end: 470, history: true, featured: true,
    summary: "Harbor crews compare their sketches of the inlet.",
    account: "The shared charts marked the same shoals but retained different alignments for high and low water.",
  },
  {
    id: "harbor-watch", title: "Harbor Watch Established", start: 320, history: true,
    summary: "A regular watch begins recording sightings.",
    account: "The watch kept a log at the quay. Its earliest entries name the marks that were visible from shore.",
  },
  {
    id: "winter-warning", title: "Winter Shoals Warning", start: 198,
    summary: "A winter report warns that the shoals had shifted.",
    account: "Local crews drew a new approach in the margin of the harbor chart and left it there for the next watch to check.",
  },
  {
    id: "sounding-trial", title: "Keel Sounding Trial", start: 160,
    summary: "Crews compare depth measurements taken at two tide heights.",
    account: "The paired results let keepers label which readings could be compared without knowing the tide at the time.",
  },
  {
    id: "quay-marker", title: "Second Quay Mark Set", start: 126,
    summary: "A second mark gives crews a reference point from the water.",
    account: "It stood far enough from the original mark that crews could check whether they had passed the bank.",
  },
  {
    id: "watch-notes", title: "Watchkeepers Compare Notes", start: 113,
    summary: "Two watch logs record different sighting conditions.",
    account: "The shore watch blamed low cloud for a missed sighting. The boat log pointed to the height of the outer bank.",
  },
  {
    id: "trial-beacon", title: "Trial Beacon Lit", start: 92,
    summary: "A temporary lamp is tested below the old light.",
    account: "Keepers wrote down when the two lights came into view as a boat rounded the ledge.",
  },
  {
    id: "first-approach-trial", title: "First Approach Trial", start: 75,
    summary: "A boat crew records its first sighting of the inlet light.",
    account: "The crew began offshore and logged its position at each change of heading.",
  },
  {
    id: "second-approach-trial", title: "Second Approach Trial", start: 73,
    summary: "A second crew repeats the run near low tide.",
    account: "The keepers moved the shore observation post to match the line noted in the boat log.",
  },
  {
    id: "third-approach-trial", title: "Third Approach Trial", start: 71,
    summary: "The third run separates clear and poor sighting conditions.",
    account: "The report kept the previous route and recorded visibility at each mark before comparing results.",
  },
  {
    id: "replacement-lens", title: "Replacement Lens Fitted", start: 37,
    summary: "The Beacon Circle fits a replacement lens to the light.",
    account: "The first post-repair watch repeated the oldest approach run still recorded in the log.",
  },
  {
    id: "marker-renewed", title: "Low Approach Marker Renewed", start: 22,
    summary: "A damaged marker is replaced at the channel bend.",
    account: "The new marker stayed in the same position so the keepers could compare their new sighting notes with the earlier ones.",
  },
  {
    id: "watch-index", title: "Harbor Watch Index Compiled", start: 4,
    summary: "The watch creates an index to its surviving reports.",
    account: "Entries can be found by tide height or vantage point, including several accounts copied from older books.",
  },
  {
    id: "logbook-fragment", title: "Anonymous Logbook Fragment", start: null,
    label: "Date unconfirmed", history: true,
    summary: "A detached logbook leaf records a failed sighting.",
    account: "The leaf mentions the channel bend, but neither the written tide nor the names on it establish its date.",
  },
];

export const timelineDemo = entries.map(({
  id, title, start, end = null, label = "", summary, account, history = false, featured = false,
}) => ({
  id: `demo-time-${id}`,
  typeId: "demo-event",
  title,
  summary: `${summary} Non-canon demo.`,
  body: `## Account\n\n${account}`,
  aliases: [],
  links: [],
  values: { "demo-event-location": "demo-beacon-harbor" },
  codexCategory: history ? "history" : "event",
  featured,
  chronology: { label, start, end, approximate: false },
}));

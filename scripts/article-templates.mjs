const standardArticleTemplates = [
  {
    id: "location",
    name: "Location",
    fields: [
      { id: "location-kind", name: "Location type", kind: "text" },
      { id: "location-parent", name: "Parent location", kind: "reference" },
      { id: "location-affiliation", name: "Governing faction", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Geography", prompt: "Describe where this place sits and what someone would notice there." },
      { level: 3, title: "Places within", prompt: "Name settlements, landmarks, or districts within this place, where known." },
      { level: 2, title: "History", prompt: "Record the events or changes that shaped this place." },
    ],
  },
  {
    id: "character",
    name: "Character",
    fields: [
      { id: "character-role", name: "Role", kind: "text" },
      { id: "character-rank", name: "Rank", kind: "text" },
      { id: "character-affiliation", name: "Affiliation", kind: "reference" },
      { id: "character-era", name: "Era", kind: "text" },
      { id: "character-home", name: "Home location", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Background", prompt: "Record the experiences that shaped this character." },
      { level: 2, title: "Career", prompt: "Record the roles, appointments, and activities supported by the sources." },
      { level: 3, title: "Relationships", prompt: "Note the people or groups that influence the character’s choices." },
      { level: 2, title: "Current Status", optional: true, prompt: "For a current figure, note their confirmed activity and situation." },
      { level: 2, title: "Legacy", optional: true, prompt: "For a historical figure, describe their lasting influence where it is documented." },
    ],
  },
  {
    id: "event",
    name: "Event",
    fields: [
      { id: "event-date", name: "Date or era", kind: "text" },
      { id: "event-location", name: "Location", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Context", prompt: "Describe the situation before the event." },
      { level: 3, title: "Participants", prompt: "Name the known people or factions involved and what brought them there." },
      { level: 2, title: "What happened", prompt: "Record the key developments in order, using dates where available." },
      { level: 2, title: "Aftermath", prompt: "Describe the immediate outcome and any lasting changes." },
    ],
  },
  {
    id: "faction",
    name: "Faction",
    fields: [
      { id: "faction-mandate", name: "Mandate", kind: "text" },
      { id: "faction-seat", name: "Seat", kind: "reference" },
      { id: "faction-leader", name: "Leader", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Purpose", prompt: "Explain why this faction exists and what it seeks to achieve." },
      { level: 2, title: "Organization", prompt: "Describe how authority is organized and who can belong." },
      { level: 3, title: "Leadership and members", prompt: "Identify key members and their roles, where known." },
      { level: 2, title: "Allies and rivals", prompt: "Identify relationships that matter to the faction and explain why." },
    ],
  },
];

export const loreArticleTemplates = [
  {
    id: "polity",
    name: "Polity",
    category: "faction",
    fields: [
      { id: "polity-kind", name: "Polity type", kind: "text" },
      { id: "polity-government", name: "Form of government", kind: "text" },
      { id: "polity-seat", name: "Seat of government", kind: "reference" },
      { id: "polity-predecessor", name: "Predecessor polity", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Territory and jurisdiction", prompt: "Describe what the polity governs and qualify disputed boundaries or claims." },
      { level: 2, title: "Government", prompt: "Explain how authority is organized and exercised." },
      { level: 3, title: "Institutions and offices", prompt: "Link the institutions or offices that exercise documented authority." },
      { level: 2, title: "History", prompt: "Record founding, succession, and changes in territorial control with their documented dates." },
    ],
  },
  {
    id: "organization",
    name: "Institution or Order",
    category: "groups",
    fields: [
      { id: "organization-kind", name: "Organization type", kind: "text" },
      { id: "organization-parent", name: "Parent polity or organization", kind: "reference" },
      { id: "organization-seat", name: "Seat or headquarters", kind: "reference" },
      { id: "organization-patron", name: "Patron or sponsor", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Purpose and remit", prompt: "Describe the duties and responsibilities documented for this institution, order, guild, or council." },
      { level: 2, title: "Structure and membership", prompt: "Explain who can join, serve, or exercise authority." },
      { level: 3, title: "Offices and seats", prompt: "Identify documented offices, branches, or seats, using article links where available." },
      { level: 2, title: "History and relationships", prompt: "Record changes to the group, including relevant affiliations and sponsors." },
    ],
  },
  {
    id: "geographic-feature",
    name: "Geographic Feature",
    category: "geography",
    fields: [
      { id: "geographic-feature-kind", name: "Feature type", kind: "text" },
      { id: "geographic-feature-region", name: "Containing region", kind: "reference" },
      { id: "geographic-feature-anchor", name: "Nearby landmark", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Location and extent", prompt: "Use documented landmarks, map references, or source descriptions to locate the feature." },
      { level: 2, title: "Physical characteristics", prompt: "Describe the terrain, water, or other features supported by the sources." },
      { level: 3, title: "Routes and nearby places", prompt: "Name connected routes, settlements, or landmarks, where known." },
      { level: 2, title: "Significance", optional: true, prompt: "Describe documented historical, practical, or cultural significance." },
    ],
  },
  {
    id: "era",
    name: "Era",
    category: "history",
    fields: [
      { id: "era-scope", name: "Historical scope", kind: "text" },
      { id: "era-region", name: "Primary region", kind: "reference" },
      { id: "era-polity", name: "Primary polity", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Period and scope", prompt: "Explain what defines the era. Keep documented date wording and uncertainty in Chronology." },
      { level: 2, title: "Major developments", prompt: "Describe the changes that characterize the period." },
      { level: 3, title: "Key events", prompt: "Link individual events with their own dates and sources." },
      { level: 2, title: "Transition and legacy", prompt: "Describe how the era ended and what carried forward, where documented." },
    ],
  },
  {
    id: "culture-beliefs",
    name: "Culture & Beliefs",
    category: "culture-beliefs",
    fields: [
      { id: "culture-beliefs-kind", name: "Entry type", kind: "text" },
      { id: "culture-beliefs-community", name: "Associated community", kind: "reference" },
      { id: "culture-beliefs-place", name: "Associated place", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Overview", prompt: "Identify the documented belief, ritual, oral tradition, or cultural practice and its context." },
      { level: 2, title: "Practices and observances", prompt: "Describe what participants do and what it means to them, where documented." },
      { level: 3, title: "Practitioners and institutions", prompt: "Link the communities or institutions associated with this entry." },
      { level: 2, title: "Origins and variants", optional: true, prompt: "Distinguish the origin of a recorded account from the events it describes. Preserve differing versions and uncertainty." },
    ],
  },
];

export const articleTemplates = [...standardArticleTemplates, ...loreArticleTemplates];

export const articleTemplates = [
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
      { id: "character-affiliation", name: "Affiliation", kind: "reference" },
      { id: "character-home", name: "Home location", kind: "reference" },
    ],
    sections: [
      { level: 2, title: "Background", prompt: "Record the experiences that shaped this character." },
      { level: 2, title: "Current role", prompt: "Describe what the character does or wants at the point covered by this entry." },
      { level: 3, title: "Relationships", prompt: "Note the people or groups that influence the character’s choices." },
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

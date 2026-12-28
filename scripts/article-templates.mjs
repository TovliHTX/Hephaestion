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

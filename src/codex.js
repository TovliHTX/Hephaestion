const WikiCodex = (() => {
  const categories = [
    { id: "character", label: "Character" },
    { id: "location", label: "Location" },
    { id: "event", label: "Event" },
    { id: "faction", label: "Faction" },
    { id: "groups", label: "Groups" },
    { id: "races", label: "Races" },
    { id: "history", label: "History" },
    { id: "geography", label: "Geography" },
    { id: "fauna-monsters", label: "Fauna and Monsters" },
    { id: "professions", label: "Professions" },
  ];

  const byName = new Map(categories.flatMap(({ id, label }) => [[id, id], [label.toLowerCase(), id]]));
  for (const [name, id] of [
    ["characters", "character"], ["place", "location"], ["locations", "location"],
    ["events", "event"], ["factions", "faction"], ["group", "groups"], ["race", "races"],
    ["fauna", "fauna-monsters"], ["monster", "fauna-monsters"], ["monsters", "fauna-monsters"],
    ["profession", "professions"],
  ]) byName.set(name, id);

  function categoryFor(type, article) {
    return article?.codexCategory || byName.get(type?.name.trim().toLowerCase()) || "";
  }

  return { categories, categoryFor };
})();

const WikiCodex = (() => {
  const categories = [
    { id: "character", label: "Character" },
    { id: "location", label: "Location" },
    { id: "event", label: "Events", parentId: "history" },
    { id: "faction", label: "Faction" },
    { id: "groups", label: "Groups", parentId: "faction" },
    { id: "races", label: "Races" },
    { id: "history", label: "History" },
    { id: "geography", label: "Geography" },
    { id: "fauna-monsters", label: "Fauna and Monsters" },
    { id: "professions", label: "Professions" },
    { id: "culture-beliefs", label: "Culture & Beliefs" },
  ];

  const byName = new Map(categories.flatMap(({ id, label }) => [[id, id], [label.toLowerCase(), id]]));
  for (const [name, id] of [
    ["characters", "character"], ["place", "location"], ["locations", "location"],
    ["events", "event"], ["factions", "faction"], ["group", "groups"], ["race", "races"],
    ["fauna", "fauna-monsters"], ["monster", "fauna-monsters"], ["monsters", "fauna-monsters"],
    ["profession", "professions"],
  ]) byName.set(name, id);

  function categoryFor(type, article) {
    return article?.codexCategory || WikiTemplates.defaultCategory(type?.id)
      || byName.get(type?.name.trim().toLowerCase()) || "";
  }

  const topLevelCategories = categories.filter(({ parentId }) => !parentId);

  function childrenOf(categoryId) {
    return categories.filter(({ parentId }) => parentId === categoryId);
  }

  function factionGroups(workspace, types) {
    const factions = new Map();
    const groups = [];
    for (const article of workspace.articles) {
      if ((article.editorial?.status ?? "approved") !== "approved") continue;
      const category = categoryFor(types.get(article.typeId), article);
      if (category === "faction") factions.set(article.id, article);
      if (category === "groups") groups.push(article);
    }

    const affiliations = new Map();
    for (const group of groups) {
      const parentField = types.get(group.typeId)?.fields.find((field) =>
        field.kind === "reference" && field.id === "organization-parent",
      );
      const faction = parentField && factions.get(group.values[parentField.id]);
      if (!faction) continue;
      if (!affiliations.has(faction.id)) affiliations.set(faction.id, { faction, groups: [] });
      affiliations.get(faction.id).groups.push(group);
    }
    return affiliations;
  }

  return { categories, topLevelCategories, categoryFor, childrenOf, factionGroups };
})();

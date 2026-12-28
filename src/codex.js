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
  const geographyChildren = [
    { id: "oceans-seas", label: "Oceans and Seas", kind: /\b(?:seas?|oceans?|bays?|gulfs?|straits?|estuaries|estuary|shoals?|lagoons?)\b/ },
    { id: "lakes-rivers", label: "Lakes and Rivers", kind: /\b(?:lakes?|ponds?|rivers?|streams?|creeks?|waterways?|waterfalls?|springs?|reservoirs?)\b/ },
    { id: "landmarks", label: "Landmarks", kind: /\b(?:landmarks?|monuments?|ruins?|caves?|caverns?|rock formations?)\b/ },
    { id: "mountains", label: "Mountains", kind: /\b(?:mountains?|peaks?|summits?|ridges?|volcano(?:es|s)?|foothills?)\b|^pass(?:es)?$/ },
    { id: "forests", label: "Forests", kind: /\b(?:forests?|woods?|woodlands?|jungles?|groves?)\b/ },
    { id: "swamps-wetlands", label: "Swamps & Wetlands", kind: /\b(?:swamps?|wetlands?|marsh(?:es)?|bogs?|fens?|mangroves?|mire(?:s)?)\b/ },
  ];
  const readerCategories = [...categories, ...geographyChildren.map(({ id, label }) => ({ id, label, parentId: "geography" }))];
  // An explicit wetland, mountain, forest, or landmark kind takes precedence over a water feature modifier.
  const geographyKinds = geographyChildren.slice(2).reverse().concat(geographyChildren.slice(0, 2));

  function childrenOf(categoryId) {
    return categories.filter(({ parentId }) => parentId === categoryId);
  }

  function readerChildrenOf(categoryId) {
    return readerCategories.filter(({ parentId }) => parentId === categoryId);
  }

  function readerCategoryFor(type, article) {
    const category = categoryFor(type, article);
    if (category !== "geography") return category;
    const kind = article?.values?.["geographic-feature-kind"];
    if (!kind) return category;
    const normalized = kind.normalize("NFKD").toLowerCase().replace(/[^\p{L}]+/gu, " ").trim();
    return geographyKinds.find(({ kind: pattern }) => pattern.test(normalized))?.id ?? category;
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

  return { categories, topLevelCategories, categoryFor, childrenOf, factionGroups,
    readerCategories, readerCategoryFor, readerChildrenOf };
})();

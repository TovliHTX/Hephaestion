const WikiTemplates = (() => {
  const byId = new Map(WIKI_ARTICLE_TEMPLATES.map((template) => [template.id, template]));

  function forType(type) {
    const id = type.id === "demo-place" ? "location" : type.id.replace(/^demo-/, "");
    return byId.get(id)
      ?? WIKI_ARTICLE_TEMPLATES.find((template) => template.name.toLowerCase() === type.name.toLowerCase());
  }

  function createTypes() {
    return WIKI_ARTICLE_TEMPLATES.map(({ id, name, fields }) => ({
      id, name, fields: fields.map((field) => ({ ...field })),
    }));
  }

  function missingTypes(types) {
    const existingIds = new Set(types.map((type) => forType(type)?.id));
    return createTypes().filter((type) => !existingIds.has(type.id));
  }

  function defaultCategory(typeId) {
    return byId.get(typeId)?.category ?? "";
  }

  return { forType, createTypes, missingTypes, defaultCategory };
})();

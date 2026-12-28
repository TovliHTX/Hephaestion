const WikiTemplates = (() => {
  function forType(type) {
    const id = type.id === "demo-place" ? "location" : type.id.replace(/^demo-/, "");
    return WIKI_ARTICLE_TEMPLATES.find((template) => template.id === id)
      ?? WIKI_ARTICLE_TEMPLATES.find((template) => template.name.toLowerCase() === type.name.toLowerCase());
  }

  function createTypes() {
    return WIKI_ARTICLE_TEMPLATES.map(({ id, name, fields }) => ({
      id, name, fields: fields.map((field) => ({ ...field })),
    }));
  }

  return { forType, createTypes };
})();

const WikiRetire = (() => {
  function review(workspace, articleId) {
    const target = workspace.articles.find((article) => article.id === articleId);
    if (!target) return null;

    const fieldsByType = new Map(workspace.types.map((type) => [type.id, type.fields]));
    const inbound = [];
    for (const article of workspace.articles) {
      if (article.id === articleId) continue;
      const linked = article.links.includes(articleId);
      const inlineLinked = [...WikiModel.inlineLinks(article.body)].some(([, id]) => id === articleId);
      const fields = fieldsByType.get(article.typeId).filter((field) =>
        field.kind === "reference" && article.values[field.id] === articleId,
      );
      if (linked || inlineLinked || fields.length) inbound.push({ article, linked, inlineLinked, fields });
    }

    const pinCount = workspace.map?.pins.filter((pin) => pin.articleId === articleId).length ?? 0;
    const areaCount = workspace.map?.areas?.filter((area) => area.articleId === articleId).length ?? 0;
    return { target, inbound, pinCount, areaCount };
  }

  function remove(workspace, articleId) {
    const impact = review(workspace, articleId);
    if (!impact) throw new Error("This article is no longer in the workspace.");

    const affected = new Map(impact.inbound.map((entry) => [entry.article.id, entry]));
    const articles = workspace.articles.filter((article) => article.id !== articleId).map((article) => {
      const entry = affected.get(article.id);
      if (!entry) return article;

      const values = { ...article.values };
      for (const field of entry.fields) delete values[field.id];
      return {
        ...article,
        body: entry.inlineLinked ? WikiModel.removeInlineLinks(article.body, (id) => id === articleId) : article.body,
        links: entry.linked ? article.links.filter((id) => id !== articleId) : article.links,
        values,
      };
    });
    const map = impact.pinCount || impact.areaCount ? {
      ...workspace.map,
      pins: workspace.map.pins.filter((pin) => pin.articleId !== articleId),
      ...(impact.areaCount ? { areas: workspace.map.areas.filter((area) => area.articleId !== articleId) } : {}),
    } : workspace.map;

    return { ...workspace, articles, map };
  }

  return { review, remove };
})();

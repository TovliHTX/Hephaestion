const WikiGlance = (() => {
  const groups = [
    { category: "geography", label: "Regions", empty: "No regions to browse yet." },
    { category: "faction", label: "Factions", empty: "No factions to browse yet." },
    { category: "character", label: "People", empty: "No people to browse yet." },
  ];

  function render(workspace, { html }) {
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    const entries = workspace.articles
      .filter((article) => (article.editorial?.status ?? "approved") === "approved")
      .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
    const columns = groups.map(({ category, label, empty }) => {
      const matching = entries.filter((article) =>
        WikiCodex.categoryFor(types.get(article.typeId), article) === category,
      ).slice(0, 3);
      return `<div>
        <h3>${label}</h3>
        ${matching.length
          ? `<ul class="link-list">${matching.map((article) =>
              `<li><a href="#article/${html(article.id)}">${html(article.title)}</a></li>`,
            ).join("")}</ul>`
          : `<p class="muted">${empty}</p>`}
      </div>`;
    }).join("");

    return `<section class="panel home-glance" aria-labelledby="home-glance-title">
      <h2 id="home-glance-title">At a glance</h2>
      <div class="home-glance-links">${columns}</div>
    </section>`;
  }

  return { render };
})();

const WikiHome = (() => {
  const featuredLimit = 3;

  function isApproved(article) {
    return (article.editorial?.status ?? "approved") === "approved";
  }

  function excerpt(text) {
    const normalized = text.trim().replace(/\s+/g, " ");
    const preview = normalized.match(/^.{1,180}/u)?.[0] ?? "";
    return preview.length < normalized.length ? `${preview.trimEnd()}…` : preview;
  }

  function categoryArticles(workspace, types, category) {
    return workspace.articles.filter((article) =>
      isApproved(article) &&
      WikiCodex.categoryFor(types.get(article.typeId), article) === category,
    ).sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
      .slice(0, 3);
  }

  function renderCard(workspace, types, article, html, { section, heading }) {
    const preview = excerpt(WikiArticle.summary(workspace, article).text);
    const titleId = `${section}-title-${html(article.id)}`;
    return `<a class="article-summary-card codex-feature-link" href="#article/${html(article.id)}" aria-labelledby="${titleId}">
      <${heading}><span id="${titleId}">${html(article.title)}</span>
        <span class="muted"> · ${html(types.get(article.typeId).name)}</span></${heading}>
      ${WikiMedia.renderThumbnail(article.media?.[0], { html })}
      ${preview ? `<p>${html(preview)}</p>` : ""}
    </a>`;
  }

  function renderFactionGroups(workspace, types, visibleFactions, openFactionGroups, html) {
    const affiliations = [...WikiCodex.factionGroups(workspace, types).values()]
      .sort((a, b) => a.faction.title.localeCompare(b.faction.title));
    return affiliations.map(({ faction, groups }) =>
      `<details class="reader-directory-group" data-home-faction-group="${html(faction.id)}"${openFactionGroups.has(faction.id) ? " open" : ""}>
        <summary>Groups affiliated with ${html(faction.title)}</summary>
        ${visibleFactions.has(faction.id) ? "" : `<p><a class="codex-feature-link" href="#article/${html(faction.id)}">${html(faction.title)}</a></p>`}
        <ul>${groups.sort((a, b) => a.title.localeCompare(b.title)).map((group) =>
          `<li><a class="codex-feature-link" href="#article/${html(group.id)}">${html(group.title)}</a></li>`,
        ).join("")}</ul>
      </details>`,
    ).join("");
  }

  function renderCategory(workspace, types, category, { html, openFactionGroups, authoring }) {
    const articles = categoryArticles(workspace, types, category.id);
    const title = html(category.label);
    const entries = articles.map((article) =>
      renderCard(workspace, types, article, html, { section: "codex-feature", heading: "h4" }),
    ).join("");

    return `<div class="codex-category-popout">
      <h3 id="codex-category-title">${authoring ? title : `<a class="widget-link codex-directory-link"
        href="#directory?codex=${html(encodeURIComponent(category.id))}">${title}</a>`}</h3>
      ${entries
        ? `<div class="codex-article-grid">${entries}</div>`
        : '<p class="muted">There are no featured articles in this category yet.</p>'}
      ${authoring && category.id === "faction"
        ? renderFactionGroups(workspace, types, new Set(articles.map(({ id }) => id)), openFactionGroups, html)
        : ""}
      ${authoring ? `<div class="codex-category-links">
        <a class="widget-link" href="#directory?codex=${html(encodeURIComponent(category.id))}">Browse ${title}</a>
        ${WikiCodex.childrenOf(category.id).map(({ id, label }) =>
          `<a class="widget-link" href="#directory?codex=${html(encodeURIComponent(id))}">Browse ${html(label)}</a>`,
        ).join("")}
        ${category.id === "history" ? '<a class="widget-link" href="#timeline">View timeline</a>' : ""}
      </div>` : ""}
    </div>`;
  }

  function render(workspace, { html }) {
    const introduction = workspace.appearance.introduction;
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    const featured = workspace.articles.filter((article) => article.featured && isApproved(article)).slice(0, featuredLimit);
    const categories = WikiCodex.topLevelCategories.map(({ id, label }) =>
      `<li><button class="codex-category" type="button" data-codex-category="${html(id)}"
        aria-expanded="false" aria-controls="codex-category-content">${html(label)}</button></li>`,
    ).join("");

    return `<div class="home-content">
      <section class="panel home-intro" aria-labelledby="overview-title">
        <h1 id="overview-title">${html(workspace.title)}</h1>
        ${introduction.trim()
          ? `<p class="intro-copy">${html(introduction)}</p>`
          : '<p class="muted">The setting introduction will appear here.</p>'}
      </section>
      <div class="home-widgets" data-home-widgets>
        <section class="panel home-widget world-codex" aria-labelledby="widget-codex">
          <h2 id="widget-codex"><a class="widget-link codex-directory-link" href="#directory">World Codex</a></h2>
          <div class="codex-layout">
            <nav aria-label="World Codex categories" data-codex-categories>
              <ul class="codex-categories">${categories}</ul>
            </nav>
            <section id="codex-category-content" class="codex-category-content"
              aria-labelledby="codex-category-title" hidden></section>
          </div>
        </section>
        <section class="panel home-widget" aria-labelledby="widget-featured">
          <h2 id="widget-featured">Featured Articles</h2>
          ${featured.length
            ? `<div class="codex-article-grid featured-articles">${featured.map((article) =>
              renderCard(workspace, types, article, html, { section: "featured-article", heading: "h3" }),
            ).join("")}</div>`
            : '<p class="muted">No featured articles yet.</p>'}
        </section>
        ${WikiMap.renderWidget(workspace, { html })}
      </div>
      ${WikiTimeline.renderWidget(workspace, { html })}
      ${WikiGlance.render(workspace, { html })}
    </div>`;
  }

  function mount(view, workspace, options) {
    const widgets = view.querySelector("[data-home-widgets]");
    const rail = widgets?.querySelector("[data-codex-categories]");
    const content = widgets?.querySelector("#codex-category-content");
    if (!rail || !content) return;

    const categories = new Map(WikiCodex.topLevelCategories.map((category) => [category.id, category]));
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    let active = null;

    function showCategory(trigger, openFactionGroups = new Set()) {
      const category = categories.get(trigger?.dataset.codexCategory);
      active?.setAttribute("aria-expanded", "false");
      active = category ? trigger : null;
      active?.setAttribute("aria-expanded", "true");
      widgets.toggleAttribute("data-codex-expanded", Boolean(active));
      content.hidden = !active;
      content.innerHTML = active ? renderCategory(workspace, types, category, { ...options, openFactionGroups }) : "";
    }

    rail.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-codex-category]");
      if (trigger) showCategory(trigger === active ? null : trigger);
    });

    if (options.activeCategory) {
      const trigger = [...rail.querySelectorAll("[data-codex-category]")]
        .find((button) => button.dataset.codexCategory === options.activeCategory);
      showCategory(trigger, new Set(options.openFactionGroups));
    }
  }

  return { render, mount };
})();

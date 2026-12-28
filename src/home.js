const WikiHome = (() => {
  function excerpt(text) {
    const normalized = text.trim().replace(/\s+/g, " ");
    const preview = normalized.match(/^.{1,180}/u)?.[0] ?? "";
    return preview.length < normalized.length ? `${preview.trimEnd()}…` : preview;
  }

  function categoryArticles(workspace, types, category) {
    return workspace.articles.filter((article) =>
      (article.editorial?.status ?? "approved") === "approved" &&
      WikiCodex.categoryFor(types.get(article.typeId), article) === category,
    ).sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
      .slice(0, 3);
  }

  function renderCategory(workspace, types, category, { html }) {
    const articles = categoryArticles(workspace, types, category.id);
    const title = html(category.label);

    const entries = articles.map((article) => {
      const preview = excerpt(WikiArticle.summary(workspace, article).text);
      const titleId = `codex-feature-title-${html(article.id)}`;
      return `<a class="article-summary-card codex-feature-link" href="#article/${html(article.id)}" aria-labelledby="${titleId}">
        <h4><span id="${titleId}">${html(article.title)}</span>
          <span class="muted"> · ${html(types.get(article.typeId).name)}</span></h4>
        ${WikiMedia.renderThumbnail(article.media?.[0], { html })}
        ${preview ? `<p>${html(preview)}</p>` : ""}
      </a>`;
    }).join("");

    return `<h3 id="codex-category-title">${title}</h3>
      ${entries
        ? `<div class="codex-article-grid">${entries}</div>`
        : '<p class="muted">There are no featured articles in this category yet.</p>'}
      <div class="codex-category-links">
        <a class="widget-link" href="#directory?codex=${html(encodeURIComponent(category.id))}">Browse ${title}</a>
        ${["history", "event"].includes(category.id) ? '<a class="widget-link" href="#timeline">View timeline</a>' : ""}
      </div>`;
  }

  function render(workspace, { html }) {
    const introduction = workspace.appearance.introduction;
    const categories = WikiCodex.categories.map(({ id, label }) =>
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
          <h2 id="widget-codex">World Codex</h2>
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
          <p class="muted">These slots are placeholders for future featured articles.</p>
          <div class="featured-slots" aria-hidden="true">
            <div class="featured-slot"><span></span><span></span></div>
            <div class="featured-slot"><span></span><span></span></div>
          </div>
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

    const categories = new Map(WikiCodex.categories.map((category) => [category.id, category]));
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    let active = null;

    function showCategory(trigger) {
      const category = categories.get(trigger?.dataset.codexCategory);
      active?.setAttribute("aria-expanded", "false");
      active = category ? trigger : null;
      active?.setAttribute("aria-expanded", "true");
      widgets.toggleAttribute("data-codex-expanded", Boolean(active));
      content.hidden = !active;
      content.innerHTML = active ? renderCategory(workspace, types, category, options) : "";
    }

    rail.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-codex-category]");
      if (trigger) showCategory(trigger === active ? null : trigger);
    });

    if (options.activeCategory) {
      const trigger = [...rail.querySelectorAll("[data-codex-category]")]
        .find((button) => button.dataset.codexCategory === options.activeCategory);
      showCategory(trigger);
    }
  }

  return { render, mount };
})();

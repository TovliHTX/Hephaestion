const WikiHome = (() => {
  function excerpt(article) {
    const text = (article.summary.trim() || article.body.trim()).replace(/\s+/g, " ");
    const preview = text.match(/^.{1,180}/u)?.[0] ?? "";
    return preview.length < text.length ? `${preview.trimEnd()}…` : preview;
  }

  function render(workspace, { html, relatedLink }) {
    const introduction = workspace.appearance.introduction;
    const [featured, ...recent] = workspace.articles.slice(-3).reverse();
    const types = workspace.types.map((type) =>
      `<li><a href="#directory/${html(type.id)}">${html(type.name)}</a></li>`,
    ).join("");
    let recentContent = '<p class="muted">New articles will appear here with a short preview.</p>';

    if (featured) {
      const preview = excerpt(featured);
      recentContent = `<article class="article-summary-card">
        <h3>${relatedLink(featured)}</h3>
        ${preview ? `<p>${html(preview)}</p>` : ""}
      </article>`;
      if (recent.length) {
        recentContent += `<ul class="link-list">${recent.map((article) =>
          `<li>${relatedLink(article)}</li>`,
        ).join("")}</ul>`;
      }
    }

    return `<div class="home-content">
      <section class="panel home-intro" aria-labelledby="overview-title">
        <h1 id="overview-title">${html(workspace.title)}</h1>
        ${introduction.trim()
          ? `<p class="intro-copy">${html(introduction)}</p>`
          : '<p class="muted">The setting introduction will appear here.</p>'}
      </section>
      <div class="home-widgets">
        <section class="panel home-widget" aria-labelledby="widget-directory">
          <h2 id="widget-directory">Article directory</h2>
          <a class="widget-link" href="#directory">Browse all articles</a>
          <ul class="type-links" aria-label="Browse by type">${types}</ul>
        </section>
        <section class="panel home-widget" aria-labelledby="widget-latest">
          <h2 id="widget-latest">Recently added</h2>
          ${recentContent}
        </section>
        <section class="panel home-widget" aria-labelledby="widget-map">
          <h2 id="widget-map">Map</h2>
          <div class="map-placeholder" aria-hidden="true"></div>
          <p class="muted">Space for a future setting map.</p>
        </section>
      </div>
    </div>`;
  }

  return { render };
})();

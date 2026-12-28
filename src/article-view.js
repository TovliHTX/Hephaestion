const WikiArticleView = (() => {
  const targetId = (sectionId) => `article-section-${sectionId}`;

  function heading({ id, level, title }, html) {
    return `<h${level} id="${html(targetId(id))}" tabindex="-1">${html(title)}</h${level}>`;
  }

  function outlineList(sections, html, sectionHref) {
    const root = { level: 1, children: [] };
    const lineage = [root];
    for (const section of sections) {
      while (lineage.at(-1).level >= section.level) lineage.pop();
      const node = { ...section, children: [] };
      lineage.at(-1).children.push(node);
      lineage.push(node);
    }

    function list(nodes) {
      return `<ul>${nodes.map(({ id, title, children }) =>
        `<li><a href="${html(sectionHref(id))}" data-article-section="${html(id)}">${html(title)}</a>
          ${children.length ? list(children) : ""}</li>`,
      ).join("")}</ul>`;
    }

    return list(root.children);
  }

  function renderOutline(sections, html, sectionHref) {
    return `<nav class="article-outline" aria-label="Article contents">
      <a class="article-directory-link" href="#directory">World Codex</a>
      <details open>
        <summary>Contents</summary>
        ${outlineList(sections, html, sectionHref)}
      </details>
    </nav>`;
  }

  function renderInfobox(summary, media, miniMap, miniTimeline, html, character) {
    const aliases = summary.aliases.length ? [{ name: "Also known as", value: summary.aliases.join(", ") }] : [];
    const roles = ["role", "rank", "affiliation", "era", "home location", "age"];
    const priority = (fact) => {
      const index = roles.indexOf(fact.name.toLowerCase());
      return index === -1 ? roles.length : index;
    };
    const ordered = character ? [...summary.facts].sort((a, b) => priority(a) - priority(b)) : summary.facts;
    const facts = [{ name: "Article type", value: summary.type }, ...aliases, ...ordered];
    return `<aside class="article-infobox" aria-labelledby="article-infobox-title">
      <h2 id="article-infobox-title">At a glance</h2>
      ${media ? WikiMedia.renderFigure(media, { html, compact: true }) : ""}
      <dl class="article-facts">${facts.map(({ name, value, articleId }) =>
        `<div><dt>${html(name)}</dt><dd>${articleId
          ? `<a href="#article/${html(articleId)}">${html(value)}</a>` : html(value)}</dd></div>`,
      ).join("")}</dl>
      ${miniMap}
      ${miniTimeline}
    </aside>`;
  }

  function renderBody({ intro, sections }, html, titleFor) {
    const prose = (text) => WikiArticle.inlineText(text, titleFor, html);
    if (!sections.length) {
      return intro.trim()
        ? `<div class="article-body">${prose(intro)}</div>`
        : '<p class="muted">This article has no body text yet.</p>';
    }

    return `<div class="article-body article-sectioned">
      ${intro.trim() ? `<div class="article-paragraphs">${prose(intro)}</div>` : ""}
      ${sections.map((section) => `<section class="article-section">
        ${heading(section, html)}
        ${section.body.trim() ? `<div class="article-paragraphs">${prose(section.body)}</div>` : ""}
      </section>`).join("")}
    </div>`;
  }

  function renderRelations(relations, html, relatedLink) {
    if (!relations.length) return "";
    return `<div class="article-relations">${relations.map((group) =>
      `<section class="article-section">${heading(group, html)}
        <ul class="link-list">${group.articles.map((entry) => `<li>${relatedLink(entry)}</li>`).join("")}</ul></section>`,
    ).join("")}</div>`;
  }

  function renderMedia(section, media, html) {
    return `<section class="article-section article-media">
      ${heading(section, html)}
      ${media.map((attachment) => WikiMedia.renderFigure(attachment, { html, compact: false })).join("")}
    </section>`;
  }

  function render(workspace, article, { html, relatedLink, sectionHref, pinIndex, authoring = false }) {
    const summary = WikiArticle.summary(workspace, article);
    const byTitle = (a, b) => a.title.localeCompare(b.title);
    const articlesById = new Map(workspace.articles.map((entry) => [entry.id, entry]));
    const titleFor = (id) => articlesById.get(id)?.title;
    const content = WikiArticle.content(article.body);
    for (const section of content.sections) section.title = WikiArticle.inlineText(section.title, titleFor);
    const outgoing = WikiModel.getOutgoing(workspace, article).map((id) => articlesById.get(id)).filter(Boolean).sort(byTitle);
    const backlinks = WikiModel.getBacklinks(workspace, article.id).sort(byTitle);
    const relations = [
      { id: "links", level: 2, title: "Links from this article", articles: outgoing },
      { id: "backlinks", level: 2, title: "Referenced by", articles: backlinks },
    ].filter((group) => group.articles.length);
    const [featuredMedia, ...otherMedia] = article.media ?? [];
    const mediaSection = { id: "media", level: 2, title: "Media" };
    const overviewTitle = content.sections.some(({ title }) => title.toLowerCase() === "overview")
      ? "Top of article" : "Overview";
    const outline = [
      { id: "overview", level: 2, title: overviewTitle },
      ...content.sections,
      ...(otherMedia.length ? [mediaSection] : []),
      ...relations,
    ];
    const miniMap = WikiMap.renderMiniature(workspace, article, { html, type: summary.type, pinIndex });
    const miniTimeline = WikiTimeline.renderMiniature(workspace, article, { html });
    const titleId = targetId("overview");
    const type = workspace.types.find(({ id }) => id === article.typeId);
    const character = WikiTemplates.forType(type)?.id === "character";

    return `<article class="article-layout" aria-labelledby="${titleId}">
      <header class="article-heading">
        <p class="eyebrow">${html(summary.type)}</p>
        <h1 id="${titleId}" tabindex="-1">${html(summary.title)}</h1>
        ${article.summary.trim() ? `<p class="article-summary">${html(article.summary)}</p>` : ""}
        ${authoring ? `<div class="actions">
          <button type="button" class="secondary" data-action="edit-article" data-id="${html(article.id)}">Edit article</button>
          <button type="button" class="secondary" data-action="review-removal" data-id="${html(article.id)}">Review removal</button>
        </div>` : ""}
      </header>
      ${renderOutline(outline, html, sectionHref)}
      <div class="article-reading-grid">
        ${renderInfobox(summary, featuredMedia, miniMap, miniTimeline, html, character)}
        <div class="article-prose">
          ${renderBody(content, html, titleFor)}
          ${otherMedia.length ? renderMedia(mediaSection, otherMedia, html) : ""}
          ${renderRelations(relations, html, relatedLink)}
        </div>
      </div>
    </article>`;
  }

  return { render };
})();

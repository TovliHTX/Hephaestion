const WikiTimeline = (() => {
  function eventEntries(workspace) {
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    return workspace.articles.filter((article) => {
      if ((article.editorial?.status ?? "approved") !== "approved") return false;
      const type = types.get(article.typeId);
      const category = WikiCodex.categoryFor(type, article);
      return Boolean(article.chronology) || category === "event" || category === "history" ||
        /^(event|history)$/i.test(type?.name ?? "");
    });
  }

  function dateText(date) {
    if (date?.label) return date.label;
    if (date?.start == null) return "Date unrecorded";
    if (date.end != null && date.end !== date.start) return `${date.start}–${date.end} years ago`;
    if (date.start === 0) return "Present";
    return `${date.start} ${date.start === 1 ? "year" : "years"} ago`;
  }

  function group(title, id, articles, { html, relatedLink }) {
    if (!articles.length) return "";

    return `<section class="timeline-group" aria-labelledby="${id}">
      <h2 id="${id}">${title}</h2>
      <ol class="timeline-entries">
        ${articles.map((article) =>
          `<li>
            <p class="timeline-date">${html(dateText(article.chronology))}
              ${article.chronology?.approximate ? '<small>Approximate</small>' : ""}
            </p>
            <div class="timeline-entry">
              <h3>${relatedLink(article)}</h3>
              ${article.summary.trim() ? `<p>${html(article.summary)}</p>` : ""}
            </div>
          </li>`,
        ).join("")}
      </ol>
    </section>`;
  }

  function render(workspace, options) {
    const dated = [];
    const unplaced = [];
    for (const article of eventEntries(workspace)) {
      (article.chronology?.start == null ? unplaced : dated).push(article);
    }
    const byTitle = (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
    dated.sort((a, b) => b.chronology.start - a.chronology.start ||
      (b.chronology.end ?? b.chronology.start) - (a.chronology.end ?? a.chronology.start) || byTitle(a, b));
    unplaced.sort(byTitle);

    return `<section class="panel wiki-timeline" aria-labelledby="timeline-title">
      <h1 id="timeline-title">Timeline</h1>
      <a class="widget-link" href="#directory?codex=history">Browse history in the World Codex</a>
      ${dated.length || unplaced.length
        ? `${group("Dated entries", "timeline-dated", dated, options)}
          ${group("Undated and unplaced entries", "timeline-unplaced", unplaced, options)}`
        : '<p class="muted">No timeline entries yet.</p>'}
    </section>`;
  }

  return { render };
})();

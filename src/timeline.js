const WikiTimeline = (() => {
  function eventEntries(workspace) {
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    return workspace.articles.flatMap((article) => {
      if ((article.editorial?.status ?? "approved") !== "approved") return [];
      const type = types.get(article.typeId);
      const category = WikiCodex.categoryFor(type, article);
      const belongsOnTimeline = Boolean(article.chronology) || category === "event" || category === "history" ||
        /^(event|history)$/i.test(type?.name ?? "");
      return belongsOnTimeline ? [{ article, category }] : [];
    });
  }

  function dateText(date) {
    if (date?.label) return date.label;
    if (date?.start == null) return "Date unrecorded";
    if (date.end != null && date.end !== date.start) return `${date.start}–${date.end} years ago`;
    if (date.start === 0) return "Present";
    return `${date.start} ${date.start === 1 ? "year" : "years"} ago`;
  }

  function filters() {
    return `<form class="timeline-filters" aria-label="Timeline filters" data-timeline-filters>
      <div class="timeline-filter-fields">
        <div class="form-row">
          <label for="timeline-category">Category</label>
          <select id="timeline-category" name="category">
            <option value="">All categories</option>
            <option value="event">Event</option>
            <option value="history">History</option>
          </select>
        </div>
        <div class="form-row">
          <label for="timeline-minimum">Minimum years ago</label>
          <input id="timeline-minimum" name="minimum" type="number" min="0" max="${Number.MAX_SAFE_INTEGER}"
            step="1" aria-describedby="timeline-filter-hint">
        </div>
        <div class="form-row">
          <label for="timeline-maximum">Maximum years ago</label>
          <input id="timeline-maximum" name="maximum" type="number" min="0" max="${Number.MAX_SAFE_INTEGER}"
            step="1" aria-describedby="timeline-filter-hint">
        </div>
      </div>
      <p id="timeline-filter-hint" class="muted">Filters apply only to dated entries. Either bound can be left blank.</p>
      <p id="timeline-filter-error" class="error" role="alert" hidden></p>
      <div class="actions">
        <button type="submit">Apply filters</button>
        <button class="secondary" type="reset">Reset filters</button>
      </div>
    </form>`;
  }

  function group(title, id, entries, { html, relatedLink }, filterable = false) {
    if (!entries.length) return "";

    return `<section class="timeline-group" aria-labelledby="${id}">
      <h2 id="${id}">${title}</h2>
      ${filterable ? '<p class="muted" role="status" data-timeline-status></p>' : ""}
      <ol class="timeline-entries"${filterable ? " data-timeline-dated" : ""}>
        ${entries.map(({ article, category }) => {
          const { chronology } = article;
          const bounds = filterable
            ? ` data-category="${html(category)}" data-earliest="${chronology.start}" data-latest="${chronology.end ?? chronology.start}"`
            : "";
          return `<li${bounds}>
            <p class="timeline-date">${html(dateText(article.chronology))}
              ${article.chronology?.approximate ? '<small>Approximate</small>' : ""}
            </p>
            <div class="timeline-entry">
              <h3>${relatedLink(article)}</h3>
              ${article.summary.trim() ? `<p>${html(article.summary)}</p>` : ""}
            </div>
          </li>`;
        }).join("")}
      </ol>
    </section>`;
  }

  function render(workspace, options) {
    const dated = [];
    const unplaced = [];
    for (const entry of eventEntries(workspace)) {
      (entry.article.chronology?.start == null ? unplaced : dated).push(entry);
    }
    const byTitle = ({ article: a }, { article: b }) =>
      a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
    dated.sort((left, right) => {
      const a = left.article.chronology;
      const b = right.article.chronology;
      return b.start - a.start || (b.end ?? b.start) - (a.end ?? a.start) || byTitle(left, right);
    });
    unplaced.sort(byTitle);

    return `<section class="panel wiki-timeline" aria-labelledby="timeline-title">
      <h1 id="timeline-title">Timeline</h1>
      <a class="widget-link" href="#directory?codex=history">Browse history in the World Codex</a>
      ${dated.length ? filters() : ""}
      ${dated.length || unplaced.length
        ? `${group("Dated entries", "timeline-dated", dated, options, true)}
          ${group("Undated and unplaced entries", "timeline-unplaced", unplaced, options)}`
        : '<p class="muted">No timeline entries yet.</p>'}
    </section>`;
  }

  function mount(view) {
    const form = view.querySelector("[data-timeline-filters]");
    if (!form) return;

    const dated = view.querySelector("[data-timeline-dated]");
    const entries = [...dated.children];
    const error = form.querySelector("#timeline-filter-error");
    const status = view.querySelector("[data-timeline-status]");
    const { category, minimum, maximum } = form.elements;

    function clearError() {
      error.hidden = true;
      maximum.removeAttribute("aria-invalid");
      maximum.removeAttribute("aria-errormessage");
    }

    function apply(selectedCategory, min, max) {
      let count = 0;
      for (const entry of entries) {
        const matches = (!selectedCategory || selectedCategory === entry.dataset.category) &&
          Number(entry.dataset.earliest) >= min && Number(entry.dataset.latest) <= max;
        entry.hidden = !matches;
        if (matches) count += 1;
      }
      dated.hidden = count === 0;
      status.textContent = count
        ? `Showing ${count} dated ${count === 1 ? "entry" : "entries"}.`
        : "No dated entries match these filters.";
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      clearError();
      const min = minimum.value === "" ? -Infinity : minimum.valueAsNumber;
      const max = maximum.value === "" ? Infinity : maximum.valueAsNumber;
      if (min > max) {
        error.textContent = "Maximum years ago must be at least the minimum.";
        error.hidden = false;
        maximum.setAttribute("aria-invalid", "true");
        maximum.setAttribute("aria-errormessage", error.id);
        maximum.focus();
        return;
      }
      apply(category.value, min, max);
    });
    form.addEventListener("input", clearError);
    form.addEventListener("reset", () => {
      clearError();
      apply("", -Infinity, Infinity);
    });
    apply("", -Infinity, Infinity);
  }

  return { render, mount };
})();

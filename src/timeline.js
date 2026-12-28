const WikiTimeline = (() => {
  const BOOK_TITLE = "The Book of Time";
  const HOME_MILESTONE_LIMIT = 5;

  function eventCategory(type, article) {
    if ((article.editorial?.status ?? "approved") !== "approved") return null;
    const category = WikiCodex.categoryFor(type, article);
    const belongsOnTimeline = Boolean(article.chronology) || category === "event" || category === "history" ||
      /^(event|history)$/i.test(type?.name ?? "");
    return belongsOnTimeline ? category : null;
  }

  function eventEntries(workspace) {
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    const dated = [];
    const unplaced = [];
    for (const article of workspace.articles) {
      const category = eventCategory(types.get(article.typeId), article);
      if (category === null) continue;
      (article.chronology?.start == null ? unplaced : dated).push({ article, category });
    }
    const byTitle = ({ article: a }, { article: b }) =>
      a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
    dated.sort((left, right) => {
      const a = left.article.chronology;
      const b = right.article.chronology;
      return b.start - a.start || (b.end ?? b.start) - (a.end ?? a.start) || byTitle(left, right);
    });
    unplaced.sort(byTitle);
    return { dated, unplaced };
  }

  function dateText(date) {
    if (date?.label) return date.label;
    if (date?.start == null) return "Date unrecorded";
    if (date.end != null && date.end !== date.start) return `${date.start}–${date.end} years ago`;
    if (date.start === 0) return "Present";
    return `${date.start} ${date.start === 1 ? "year" : "years"} ago`;
  }

  function milestones(dated, limit) {
    if (dated.length <= limit) return dated;
    return Array.from({ length: limit }, (_, index) =>
      dated[Math.round(index * (dated.length - 1) / (limit - 1))],
    );
  }

  function homepageMilestones(dated) {
    if (dated.length <= HOME_MILESTONE_LIMIT) return dated;

    const featured = dated.filter(({ article }) => article.featured);
    const overflow = featured.length > HOME_MILESTONE_LIMIT;
    const candidates = overflow ? featured : dated;
    const chosen = new Set(overflow ? [] : featured);

    if (HOME_MILESTONE_LIMIT - chosen.size >= 2) {
      chosen.add(candidates[0]);
      chosen.add(candidates.at(-1));
    }

    while (chosen.size < HOME_MILESTONE_LIMIT) {
      const chosenYears = Array.from(chosen, ({ article }) => article.chronology.start);
      let next;
      let widestGap = -1;
      for (const entry of candidates) {
        if (chosen.has(entry)) continue;
        const year = entry.article.chronology.start;
        const gap = Math.min(...chosenYears.map((chosenYear) => Math.abs(year - chosenYear)));
        if (gap > widestGap) {
          widestGap = gap;
          next = entry;
        }
      }
      chosen.add(next);
    }

    return dated.filter((entry) => chosen.has(entry));
  }

  function markers(entries, currentId, html) {
    if (!entries.length) return '<p class="muted">No dated events yet.</p>';
    return `<ol class="timeline-markers" aria-label="Dated milestones, oldest to newest"
      style="--milestones:${entries.length}">
      ${entries.map(({ article }) => {
        const current = article.id === currentId;
        const caption = `<span class="timeline-marker-title">${html(article.title)}</span>
          <span class="timeline-marker-date">${html(dateText(article.chronology))}</span>`;
        return `<li>${current
          ? `<div class="timeline-marker" aria-current="page">${caption}<span class="timeline-current">This event</span></div>`
          : `<a class="timeline-marker" href="#article/${html(article.id)}">${caption}</a>`}</li>`;
      }).join("")}
    </ol>`;
  }

  function renderWidget(workspace, { html }) {
    const { dated } = eventEntries(workspace);
    return `<section class="panel timeline-preview timeline-home" aria-labelledby="home-timeline-title">
      <div class="timeline-preview-header">
        <h2 id="home-timeline-title">${BOOK_TITLE}</h2>
        <a class="widget-link" href="#timeline">Full timeline</a>
      </div>
      ${markers(homepageMilestones(dated), null, html)}
    </section>`;
  }

  function renderMiniature(workspace, article, { html }) {
    const type = workspace.types.find(({ id }) => id === article.typeId);
    if (eventCategory(type, article) === null) return "";

    const { dated } = eventEntries(workspace);
    const index = dated.findIndex((entry) => entry.article.id === article.id);
    const start = Math.max(0, Math.min(index - 1, dated.length - 3));
    const nearby = index < 0 ? milestones(dated, 3) : dated.slice(start, start + 3);
    return `<section class="timeline-preview article-mini-timeline" aria-labelledby="article-timeline-title">
      <h3 id="article-timeline-title">In world history</h3>
      ${markers(nearby, article.id, html)}
      ${index < 0 ? `<div class="timeline-unplaced-preview" aria-current="page">
        <strong>This event is unplaced</strong>
        <p class="muted">${html(dateText(article.chronology))}</p>
      </div>` : ""}
      <a class="widget-link" href="#timeline">Full timeline</a>
    </section>`;
  }

  function filters(authoring) {
    return `<form class="timeline-filters" aria-label="Timeline filters" data-timeline-filters${authoring ? "" : " novalidate"}>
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

  function group(title, id, entries, { html, relatedLink, authoring }, filterable = false) {
    if (!entries.length) return "";

    return `<section class="timeline-group" aria-labelledby="${id}">
      <h2 id="${id}">${title}</h2>
      ${filterable && !authoring ? `<div class="timeline-order form-row">
        <label for="timeline-order">Order dated entries</label>
        <select id="timeline-order">
          <option value="oldest">Oldest first</option>
          <option value="newest">Newest first</option>
        </select>
      </div>` : ""}
      ${filterable ? '<p class="muted" role="status" data-timeline-status></p>' : ""}
      <ol class="timeline-entries"${filterable ? " data-timeline-dated" : ""}>
        ${entries.map(({ article, category }) => {
          const { chronology } = article;
          const showApproximate = chronology?.approximate && (authoring || chronology.start != null);
          const bounds = filterable
            ? ` data-category="${html(category)}" data-earliest="${chronology.start}" data-latest="${chronology.end ?? chronology.start}"`
            : "";
          return `<li${bounds}>
            <p class="timeline-date">${html(dateText(article.chronology))}
              ${showApproximate ? '<small>Approximate</small>' : ""}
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
    const { dated, unplaced } = eventEntries(workspace);

    return `<section class="panel wiki-timeline" aria-labelledby="timeline-title">
      <h1 id="timeline-title">${BOOK_TITLE}</h1>
      <a class="widget-link" href="#directory?codex=history">Browse history in the World Codex</a>
      ${dated.length ? filters(options.authoring) : ""}
      ${dated.length || unplaced.length
        ? `${group("Dated entries", "timeline-dated", dated, options, true)}
          ${group("Undated and unplaced entries", "timeline-unplaced", unplaced, options)}`
        : '<p class="muted">No timeline entries yet.</p>'}
    </section>`;
  }

  function mount(view, initialFilters, { onApply } = {}) {
    const form = view.querySelector("[data-timeline-filters]");
    if (!form) return null;

    const dated = view.querySelector("[data-timeline-dated]");
    const entries = [...dated.children];
    const error = form.querySelector("#timeline-filter-error");
    const status = view.querySelector("[data-timeline-status]");
    const order = view.querySelector("#timeline-order");
    const newestFirst = order ? [...entries].sort((left, right) =>
      Number(left.dataset.earliest) - Number(right.dataset.earliest) ||
      Number(left.dataset.latest) - Number(right.dataset.latest),
    ) : null;
    const { category, minimum, maximum } = form.elements;
    const defaults = { category: "", minimum: "", maximum: "" };
    let appliedFilters;

    function clearError() {
      error.hidden = true;
      for (const bound of [minimum, maximum]) {
        bound.removeAttribute("aria-invalid");
        bound.removeAttribute("aria-errormessage");
      }
    }

    function showError(bound, message) {
      error.textContent = message;
      error.hidden = false;
      bound.setAttribute("aria-invalid", "true");
      bound.setAttribute("aria-errormessage", error.id);
      bound.focus();
    }

    function apply(filters) {
      const min = filters.minimum === "" ? -Infinity : Number(filters.minimum);
      const max = filters.maximum === "" ? Infinity : Number(filters.maximum);
      let count = 0;
      for (const entry of entries) {
        const matches = (!filters.category || filters.category === entry.dataset.category) &&
          Number(entry.dataset.earliest) >= min && Number(entry.dataset.latest) <= max;
        entry.hidden = !matches;
        if (matches) count += 1;
      }
      dated.hidden = count === 0;
      if (order && filters.order !== (appliedFilters?.order ?? "oldest")) {
        for (const entry of filters.order === "newest" ? newestFirst : entries) dated.append(entry);
      }
      status.textContent = count
        ? `Showing ${count} dated ${count === 1 ? "entry" : "entries"}.`
        : `No dated entries match these filters.${order ? " Widen the year range, choose another category, or reset filters." : ""}`;
      appliedFilters = filters;
      onApply?.(appliedFilters);
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      clearError();
      if (order) {
        for (const bound of [minimum, maximum]) {
          const { badInput, rangeUnderflow, stepMismatch, rangeOverflow } = bound.validity;
          if (badInput || rangeUnderflow || stepMismatch) {
            showError(bound, "Enter a whole number of years of 0 or more, or leave this field blank.");
            return;
          }
          if (rangeOverflow) {
            showError(bound, "Enter a smaller number of years, or leave this field blank.");
            return;
          }
        }
      }
      const min = minimum.value === "" ? -Infinity : minimum.valueAsNumber;
      const max = maximum.value === "" ? Infinity : maximum.valueAsNumber;
      if (min > max) {
        showError(maximum, "Maximum years ago must be at least the minimum.");
        return;
      }
      apply({ ...appliedFilters, category: category.value, minimum: minimum.value, maximum: maximum.value });
    });
    form.addEventListener("input", clearError);
    form.addEventListener("reset", () => {
      clearError();
      apply({ ...appliedFilters, ...defaults });
    });
    order?.addEventListener("change", () => apply({ ...appliedFilters, order: order.value }));

    const openingFilters = { ...defaults, ...initialFilters };
    if (order) {
      openingFilters.order = initialFilters?.order === "newest" ? "newest" : "oldest";
      order.value = openingFilters.order;
    }
    category.value = openingFilters.category;
    minimum.value = openingFilters.minimum;
    maximum.value = openingFilters.maximum;
    apply(openingFilters);
    return () => appliedFilters;
  }

  return { render, mount, renderWidget, renderMiniature };
})();

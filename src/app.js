(() => {
  "use strict";

  const SETTING_TITLE = "Continent of Alerion";
  const THEME_KEY = "hephastion-theme";
  const authoring = document.documentElement.dataset.edition === "author";
  const workspaceShell = document.getElementById("workspace");
  const workspaceName = document.getElementById("workspace-name");
  const workspaceStatus = document.getElementById("workspace-status");
  const themeToggle = document.querySelector(".theme-toggle");
  const searchForm = document.getElementById("global-search");
  const search = document.getElementById("search");
  const typeFilter = document.getElementById("type-filter");
  const articleList = document.getElementById("article-list");
  const directory = document.getElementById("article-directory");
  const toolbar = workspaceShell.querySelector(".toolbar");
  const siteHeader = document.querySelector(".site-header");
  const view = document.getElementById("view");
  const notice = document.getElementById("notice");
  const importFile = document.getElementById("import-file");
  const readerSearchScope = "Search matches article titles and alternate names.";

  let workspace = null;
  let hasUndownloadedChanges = false;
  let hasEditorChanges = false;
  let activeHash = location.hash;
  let activeHistoryIndex = history.state?.wikiIndex ?? 0;
  let restoringHistory = false;
  let importing = false;
  let renderedArticle = null;
  let renderedArticlePin = null;
  let mapReader = null;
  let readTimelineFilters = null;
  let preferredTheme;
  const viewHistory = new Map();
  const returnLinks = ".timeline-preview a, .wiki-timeline a, .codex-feature-link, .codex-directory-link, .reader-search-results a, [data-edition=reader] [data-map-result-pin]";

  function html(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  function announce(message) {
    notice.textContent = message;
  }

  function articleHash(id, section, pinIndex) {
    const params = new URLSearchParams();
    if (section) params.set("section", section);
    if (pinIndex !== null && pinIndex !== undefined) params.set("pin", pinIndex);
    return `#article/${id}${params.size ? `?${params}` : ""}`;
  }

  function directoryHash(typeId, query, codexCategory) {
    const type = typeId ? `/${typeId}` : "";
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (codexCategory) params.set("codex", codexCategory);
    return `#directory${type}${params.size ? `?${params}` : ""}`;
  }

  function currentRoute() {
    const [path, parameters] = activeHash.slice(1).split("?", 2);
    const [route, id] = path.split("/");
    const params = new URLSearchParams(parameters);
    return {
      route, id, query: params.get("q") ?? "", section: params.get("section") ?? "",
      codexCategory: (authoring ? WikiCodex.categories : WikiCodex.readerCategories)
        .find(({ id: categoryId }) => categoryId === params.get("codex")),
      mapLocation: params.get("location"), pinIndex: params.get("pin"),
    };
  }

  function option(value, label, selected) {
    return `<option value="${html(value)}"${value === selected ? " selected" : ""}>${html(label)}</option>`;
  }

  function workspaceType(id) {
    return workspace.types.find((type) => type.id === id);
  }

  function sortByTitle(articles) {
    return [...articles].sort((a, b) => a.title.localeCompare(b.title));
  }

  function updateStatus() {
    workspaceName.textContent = workspace.title;
    if (workspaceStatus) workspaceStatus.textContent = hasUndownloadedChanges ? "Undownloaded changes" : "";
  }

  function loadTheme() {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === "paper" || savedTheme === "ink") preferredTheme = savedTheme;
    } catch {
      // Some browsers restrict storage for local files.
    }
  }

  function applyTheme() {
    const theme = preferredTheme ?? workspace.appearance.theme;
    document.documentElement.dataset.theme = theme;
    themeToggle.setAttribute("aria-checked", String(theme === "ink"));
    /* @alerion */ WikiCapitalHome.refreshTheme();
  }

  function warnOnUnload(event) {
    event.preventDefault();
    event.returnValue = "";
  }

  function updateUnloadListener() {
    window.removeEventListener("beforeunload", warnOnUnload);
    if (hasUndownloadedChanges || hasEditorChanges) {
      window.addEventListener("beforeunload", warnOnUnload);
    }
  }

  function setEditorChanged(changed) {
    hasEditorChanges = changed;
    updateUnloadListener();
  }

  function canLeaveEditor() {
    return !hasEditorChanges || window.confirm("Discard the unapplied changes in this editor?");
  }

  function canRestoreBackup() {
    return !(hasUndownloadedChanges || hasEditorChanges)
      || window.confirm("Restore this backup and discard changes you haven’t downloaded?");
  }

  function linksTo(href) {
    return [...view.querySelectorAll(returnLinks)].filter((link) => link.getAttribute("href") === href);
  }

  function rememberView(trigger = document.activeElement) {
    const { route } = currentRoute();
    const state = { hash: activeHash, left: window.scrollX, top: window.scrollY };
    if (!route) {
      state.homeCategory = view.querySelector('[data-codex-category][aria-expanded="true"]')?.dataset.codexCategory;
      state.homeFactionGroups = [...view.querySelectorAll("[data-home-faction-group][open]")]
        .map((group) => group.dataset.homeFactionGroup);
    } else if (route === "directory" && !authoring) {
      state.openGroups = [...view.querySelectorAll("[data-codex-group][open]")]
        .map((group) => group.dataset.codexGroup);
      const filter = view.querySelector("#reader-codex-filter");
      if (filter?.value.trim()) {
        state.directoryFilter = {
          value: filter.value,
          unfilteredOpenGroups: [...view.querySelectorAll("[data-codex-unfiltered-open]")]
            .map((group) => group.dataset.codexGroup),
        };
      }
    } else if (route === "timeline") {
      state.timelineFilters = readTimelineFilters?.();
    } else if (route === "map" && mapReader) {
      state.mapFilters = mapReader.readFilters();
    } else if (route !== "article" || !view.querySelector(".article-mini-timeline")) {
      return;
    }
    if (trigger?.matches(returnLinks)) {
      state.focusHref = trigger.getAttribute("href");
      state.focusLinkIndex = linksTo(state.focusHref).indexOf(trigger);
    }
    viewHistory.set(activeHistoryIndex, state);
  }

  function restoreViewPosition(state, focus) {
    if (focus) {
      const candidates = state.focusHref ? linksTo(state.focusHref) : [];
      const link = candidates[state.focusLinkIndex] ?? candidates[0];
      (link || view).focus({ preventScroll: true });
    }
    window.scrollTo(state.left, state.top);

    // Images can add height after the first layout, which may clamp the scroll position.
    const { scrollX, scrollY } = window;
    if (Math.abs(scrollX - state.left) <= 1 && Math.abs(scrollY - state.top) <= 1) return;
    const pending = [...view.querySelectorAll("img")].filter((image) => !image.complete);
    if (!pending.length) return;
    const index = activeHistoryIndex;
    Promise.allSettled(pending.map((image) => image.decode())).then(() => {
      if (index === activeHistoryIndex && state.hash === activeHash &&
          scrollX === window.scrollX && scrollY === window.scrollY) {
        window.scrollTo(state.left, state.top);
      }
    });
  }

  function writeRoute(hash, replace) {
    if (!replace) {
      for (const index of viewHistory.keys()) {
        if (index > activeHistoryIndex) viewHistory.delete(index);
      }
      activeHistoryIndex += 1;
    }
    viewHistory.delete(activeHistoryIndex);
    history[replace ? "replaceState" : "pushState"]({ wikiIndex: activeHistoryIndex }, "", hash || "#");
    activeHash = location.hash;
  }

  function navigate(hash, replace = false, focus = true, trigger) {
    if (hash !== activeHash) {
      if (!canLeaveEditor()) return;
      rememberView(trigger);
      writeRoute(hash, replace);
    } else if (hasEditorChanges) {
      return;
    }
    renderView(focus);
    if (trigger?.matches(".map-widget-link")) {
      mapReader?.unfold();
    }
  }

  function handleHistoryChange() {
    const historyIndex = history.state?.wikiIndex;
    if (restoringHistory) {
      if (historyIndex === activeHistoryIndex) restoringHistory = false;
      return;
    }
    if (location.hash === activeHash) {
      if (historyIndex !== undefined) activeHistoryIndex = historyIndex;
      return;
    }
    if (!canLeaveEditor()) {
      if (historyIndex === undefined || historyIndex === activeHistoryIndex) {
        writeRoute(activeHash, true);
      } else {
        // Restore the prior entry without discarding its Back and Forward neighbors.
        restoringHistory = true;
        history.go(activeHistoryIndex - historyIndex);
      }
      return;
    }
    rememberView();
    activeHash = location.hash;
    activeHistoryIndex = historyIndex ?? activeHistoryIndex + 1;
    if (historyIndex === undefined) {
      viewHistory.delete(activeHistoryIndex);
      history.replaceState({ wikiIndex: activeHistoryIndex }, "");
    }
    const state = viewHistory.get(activeHistoryIndex);
    if (workspace) renderView(true, state?.hash === activeHash ? state : undefined);
  }

  function showWorkspace(next, keepRoute = false) {
    workspace = next;
    viewHistory.clear();
    hasUndownloadedChanges = false;
    applyTheme();
    document.documentElement.dataset.background = workspace.appearance.background;
    workspaceShell.hidden = false;
    search.value = "";
    if (typeFilter) typeFilter.value = "";
    announce("");
    updateStatus();

    if (!keepRoute && location.hash) writeRoute("", true);
    renderView(!keepRoute);
  }

  function setDirectoryType(typeId) {
    typeFilter.innerHTML = option("", "All types", typeId)
      + workspace.types.map((type) => option(type.id, type.name, typeId)).join("");
  }

  function articlesInCodex(category) {
    if (!category) return workspace.articles;
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    const childrenOf = authoring ? WikiCodex.childrenOf : WikiCodex.readerChildrenOf;
    const categoryFor = authoring ? WikiCodex.categoryFor : WikiCodex.readerCategoryFor;
    const categories = new Set([category.id, ...childrenOf(category.id).map(({ id }) => id)]);
    const includeEventTypes = !authoring && category.id === "event";
    return workspace.articles.filter((article) => {
      const type = types.get(article.typeId);
      return categories.has(categoryFor(type, article))
        || (includeEventTypes && type &&
          (WikiTemplates.forType(type)?.id === "event" || WikiCodex.categoryFor(type) === "event"));
    });
  }

  function renderDirectory() {
    const route = currentRoute();
    const articles = articlesInCodex(route.route === "directory" ? route.codexCategory : undefined);
    const results = WikiSearch.rank(articles, search.value, typeFilter.value);
    const list = results.map((article) => {
      const current = [articleHash(article.id), `#edit/${article.id}`].includes(activeHash);
      return `<li><a class="entry-link" href="${articleHash(article.id)}"${current ? ' aria-current="page"' : ""}>
        <span>${html(article.title)}</span><small>${html(workspaceType(article.typeId).name)}</small>
      </a></li>`;
    }).join("");
    articleList.innerHTML = list || `<li class="muted">${workspace.articles.length
      ? "No matching articles." : "No articles yet."}</li>`;
  }

  function renderView(focus, viewState) {
    const { route, id, query, section, codexCategory, mapLocation, pinIndex } = currentRoute();
    const article = (route === "article" || (authoring && (route === "edit" || route === "retire")))
      ? workspace.articles.find((entry) => entry.id === id)
      : null;
    if (route === "article" && article && article === renderedArticle && pinIndex === renderedArticlePin) {
      focusArticleSection(section, focus, viewState);
      return;
    }
    if (route === "map" && mapReader) {
      mapReader.restoreFilters(viewState?.mapFilters);
      mapReader.select(mapLocation, pinIndex, focus);
      if (viewState) restoreViewPosition(viewState, focus && Boolean(viewState.focusHref));
      return;
    }

    setEditorChanged(false);
    /* @alerion */ WikiCapitalHome.dispose();
    /* @alerion */ WikiFactionArticle.dispose();
    mapReader?.dispose();
    mapReader = null;
    readTimelineFilters = null;
    renderedArticle = route === "article" ? article ?? null : null;
    renderedArticlePin = renderedArticle ? pinIndex : null;
    const type = workspaceType(id);
    if (directory) directory.hidden = !authoring || !route || ["map", "map-edit", "timeline", "registry"].includes(route) || Boolean(renderedArticle);
    if (toolbar) toolbar.hidden = !authoring || !route;
    if (authoring && typeFilter) setDirectoryType(route === "directory" ? type?.id ?? "" : typeFilter.value);
    if (route === "directory") search.value = query;
    if (route === "article" && article) renderArticle(article, pinIndex);
    else if (authoring && route === "retire" && article) renderRemovalReview(article.id, pinIndex);
    else if (authoring && route === "edit" && article) renderArticleEditor(article);
    else if (authoring && route === "new") renderArticleEditor(null);
    else if (authoring && route === "types") renderTypes();
    else if (authoring && route === "type" && (type || !id)) renderTypeEditor(type ?? null);
    else if (route === "directory") {
      if (authoring) renderBrowse(codexCategory);
      else renderReaderDirectory(id, query, codexCategory, viewState?.openGroups, viewState?.directoryFilter);
    } else if (route === "map") view.innerHTML = WikiMap.renderPage(workspace, { html });
    else if (route === "timeline") {
      const savedFilters = authoring ? undefined : history.state?.timelineFilters;
      view.innerHTML = WikiTimeline.render(workspace, { html, relatedLink, authoring });
      readTimelineFilters = WikiTimeline.mount(view, viewState?.timelineFilters ?? savedFilters, {
        onApply: authoring ? undefined : (timelineFilters) => {
          history.replaceState({ ...history.state, timelineFilters }, "");
        },
      });
    } else if (authoring && route === "map-edit") renderMapEditor();
    else if (authoring && route === "registry") WikiRegistry.mount(view);
    else if (route) renderMissing();
    else renderOverview(viewState?.homeCategory, viewState?.homeFactionGroups);

    if (authoring && typeFilter && articleList) renderDirectory();
    focusArticleSection(renderedArticle ? section : "", focus, route === "map" ? undefined : viewState);
    if (route === "map") {
      /* @alerion */ WikiAlerionMap.removeEmptyFilters(view, workspace);
      mapReader = WikiMap.mountReader(view, workspace, { html });
      mapReader?.restoreFilters(viewState?.mapFilters);
      mapReader?.select(mapLocation, pinIndex, focus);
      if (viewState) restoreViewPosition(viewState, focus && Boolean(viewState.focusHref));
    }
  }

  function updateHeaderHeight() {
    const height = Math.ceil(siteHeader.getBoundingClientRect().height);
    document.documentElement.style.setProperty("--wiki-header-height", `${height}px`);
    return height;
  }

  function focusArticleSection(section, focus, viewState) {
    const heading = section ? document.getElementById(`article-section-${section}`) : null;
    const target = heading && view.contains(heading) ? heading : null;
    for (const link of view.querySelectorAll("[data-article-section]")) {
      if (target && link.dataset.articleSection === section) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    }
    if (viewState) {
      restoreViewPosition(viewState, focus);
    } else if (target) {
      target.focus({ preventScroll: true });
      const headerOffset = updateHeaderHeight() + 16;
      const targetRect = target.getBoundingClientRect();
      const breadcrumb = !authoring && section === "overview"
        ? target.closest(".article-heading")?.querySelector(".article-breadcrumb")
        : null;
      const breadcrumbTop = breadcrumb?.getBoundingClientRect().top;
      const fitsWithBreadcrumb = breadcrumbTop !== undefined &&
        headerOffset + targetRect.bottom - breadcrumbTop <= window.innerHeight - 6;
      const top = fitsWithBreadcrumb ? breadcrumbTop : targetRect.top;
      window.scrollTo(0, Math.max(0, window.scrollY + top - headerOffset));
    } else if (focus) {
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });
    }
  }

  function renderOverview(activeCategory, openFactionGroups) {
    view.innerHTML = WikiHome.render(workspace, { html });
    WikiHome.mount(view, workspace, { html, authoring, activeCategory, openFactionGroups });
    /* @alerion */ WikiCapitalHome.mount(view);
  }

  function renderMapEditor() {
    WikiMap.mountEditor(view, workspace, {
      html,
      onChange: () => setEditorChanged(true),
      onApply: (map) => commitChange({ ...workspace, map }, "#map", "Map applied. Save an author copy to keep your changes."),
      onCancel: () => navigate("#map", true),
    });
  }

  function codexCategoryNotice(category) {
    if (!category) return "";
    const parent = WikiCodex.categories.find(({ id }) => id === category.parentId);
    const readerScope = !authoring && ({
      event: "Includes articles filed under Events and Event articles filed elsewhere.",
      faction: "In the Codex listing, affiliated groups appear under their faction. Groups without a listed faction are listed together.",
      groups: "Includes all Groups, including those shown under their affiliated faction.",
      location: "Locations include settlements and sites. Geography covers regions and natural features.",
      geography: "Geography covers regions and natural features. Location covers settlements and sites.",
    })[category.id];
    return `<p><strong>${html(category.label)}</strong>
      ${parent ? ` · <a href="${html(directoryHash("", "", parent.id))}">Back to ${html(parent.label)}</a>` : ""}
      · <a href="#directory">All categories</a>
      ${category.id === "history" ? ' · <a href="#timeline">The Book of Time</a>' : ""}</p>
      ${readerScope ? `<p class="muted">${html(readerScope)}</p>` : ""}`;
  }

  function renderBrowse(category) {
    const query = search.value.trim();
    view.innerHTML = `<section class="panel" aria-labelledby="browse-title">
      <h1 id="browse-title">${query ? "Search results" : "Browse articles"}</h1>
      ${codexCategoryNotice(category)}
      <p class="muted">${query
        ? `Showing matches for “${html(query)}” in the article directory.`
        : "Select an article from the directory, or search from the bar above."}</p>
    </section>`;
  }

  function renderReaderSearch(typeId, searchTerm, category) {
    const selectedType = workspaceType(typeId);
    const articles = articlesInCodex(category);
    const types = new Set(articles.map((article) => article.typeId));
    const options = workspace.types
      .filter((type) => types.has(type.id) || type === selectedType)
      .sort((left, right) => left.name.localeCompare(right.name))
      .map(({ id, name }) => option(id, name, typeId)).join("");
    const results = WikiSearch.findMatches(articles, searchTerm, selectedType?.id, { includeAliases: true });
    const list = results.map(({ article, alias }) => {
      const text = WikiSearch.snippet(WikiArticle.summary(workspace, article).text);
      return `<li>${relatedLink(article)}
        ${alias ? `<p class="muted">Alternate name: ${html(alias)}</p>` : ""}
        ${text ? `<p>${html(text)}</p>` : ""}</li>`;
    }).join("");
    const count = results.length === 0 ? "No matches" : `${results.length} ${results.length === 1 ? "match" : "matches"}`;
    const empty = selectedType
      ? `<p>No ${html(selectedType.name)} articles match this search.
          <a href="${html(directoryHash("", searchTerm, category?.id))}">Show all types</a></p>`
      : "<p>Try a shorter title or an alternate name.</p>";
    view.innerHTML = `<section class="panel reader-directory" aria-labelledby="reader-directory-title">
      <h1 id="reader-directory-title">Search results</h1>
      ${codexCategoryNotice(category)}
      <p class="muted">${readerSearchScope}</p>
      <div class="reader-search-tools">
        <label for="reader-search-type" data-reader-search-submitted>Article type
          <select id="reader-search-type" aria-describedby="reader-search-count">
            ${option("", "All types", selectedType?.id ?? "")}${options}
          </select>
        </label>
        <a class="button secondary" href="${html(directoryHash("", "", category?.id))}">Clear search</a>
      </div>
      <p class="muted reader-search-pending" role="status" data-reader-search-pending></p>
      <div data-reader-search-submitted>
        <p id="reader-search-count" class="muted">${count} for “${html(searchTerm)}”</p>
        ${list ? `<ol class="reader-search-results link-list">${list}</ol>` : empty}
      </div>
    </section>`;
    const filter = view.querySelector("#reader-search-type");
    filter.addEventListener("change", () => {
      navigate(directoryHash(filter.value, searchTerm, category?.id), false, false);
      view.querySelector("#reader-search-type").focus({ preventScroll: true });
    });
  }

  function syncReaderSearchPending() {
    const status = view.querySelector("[data-reader-search-pending]");
    if (!status) return;
    const value = search.value.trim();
    const changed = value !== currentRoute().query.trim();
    let message = "";
    if (changed) {
      message = value ? "Search pending. Choose Search to update the results."
        : "Search pending. Choose Search or Clear search to return to the directory.";
    }
    if (status.textContent !== message) status.textContent = message;
    for (const submitted of view.querySelectorAll("[data-reader-search-submitted]")) submitted.hidden = changed;
  }

  function renderReaderDirectory(typeId, query, category, openGroups, initialFilter) {
    const searchTerm = query.trim();
    if (searchTerm) {
      renderReaderSearch(typeId, searchTerm, category);
      return;
    }

    const types = new Map(workspace.types.map((type) => [type.id, type]));
    const grouped = new Map();
    for (const article of sortByTitle(workspace.articles)) {
      const categoryId = WikiCodex.readerCategoryFor(types.get(article.typeId), article);
      if (!grouped.has(categoryId)) grouped.set(categoryId, []);
      grouped.get(categoryId).push(article);
    }

    const categories = category ? [category] : [...WikiCodex.topLevelCategories];
    if (!category && grouped.has("")) categories.push({ id: "", label: "Uncategorized" });
    if (category?.id === "event") {
      const filedElsewhere = articlesInCodex(category).filter((article) =>
        WikiCodex.readerCategoryFor(types.get(article.typeId), article) !== "event",
      );
      if (filedElsewhere.length) {
        const id = "event-elsewhere";
        grouped.set(id, sortByTitle(filedElsewhere));
        categories.push({ id, label: "Event articles filed elsewhere", initiallyOpen: true });
      }
    }
    const selectedType = types.get(typeId);
    const restoredGroups = openGroups ? new Set(openGroups) : null;
    const affiliations = WikiCodex.factionGroups(workspace, types);
    const affiliated = new Set([...affiliations.values()].flatMap(({ groups }) => groups.map(({ id }) => id)));
    const hasSelectedType = (id) => selectedType && (
      WikiCodex.categoryFor(selectedType) === id || grouped.get(id)?.some((article) => article.typeId === selectedType.id)
    );
    function renderFactionSubgroup(faction) {
      const affiliation = affiliations.get(faction.id);
      if (!affiliation) return "";
      const key = `faction/${faction.id}`;
      const open = restoredGroups?.has(key) ?? (selectedType && affiliation.groups.some((group) => group.typeId === selectedType.id));
      return `<details class="reader-directory-group faction-directory-subgroup" data-codex-group="${html(key)}"${open ? " open" : ""}>
        <summary>Groups affiliated with ${html(faction.title)}</summary>
        <ul>${sortByTitle(affiliation.groups).map((group) =>
          `<li data-codex-entry><a class="codex-directory-link" href="${articleHash(group.id)}">${html(group.title)}</a></li>`,
        ).join("")}</ul>
      </details>`;
    }
    function renderGroup({ id, label, initiallyOpen }) {
      const entries = (grouped.get(id) ?? []).filter((article) =>
        id !== "groups" || category?.id === "groups" || !affiliated.has(article.id),
      );
      const children = WikiCodex.readerChildrenOf(id);
      const open = restoredGroups ? restoredGroups.has(id)
        : initiallyOpen || category?.id === id || hasSelectedType(id) || children.some((child) => hasSelectedType(child.id));
      const list = entries.map((article) => `<li data-codex-entry><a class="codex-directory-link"
        href="${articleHash(article.id)}">${html(article.title)}</a>
        ${id === "faction" ? renderFactionSubgroup(article) : ""}</li>`).join("");
      const hasBroaderListing = (id === "event" || id === "groups") && category?.id !== id;
      return `<details class="reader-directory-group" data-codex-group="${html(id)}"${open ? " open" : ""}>
        <summary>${html(label)}</summary>
        ${id === "groups" && category?.id !== "groups" ? '<p class="muted">Groups without a listed faction.</p>' : ""}
        ${list ? `<ul>${list}</ul>` : children.length ? "" : '<p class="muted">No articles in this category yet.</p>'}
        ${hasBroaderListing ? `<p><a class="codex-directory-link" href="${html(directoryHash("", "", id))}">Browse all ${html(label)}</a></p>` : ""}
        ${children.map(renderGroup).join("")}
      </details>`;
    }
    view.innerHTML = `<section class="panel reader-directory" aria-labelledby="reader-directory-title">
      <h1 id="reader-directory-title">World Codex</h1>
      ${codexCategoryNotice(category)}
      <div class="reader-codex-filter">
        <label for="reader-codex-filter">Filter this directory
          <input id="reader-codex-filter" type="text" autocomplete="off" placeholder="Article title" aria-controls="reader-codex-entries">
        </label>
        <button class="secondary" type="button" data-clear-codex-filter>Clear filter</button>
      </div>
      <p class="muted reader-codex-count" data-codex-count role="status"></p>
      <div id="reader-codex-entries" class="reader-directory-groups">${categories.map(renderGroup).join("")}</div>
    </section>`;
    mountReaderDirectoryFilter(initialFilter, restoredGroups);
  }

  function mountReaderDirectoryFilter(initialFilter, restoredGroups) {
    const filter = view.querySelector("#reader-codex-filter");
    const clear = view.querySelector("[data-clear-codex-filter]");
    const count = view.querySelector("[data-codex-count]");
    const groups = [...view.querySelectorAll("[data-codex-group]")];
    const normalize = (value) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase().replace(/\s+/g, " ").trim();
    const entries = [...view.querySelectorAll("[data-codex-entry]")].reverse().map((item) => ({
      item,
      title: normalize(item.querySelector(":scope > a").textContent),
    }));
    let filtering = Boolean(initialFilter);
    if (initialFilter) {
      filter.value = initialFilter.value;
      const unfiltered = new Set(initialFilter.unfilteredOpenGroups);
      for (const group of groups) {
        group.toggleAttribute("data-codex-unfiltered-open", unfiltered.has(group.dataset.codexGroup));
      }
    }

    function applyFilter(openGroups) {
      const term = normalize(filter.value);
      if (term && !filtering) {
        for (const group of groups) group.toggleAttribute("data-codex-unfiltered-open", group.open);
      }
      let matches = 0;
      for (const { item, title } of entries) {
        const matched = title.includes(term);
        if (matched) matches += 1;
        item.hidden = !matched && !item.querySelector("[data-codex-entry]:not([hidden])");
      }
      for (const group of groups) {
        group.hidden = Boolean(term) && !group.querySelector("[data-codex-entry]:not([hidden])");
        if (term) group.open = !group.hidden && (!openGroups || openGroups.has(group.dataset.codexGroup));
        else if (filtering) group.open = group.hasAttribute("data-codex-unfiltered-open");
      }
      filtering = Boolean(term);
      clear.disabled = !filter.value;
      count.textContent = term
        ? `${matches} of ${entries.length} articles ${matches === 1 ? "matches" : "match"}`
        : `${entries.length} ${entries.length === 1 ? "article" : "articles"}`;
    }

    filter.addEventListener("input", () => applyFilter());
    clear.addEventListener("click", () => {
      filter.value = "";
      applyFilter();
      filter.focus();
    });
    applyFilter(initialFilter && restoredGroups);
  }

  function renderMissing() {
    view.innerHTML = `<section class="panel empty"><h1>Page unavailable</h1>
      <p>The requested page isn’t in this workspace.</p>
      <a href="#directory">Open directory</a></section>`;
  }

  function relatedLink(article) {
    return `<a href="${articleHash(article.id)}">${html(article.title)}</a>
      <span class="muted"> · ${html(workspaceType(article.typeId).name)}</span>`;
  }

  function renderArticle(article, pinIndex) {
    view.innerHTML = WikiArticleView.render(workspace, article, {
      html,
      relatedLink,
      authoring,
      pinIndex,
      sectionHref: (id) => articleHash(article.id, id, pinIndex),
      directoryHref: (id) => directoryHash("", "", id),
    });
    if (!authoring) WikiMedia.mountReader(view);
    /* @alerion */ WikiAlerionMap.showUnmarkedPreview(view, workspace);
    /* @alerion */ WikiFactionArticle.mount(view, article, factionByArticle[article.id]);
  }

  function renderRemovalReview(articleId, pinIndex) {
    const { target, inbound, pinCount, areaCount } = WikiRetire.review(workspace, articleId);
    const items = [...inbound].sort((a, b) => a.article.title.localeCompare(b.article.title)).map(({ article, linked, inlineLinked, fields }) => {
      const references = fields.map((field) => html(field.name)).join(", ");
      return `<li>
        ${relatedLink(article)}
        <ul>
          ${linked ? "<li>Ordinary article link</li>" : ""}
          ${inlineLinked ? "<li>Inline article link</li>" : ""}
          ${references ? `<li>Reference ${fields.length === 1 ? "field" : "fields"} ${references}</li>` : ""}
        </ul>
      </li>`;
    }).join("");

    view.innerHTML = `<section class="panel" aria-labelledby="removal-title">
      <h1 id="removal-title">Review removal</h1>
      <p>Remove <strong>${html(target.title)}</strong> from this workspace?</p>
      <h2>Articles affected</h2>
      ${items ? `<ul class="link-list">${items}</ul>` : '<p class="muted">No other articles link to this entry.</p>'}
      <p>${pinCount} linked map ${pinCount === 1 ? "pin" : "pins"} will be removed.</p>
      ${areaCount ? `<p>${areaCount} linked map ${areaCount === 1 ? "area" : "areas"} will be removed.</p>` : ""}
      <p class="muted">Save an author copy or publish a reader copy to carry this change forward.</p>
      <div class="actions">
        <button type="button" class="danger" data-action="confirm-removal" data-id="${html(articleId)}">Remove article</button>
        <a class="button secondary" href="${html(articleHash(articleId, "", pinIndex))}">Cancel</a>
      </div>
    </section>`;
  }

  function articlesById(ids) {
    const wanted = new Set(ids);
    return workspace.articles.filter((article) => wanted.has(article.id));
  }

  function articleChoices(excludedId, selected = "") {
    const choices = sortByTitle(workspace.articles.filter((article) => article.id !== excludedId))
      .map((article) => ({
        id: article.id,
        label: `${article.title} — ${workspaceType(article.typeId).name}`,
      }));
    const labelCounts = new Map();
    for (const { label } of choices) labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
    return choices.map(({ id, label }) =>
      option(id, labelCounts.get(label) > 1 ? `${label} (${id.slice(-8)})` : label, selected),
    ).join("");
  }

  function articleField(field, value) {
    const id = `article-field-${field.id}`;
    return `<div class="form-row">
      <label for="${id}">${html(field.name)}</label>
      ${field.kind === "reference"
        ? `<select id="${id}" data-field="${field.id}">${option("", "Choose an article", value)}${articleChoices(null, value)}</select>`
        : `<input id="${id}" data-field="${field.id}" value="${html(value)}">`}
    </div>`;
  }

  function updateArticleFields(form, typeId, values) {
    const type = workspaceType(typeId);
    form.querySelector("#article-fields").innerHTML = type.fields.map((field) =>
      articleField(field, values[field.id] || ""),
    ).join("");
  }

  function sectionStarters(form) {
    return WikiTemplates.forType(workspaceType(form.elements.typeId.value))?.sections ?? [];
  }

  function updateInsertStartersButton(form) {
    const insertButton = form.querySelector('[data-action="insert-section-starters"]');
    if (insertButton) {
      insertButton.disabled = Boolean(form.elements.body.value.trim()) || !sectionStarters(form).some((section) => !section.optional);
    }
  }

  function renderSectionStarters(form) {
    const host = form.querySelector("[data-section-starters]");
    const sections = sectionStarters(form);
    host.hidden = !sections.length;
    if (!sections.length) {
      host.replaceChildren();
      return;
    }

    const isOpen = host.querySelector("details")?.open;
    const items = sections.map(({ title, prompt, optional }) => `<li><strong>${html(title)}</strong>
      ${optional ? '<small class="muted">(optional)</small>' : ""} <span class="muted">${html(prompt)}</span></li>`).join("");
    host.innerHTML = `<details${isOpen ? " open" : ""}>
      <summary>Section starters</summary>
      <ul class="link-list">${items}</ul>
      <button type="button" class="secondary" data-action="insert-section-starters" aria-describedby="section-starters-hint">Insert section starters</button>
      <p id="section-starters-hint" class="muted">Inserts standard headings into an empty body. Add optional headings where they fit.</p>
    </details>`;
    updateInsertStartersButton(form);
  }

  function insertSectionStarters(form) {
    const body = form.elements.body;
    if (body.value.trim()) return;
    const sections = sectionStarters(form).filter((section) => !section.optional);
    if (!sections.length) return;
    body.value = `${sections.map(({ level, title }) => `${"#".repeat(level)} ${title}`).join("\n\n")}\n`;
    updateInsertStartersButton(form);
    setEditorChanged(true);
    body.focus();
  }

  function editLinkRow(article) {
    return `<li data-target="${article.id}">
      <span>${html(article.title)} <small class="muted">${html(workspaceType(article.typeId).name)}</small></span>
      <button type="button" class="secondary" data-action="remove-link" aria-label="Remove link to ${html(article.title)}">Remove</button>
    </li>`;
  }

  function renderArticleMetadata(article) {
    const status = article?.editorial?.status ?? (article ? "approved" : "draft");
    const category = article?.codexCategory ?? "";
    const chronology = article?.chronology;
    return `<fieldset class="form-row"><legend>Editorial</legend>
      <div class="form-row">
        <label for="article-publication-status">Publication status</label>
        <select id="article-publication-status" name="publicationStatus" aria-describedby="article-status-hint">
          ${option("draft", "Draft", status)}${option("approved", "Approved", status)}${option("restricted", "Restricted", status)}
        </select>
        <p class="muted" id="article-status-hint">Only approved articles are included in reader copies.</p>
      </div>
      <div class="form-row"><label for="article-source">Source</label>
        <input id="article-source" name="editorialSource" maxlength="2000" value="${html(article?.editorial?.source ?? "")}"></div>
      <div class="form-row"><label for="article-private-notes">Private notes</label>
        <textarea id="article-private-notes" name="editorialNotes" rows="3" maxlength="20000">\n${html(article?.editorial?.notes ?? "")}</textarea></div>
    </fieldset>
    <fieldset class="form-row"><legend>World Codex</legend>
      <div class="form-row"><label for="article-codex-category">Codex category</label>
        <select id="article-codex-category" name="codexCategory">
          ${option("", "Automatic by article type", category)}
          ${WikiCodex.categories.map(({ id, label }) => option(id, label, category)).join("")}
        </select></div>
      <label><input type="checkbox" name="featured"${article?.featured ? " checked" : ""}> Feature on homepage</label>
    </fieldset>
    <fieldset class="form-row" data-article-chronology hidden><legend>Chronology</legend>
      <p class="muted" id="chronology-hint">Use whole years before present. Larger numbers are older. A date label can stand alone.</p>
      <div class="form-row"><label for="article-chronology-label">Date label</label>
        <input id="article-chronology-label" name="chronologyLabel" maxlength="500" value="${html(chronology?.label ?? "")}"></div>
      <div class="form-row"><label for="article-chronology-start">Start (years before present)</label>
        <input id="article-chronology-start" name="chronologyStart" type="number" min="0" max="${Number.MAX_SAFE_INTEGER}" step="1" value="${html(chronology?.start ?? "")}" aria-describedby="chronology-hint"></div>
      <div class="form-row"><label for="article-chronology-end">End (years before present)</label>
        <input id="article-chronology-end" name="chronologyEnd" type="number" min="0" max="${Number.MAX_SAFE_INTEGER}" step="1" value="${html(chronology?.end ?? "")}" aria-describedby="chronology-hint"></div>
      <label><input type="checkbox" name="chronologyApproximate"${chronology?.approximate ? " checked" : ""}> Approximate date</label>
    </fieldset>`;
  }

  function readChronology(form) {
    const { chronologyLabel, chronologyStart, chronologyEnd, chronologyApproximate } = form.elements;
    const label = chronologyLabel.value.trim();
    const start = chronologyStart.value === "" ? null : chronologyStart.valueAsNumber;
    const end = chronologyEnd.value === "" ? null : chronologyEnd.valueAsNumber;
    if (!label && start === null && end === null) return null;
    return { label, start, end, approximate: chronologyApproximate.checked };
  }

  function updateChronologyVisibility(form) {
    const type = workspaceType(form.elements.typeId.value);
    const naturalCategory = WikiCodex.categoryFor(type);
    const category = form.elements.codexCategory.value;
    const datedCategory = [naturalCategory, category].some((id) => id === "event" || id === "history");
    form.querySelector("[data-article-chronology]").hidden = !datedCategory && !readChronology(form);
  }

  function renderArticleEditor(article) {
    const typeId = article?.typeId ?? workspace.types[0].id;
    const typeLocked = Boolean(article && Object.values(article.values).some(Boolean));
    view.innerHTML = `<section class="panel" aria-labelledby="article-editor-title">
      <h1 id="article-editor-title">${article ? "Edit article" : "New article"}</h1>
      <form id="article-editor" class="editor-form" data-id="${article?.id ?? ""}">
        <div class="form-row"><label for="article-title">Title</label>
          <input id="article-title" name="title" required value="${html(article?.title ?? "")}"></div>
        <div class="form-row"><label for="article-type">Article type</label>
          <select id="article-type" name="typeId"${typeLocked ? ' disabled aria-describedby="type-lock-reason"' : ""}>
            ${workspace.types.map((type) => option(type.id, type.name, typeId)).join("")}</select>
          ${typeLocked ? '<p class="muted" id="type-lock-reason">Clear and apply the custom field values before changing types.</p>' : ""}
        </div>
        <div class="form-row"><label for="article-summary">Summary</label>
          <input id="article-summary" name="summary" value="${html(article?.summary ?? "")}"></div>
        <div class="form-row"><label for="article-aliases">Alternate names</label>
          <textarea id="article-aliases" name="aliases" rows="2" aria-describedby="alias-hint">\n${html(article?.aliases.join("\n") ?? "")}</textarea>
          <p id="alias-hint" class="muted">Enter one alternate name per line.</p></div>
        <div class="form-row"><label for="article-body">Body</label>
          <p id="body-heading-hint" class="muted">Start a line with <code>## Heading</code> or <code>### Subheading</code>. For deeper sections, use up to six <code>#</code> characters.</p>
          <p id="body-link-hint" class="muted">Use <code>[[article:ID]]</code> to link to another article, or <code>[[article:ID|label]]</code> for different link text. Copy the ID after <code>#article/</code> in its address.</p>
          <textarea id="article-body" name="body" rows="9" aria-describedby="body-heading-hint body-link-hint">\n${html(article?.body ?? "")}</textarea></div>
        <div data-section-starters></div>
        <div data-article-media-editor></div>
        <div id="article-fields"></div>
        ${renderArticleMetadata(article)}
        <div class="form-row">
          <label for="article-link-add">Link to another article</label>
          <div class="actions">
            <select id="article-link-add" data-link-picker>${option("", "Choose an article", "")}${articleChoices(article?.id)}</select>
            <button type="button" class="secondary" data-action="add-link">Add link</button>
          </div>
          <ul class="link-list" id="editor-links">${articlesById(article?.links ?? []).map(editLinkRow).join("")}</ul>
        </div>
        <p class="error" data-form-error role="alert" hidden></p>
        <div class="actions">
          <button type="submit">Apply changes</button>
          <button type="button" class="secondary" data-action="cancel-article" data-id="${article?.id ?? ""}">Cancel</button>
        </div>
      </form>
    </section>`;

    const form = view.querySelector("#article-editor");
    WikiMedia.mountEditor(form.querySelector("[data-article-media-editor]"), article?.media ?? [], {
      onChange: () => setEditorChanged(true),
    });
    const drafts = new Map([[typeId, article?.values ?? {}]]);
    let currentTypeId = typeId;
    updateArticleFields(form, typeId, drafts.get(typeId));
    renderSectionStarters(form);
    updateChronologyVisibility(form);
    form.elements.body.addEventListener("input", () => updateInsertStartersButton(form));
    form.elements.codexCategory.addEventListener("change", () => updateChronologyVisibility(form));
    form.elements.typeId.addEventListener("change", () => {
      drafts.set(currentTypeId, readFields(form));
      currentTypeId = form.elements.typeId.value;
      updateArticleFields(form, currentTypeId, drafts.get(currentTypeId) ?? {});
      renderSectionStarters(form);
      updateChronologyVisibility(form);
    });
  }

  function renderTypes() {
    const availableTemplates = WikiTemplates.missingTypes(workspace.types);
    const rows = workspace.types.map((type) => {
      const count = workspace.articles.filter((article) => article.typeId === type.id).length;
      return `<li class="field-row"><div><strong>${html(type.name)}</strong>
        <small class="muted"> · ${count} ${count === 1 ? "article" : "articles"}</small></div>
        <button type="button" class="secondary" data-action="edit-type" data-id="${type.id}">Edit</button></li>`;
    }).join("");
    view.innerHTML = `<section class="panel" aria-labelledby="types-title">
      <p class="eyebrow">Workspace settings</p>
      <h1 id="types-title">Article types</h1><p>Use types to give related articles a common set of optional fields.</p>
      <ul class="entry-list">${rows}</ul>
      <div class="actions"><button type="button" data-action="new-type">New article type</button></div>
      ${availableTemplates.length ? `<div class="form-row">
        <label for="type-template">Starter template</label>
        <div class="actions">
          <select id="type-template">${availableTemplates.map(({ id, name }) => option(id, name)).join("")}</select>
          <button type="button" class="secondary" data-action="add-type-template">Add template</button>
        </div>
      </div>` : ""}
    </section>`;
  }

  function fieldInUse(typeId, fieldId) {
    return workspace.articles.some((article) => article.typeId === typeId && article.values[fieldId]);
  }

  function typeFieldRow(field, typeId) {
    const inUse = fieldInUse(typeId, field.id);
    return `<div class="field-row" data-schema-field="${field.id}">
      <div class="form-row"><label for="field-name-${field.id}">Field name</label>
        <input id="field-name-${field.id}" data-field-name required value="${html(field.name)}"></div>
      <div class="form-row"><label for="field-kind-${field.id}">Field kind</label>
        <select id="field-kind-${field.id}" data-field-kind${inUse ? " disabled" : ""}>
          ${option("text", "Text", field.kind)}${option("reference", "Article reference", field.kind)}</select></div>
      ${inUse ? '<small class="muted">Used by an article</small>'
        : '<button type="button" class="secondary" data-action="remove-field">Remove field</button>'}
    </div>`;
  }

  function renderTypeEditor(type) {
    view.innerHTML = `<section class="panel" aria-labelledby="type-editor-title">
      <h1 id="type-editor-title">${type ? "Edit article type" : "New article type"}</h1>
      <form id="type-editor" class="editor-form" data-id="${type?.id ?? ""}">
        <div class="form-row"><label for="type-name">Type name</label>
          <input id="type-name" name="name" required value="${html(type?.name ?? "")}"></div>
        <fieldset><legend>Optional fields</legend>
          <div id="type-fields">${(type?.fields ?? []).map((field) => typeFieldRow(field, type.id)).join("")}</div>
          <button type="button" class="secondary" data-action="add-field">Add field</button>
        </fieldset>
        <p class="error" data-form-error role="alert" hidden></p>
        <div class="actions"><button type="submit">Apply changes</button>
          <button type="button" class="secondary" data-action="manage-types">Cancel</button></div>
      </form>
    </section>`;
  }

  function renderFormError(form, message) {
    const error = form.querySelector("[data-form-error]");
    error.textContent = message;
    error.hidden = !message;
  }

  function readFields(form) {
    return Object.fromEntries([...form.querySelectorAll("[data-field]")]
      .map((field) => [field.dataset.field, field.value]).filter(([, value]) => value));
  }

  function commitChange(next, hash, message) {
    workspace = WikiModel.validateWorkspace(next);
    hasUndownloadedChanges = true;
    setEditorChanged(false);
    updateStatus();
    navigate(hash, true);
    announce(message);
  }

  function saveArticle(form) {
    const id = form.dataset.id || WikiModel.createId();
    const article = {
      id,
      typeId: form.elements.typeId.value,
      title: form.elements.title.value.trim(),
      summary: form.elements.summary.value.trim(),
      body: form.elements.body.value,
      aliases: [...new Set(form.elements.aliases.value.split("\n").map((alias) => alias.trim()).filter(Boolean))],
      links: [...form.querySelectorAll("[data-target]")].map((link) => link.dataset.target),
      values: readFields(form),
      media: WikiMedia.getEditorMedia(form.querySelector("[data-article-media-editor]")),
      editorial: {
        status: form.elements.publicationStatus.value,
        source: form.elements.editorialSource.value,
        notes: form.elements.editorialNotes.value,
      },
      codexCategory: form.elements.codexCategory.value,
      featured: form.elements.featured.checked,
      chronology: readChronology(form),
    };
    const articles = form.dataset.id ? workspace.articles.map((item) => item.id === id ? article : item)
      : [...workspace.articles, article];
    commitChange({ ...workspace, articles }, articleHash(id), "Article applied. Save an author copy to keep your changes.");
  }

  function saveType(form) {
    const id = form.dataset.id || WikiModel.createId();
    const fields = [...form.querySelectorAll("[data-schema-field]")].map((row) => ({
      id: row.dataset.schemaField,
      name: row.querySelector("[data-field-name]").value.trim(),
      kind: row.querySelector("[data-field-kind]").value,
    }));
    const type = { id, name: form.elements.name.value.trim(), fields };
    const previous = workspaceType(id);
    const fieldIds = new Set(fields.map((field) => field.id));
    if (previous?.fields.some((field) => !fieldIds.has(field.id) && fieldInUse(id, field.id))) {
      throw new Error("Clear values from a field before removing it.");
    }
    const types = previous ? workspace.types.map((item) => item.id === id ? type : item)
      : [...workspace.types, type];
    const articles = workspace.articles.map((article) => article.typeId === id ? {
      ...article,
      values: Object.fromEntries(Object.entries(article.values).filter(([fieldId]) => fieldIds.has(fieldId))),
    } : article);
    commitChange({ ...workspace, articles, types }, "#types", "Article type applied. Save an author copy to keep your changes.");
  }

  function addLink(button) {
    const form = button.form;
    const picker = form.querySelector("[data-link-picker]");
    const target = workspace.articles.find((article) => article.id === picker.value);
    if (!target) return;
    const list = form.querySelector("#editor-links");
    if ([...list.children].some((row) => row.dataset.target === target.id)) {
      renderFormError(form, "This article is already linked.");
      return;
    }
    list.insertAdjacentHTML("beforeend", editLinkRow(target));
    picker.value = "";
    renderFormError(form, "");
    setEditorChanged(true);
  }

  function addField(button) {
    const id = WikiModel.createId();
    button.form.querySelector("#type-fields").insertAdjacentHTML(
      "beforeend", typeFieldRow({ id, name: "", kind: "text" }, button.form.dataset.id),
    );
    document.getElementById(`field-name-${id}`).focus();
    setEditorChanged(true);
  }

  function downloadWorkspace(edition) {
    if (hasEditorChanges) {
      announce("Apply or cancel the open edit before downloading the workspace.");
      return;
    }
    try {
      const name = edition === "json" ? WikiOffline.downloadJson(workspace) : WikiOffline.downloadWorkspace(workspace, edition);
      if (edition !== "reader") hasUndownloadedChanges = false;
      updateUnloadListener();
      updateStatus();
      announce(`Download requested for ${name}. Check your browser’s downloads for the saved copy.`);
    } catch (error) {
      announce(error.message);
    }
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link && event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      const hash = link.getAttribute("href");
      navigate(hash === "#" ? "" : hash, false, true, link);
    }
  });

  function handleAuthorAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === "open-import") {
      importFile?.click();
      return;
    }
    if (!workspace) return;

    switch (action) {
      case "new-article": navigate("#new"); break;
      case "edit-article": navigate(`#edit/${id}`); break;
      case "review-removal": {
        const { pinIndex } = currentRoute();
        navigate(`#retire/${id}${pinIndex === null ? "" : `?${new URLSearchParams({ pin: pinIndex })}`}`);
        break;
      }
      case "confirm-removal": {
        const route = currentRoute();
        if (route.route !== "retire" || route.id !== id) return;
        try {
          commitChange(WikiRetire.remove(workspace, id), "#directory", "Article removed from the open workspace. Save an author copy to keep your changes.");
        } catch (error) {
          announce(error.message);
        }
        break;
      }
      case "edit-map": navigate("#map-edit"); break;
      case "preview-registry": navigate("#registry"); break;
      case "cancel-article": navigate(id ? articleHash(id) : "#directory", true); break;
      case "manage-types": navigate("#types"); break;
      case "new-type": navigate("#type"); break;
      case "add-type-template": {
        if (currentRoute().route !== "types") return;
        const templateId = view.querySelector("#type-template").value;
        const type = WikiTemplates.missingTypes(workspace.types).find(({ id }) => id === templateId);
        if (!type) return;
        try {
          commitChange({ ...workspace, types: [...workspace.types, type] }, "#types",
            `${type.name} added. Save an author copy to keep your changes.`);
        } catch (error) {
          announce(error.message);
        }
        break;
      }
      case "edit-type": navigate(`#type/${id}`); break;
      case "save-html": downloadWorkspace("author"); break;
      case "publish-reader": downloadWorkspace("reader"); break;
      case "export-json": downloadWorkspace("json"); break;
      case "insert-section-starters": insertSectionStarters(button.form); break;
      case "add-link": addLink(button); break;
      case "add-field": addField(button); break;
      case "remove-link": {
        const form = button.form;
        button.closest("[data-target]").remove();
        form.querySelector("[data-link-picker]").focus();
        setEditorChanged(true);
        break;
      }
      case "remove-field": {
        const form = button.form;
        button.closest("[data-schema-field]").remove();
        form.querySelector('[data-action="add-field"]').focus();
        setEditorChanged(true);
        break;
      }
    }
  }

  function submitEditor(event) {
    const form = event.target;
    if (form.id !== "article-editor" && form.id !== "type-editor") return;
    event.preventDefault();
    try {
      if (form.id === "article-editor") saveArticle(form);
      if (form.id === "type-editor") saveType(form);
    } catch (error) {
      renderFormError(form, error.message);
    }
  }

  function trackEditorInput(event) {
    const formId = event.target.form?.id;
    if ((formId === "article-editor" || formId === "type-editor") &&
      !event.target.hasAttribute("data-link-picker") && !event.target.closest("[data-article-media-editor]")) {
      setEditorChanged(true);
    }
  }

  async function importBackup() {
    const file = importFile.files[0];
    importFile.value = "";
    if (!file || importing) return;
    importing = true;
    try {
      const next = WikiModel.validateWorkspace(await WikiOffline.readJson(file));
      if (canRestoreBackup()) {
        showWorkspace(next);
        announce(`Restored ${next.title} from backup.`);
      }
    } catch (error) {
      announce(error.message);
    } finally {
      importing = false;
    }
  }

  themeToggle.addEventListener("click", () => {
    if (!workspace) return;
    preferredTheme = document.documentElement.dataset.theme === "ink" ? "paper" : "ink";
    applyTheme();
    try {
      localStorage.setItem(THEME_KEY, preferredTheme);
    } catch {
      // Keep the selection usable for the open page even without storage.
    }
  });
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = search.value.trim();
    const current = currentRoute();
    const refining = !authoring && current.route === "directory" && current.query.trim();
    navigate(directoryHash(
      refining && query ? workspaceType(current.id)?.id : "",
      query,
      refining ? current.codexCategory?.id : undefined,
    ));
  });
  if (!authoring) {
    searchForm.insertAdjacentHTML("beforeend", `<span id="reader-search-scope" hidden>${readerSearchScope}</span>
      <button type="submit">Search</button>`);
    search.setAttribute("aria-describedby", "reader-search-scope");
    search.addEventListener("input", syncReaderSearchPending);
  }
  if (authoring) {
    document.addEventListener("click", handleAuthorAction);
    view.addEventListener("submit", submitEditor);
    view.addEventListener("input", trackEditorInput);
    importFile?.addEventListener("change", importBackup);
    typeFilter?.addEventListener("change", () => {
      const { route, codexCategory } = currentRoute();
      if (route === "directory") {
        navigate(directoryHash(typeFilter.value, search.value.trim(), codexCategory?.id), false, false);
      } else {
        renderDirectory();
      }
    });
    search.addEventListener("input", () => {
      if (!workspace || !typeFilter) return;
      renderDirectory();
      const { route, codexCategory } = currentRoute();
      if (route === "directory") renderBrowse(codexCategory);
    });
  }
  window.addEventListener("hashchange", handleHistoryChange);
  window.addEventListener("popstate", handleHistoryChange);

  if (!authoring) workspaceName.title = "Go to homepage";
  loadTheme();
  updateHeaderHeight();
  if (typeof ResizeObserver === "function") new ResizeObserver(updateHeaderHeight).observe(siteHeader);

  try {
    const readerHistory = authoring ? {} : history.state;
    history.replaceState({ ...readerHistory, wikiIndex: activeHistoryIndex }, "");
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const embedded = WikiOffline.readEmbedded();
    const initial = embedded === null ? WikiModel.createWorkspace(SETTING_TITLE)
      : WikiModel.validateWorkspace(embedded);
    showWorkspace(initial, true);
  } catch (error) {
    showWorkspace(WikiModel.createWorkspace(SETTING_TITLE));
    announce(authoring ? `${error.message} Import a JSON backup to restore your articles.` : error.message);
  }
})();

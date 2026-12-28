(() => {
  "use strict";

  const home = document.getElementById("home");
  const workspaceShell = document.getElementById("workspace");
  const workspaceName = document.getElementById("workspace-name");
  const workspaceStatus = document.getElementById("workspace-status");
  const search = document.getElementById("search");
  const typeFilter = document.getElementById("type-filter");
  const articleList = document.getElementById("article-list");
  const view = document.getElementById("view");
  const notice = document.getElementById("notice");
  const importFile = document.getElementById("import-file");
  const workspaceForm = document.getElementById("new-workspace");

  let workspace = null;
  let hasUndownloadedChanges = false;
  let hasEditorChanges = false;
  let activeHash = location.hash;
  let importing = false;

  function html(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  function announce(message) {
    notice.textContent = message;
    notice.hidden = !message;
  }

  function articleHash(id) {
    return `#article/${id}`;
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
    workspaceName.textContent = workspace?.title ?? "";
    workspaceStatus.textContent = hasUndownloadedChanges
      ? "Undownloaded changes"
      : workspace ? "Workspace open" : "";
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

  function canLeaveWorkspace() {
    return !(hasUndownloadedChanges || hasEditorChanges)
      || window.confirm("Leave this workspace and discard changes you haven’t downloaded?");
  }

  function navigate(hash, replace = false) {
    if (!canLeaveEditor()) return;
    if (location.hash !== hash) {
      history[replace ? "replaceState" : "pushState"](null, "", hash || "#");
    }
    activeHash = location.hash;
    renderView(true);
  }

  function handleHistoryChange() {
    if (location.hash === activeHash) return;
    if (!canLeaveEditor()) {
      history.replaceState(null, "", activeHash || "#");
      return;
    }
    activeHash = location.hash;
    if (workspace) renderView(true);
  }

  function showWorkspace(next, dirty, keepRoute = false) {
    workspace = next;
    hasUndownloadedChanges = dirty;
    setEditorChanged(false);
    home.hidden = Boolean(workspace);
    workspaceShell.hidden = !workspace;
    search.value = "";
    typeFilter.value = "";
    announce("");
    updateStatus();

    if (!keepRoute && location.hash) history.replaceState(null, "", "#");
    activeHash = location.hash;
    if (workspace) {
      renderDirectory();
      renderView(!keepRoute);
    } else {
      workspaceForm.elements.title.focus();
    }
  }

  function renderDirectory() {
    const typeId = typeFilter.value;
    typeFilter.innerHTML = option("", "All types", typeId)
      + workspace.types.map((type) => option(type.id, type.name, typeId)).join("");
    const query = search.value.trim().toLocaleLowerCase();
    const results = workspace.articles.filter((article) => (
      (!typeId || article.typeId === typeId)
      && (!query || [article.title, article.summary, article.body, ...article.aliases]
        .some((value) => value.toLocaleLowerCase().includes(query)))
    ));
    const list = sortByTitle(results).map((article) => {
      const current = [articleHash(article.id), `#edit/${article.id}`].includes(activeHash);
      return `<li><a class="entry-link" href="${articleHash(article.id)}"${current ? ' aria-current="page"' : ""}>
        <span>${html(article.title)}</span><small>${html(workspaceType(article.typeId).name)}</small>
      </a></li>`;
    }).join("");
    articleList.innerHTML = list || `<li class="muted">${workspace.articles.length
      ? "No matching articles." : "No articles yet."}</li>`;
  }

  function renderView(focus) {
    setEditorChanged(false);
    const [route, id] = activeHash.slice(1).split("/");
    const article = workspace.articles.find((entry) => entry.id === id);
    const type = workspaceType(id);

    if (route === "article" && article) renderArticle(article);
    else if (route === "edit" && article) renderArticleEditor(article);
    else if (route === "new") renderArticleEditor(null);
    else if (route === "types") renderTypes();
    else if (route === "type" && (type || !id)) renderTypeEditor(type || null);
    else if (route) renderMissing();
    else renderOverview();

    renderDirectory();
    if (focus) view.focus();
  }

  function renderOverview() {
    view.innerHTML = `<section class="panel empty" aria-labelledby="overview-title">
      <p class="eyebrow">Workspace</p>
      <h1 id="overview-title">${html(workspace.title)}</h1>
      <p>${workspace.articles.length
        ? "Browse the directory or search for an article."
        : "Create your first article or set up an article type with fields of your own."}</p>
      <div class="actions">
        <button type="button" data-action="new-article">New article</button>
        <button type="button" class="secondary" data-action="manage-types">Article types</button>
      </div>
    </section>`;
  }

  function renderMissing() {
    view.innerHTML = `<section class="panel empty"><h1>Page unavailable</h1>
      <p>The requested page isn’t in this workspace.</p>
      <button type="button" class="secondary" data-action="overview">Workspace overview</button></section>`;
  }

  function relatedLink(article) {
    return `<a href="${articleHash(article.id)}">${html(article.title)}</a>
      <span class="muted"> · ${html(workspaceType(article.typeId).name)}</span>`;
  }

  function renderLinks(title, articles, id) {
    return `<section aria-labelledby="${id}">
      <h2 id="${id}">${title}</h2>
      ${articles.length ? `<ul class="link-list">${sortByTitle(articles).map(
        (article) => `<li>${relatedLink(article)}</li>`,
      ).join("")}</ul>` : '<p class="muted">None yet</p>'}
    </section>`;
  }

  function renderArticle(article) {
    const type = workspaceType(article.typeId);
    const outgoing = articlesById(WikiModel.getOutgoing(workspace, article));
    const backlinks = WikiModel.getBacklinks(workspace, article.id);
    const facts = type.fields.filter((field) => article.values[field.id]).map((field) => {
      const value = article.values[field.id];
      const target = field.kind === "reference" ? workspace.articles.find((entry) => entry.id === value) : null;
      return `<dt>${html(field.name)}</dt><dd>${target ? relatedLink(target) : html(value)}</dd>`;
    }).join("");
    view.innerHTML = `<article class="panel">
      <p class="eyebrow">${html(type.name)}</p>
      <h1>${html(article.title)}</h1>
      ${article.summary ? `<p class="article-summary">${html(article.summary)}</p>` : ""}
      ${article.aliases.length ? `<p class="muted">Also known as ${article.aliases.map(html).join(", ")}</p>` : ""}
      <div class="actions"><button type="button" class="secondary" data-action="edit-article" data-id="${article.id}">Edit article</button></div>
      ${facts ? `<dl class="article-facts">${facts}</dl>` : ""}
      ${article.body ? `<div class="article-body">${html(article.body)}</div>` : '<p class="muted">This article has no body text yet.</p>'}
      <div class="article-relations">
        ${renderLinks("Links from this article", outgoing, "outgoing-links")}
        ${renderLinks("Referenced by", backlinks, "incoming-links")}
      </div>
    </article>`;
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

  function editLinkRow(article) {
    return `<li data-target="${article.id}">
      <span>${html(article.title)} <small class="muted">${html(workspaceType(article.typeId).name)}</small></span>
      <button type="button" class="secondary" data-action="remove-link" aria-label="Remove link to ${html(article.title)}">Remove</button>
    </li>`;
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
          <textarea id="article-body" name="body" rows="9">\n${html(article?.body ?? "")}</textarea></div>
        <div id="article-fields"></div>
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
    const drafts = new Map([[typeId, article?.values ?? {}]]);
    let currentTypeId = typeId;
    updateArticleFields(form, typeId, drafts.get(typeId));
    form.elements.typeId.addEventListener("change", () => {
      drafts.set(currentTypeId, readFields(form));
      currentTypeId = form.elements.typeId.value;
      updateArticleFields(form, currentTypeId, drafts.get(currentTypeId) ?? {});
    });
  }

  function renderTypes() {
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
    };
    const articles = form.dataset.id ? workspace.articles.map((item) => item.id === id ? article : item)
      : [...workspace.articles, article];
    commitChange({ ...workspace, articles }, articleHash(id), "Article applied. Use Download wiki to save a file copy.");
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
    commitChange({ ...workspace, articles, types }, "#types", "Article type applied. Use Download wiki to save a file copy.");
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

  function downloadWorkspace(asHtml) {
    if (hasEditorChanges) {
      announce("Apply or cancel the open edit before downloading the workspace.");
      return;
    }
    try {
      const name = asHtml ? WikiOffline.downloadWorkspace(workspace) : WikiOffline.downloadJson(workspace);
      hasUndownloadedChanges = false;
      updateUnloadListener();
      updateStatus();
      announce(`Download requested for ${name}. Check your browser’s downloads for the saved copy.`);
    } catch (error) {
      announce(error.message);
    }
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === "open-import") {
      importFile.click();
      return;
    }
    if (!workspace) return;

    switch (action) {
      case "go-home":
        if (canLeaveWorkspace()) showWorkspace(null, false);
        break;
      case "overview": navigate(""); break;
      case "new-article": navigate("#new"); break;
      case "edit-article": navigate(`#edit/${id}`); break;
      case "cancel-article": navigate(id ? articleHash(id) : "", true); break;
      case "manage-types": navigate("#types"); break;
      case "new-type": navigate("#type"); break;
      case "edit-type": navigate(`#type/${id}`); break;
      case "save-html": downloadWorkspace(true); break;
      case "export-json": downloadWorkspace(false); break;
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
  });

  workspaceForm.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const next = WikiModel.createWorkspace(workspaceForm.elements.title.value.trim());
      showWorkspace(WikiModel.validateWorkspace(next), true);
      workspaceForm.reset();
    } catch (error) {
      announce(error.message);
    }
  });

  view.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    try {
      if (form.id === "article-editor") saveArticle(form);
      if (form.id === "type-editor") saveType(form);
    } catch (error) {
      renderFormError(form, error.message);
    }
  });

  view.addEventListener("input", (event) => {
    if (event.target.form?.classList.contains("editor-form") && !event.target.hasAttribute("data-link-picker")) {
      setEditorChanged(true);
    }
  });

  importFile.addEventListener("change", async () => {
    const file = importFile.files[0];
    importFile.value = "";
    if (!file || importing) return;
    importing = true;
    try {
      const next = WikiModel.validateWorkspace(await WikiOffline.readJson(file));
      if (canLeaveWorkspace()) {
        showWorkspace(next, false);
        announce(`Imported ${next.title}.`);
      }
    } catch (error) {
      announce(error.message);
    } finally {
      importing = false;
    }
  });

  search.addEventListener("input", renderDirectory);
  typeFilter.addEventListener("change", renderDirectory);
  window.addEventListener("hashchange", handleHistoryChange);
  window.addEventListener("popstate", handleHistoryChange);

  try {
    const embedded = WikiOffline.readEmbedded();
    if (embedded !== null) showWorkspace(WikiModel.validateWorkspace(embedded), false, true);
  } catch (error) {
    announce(error.message);
  }
})();

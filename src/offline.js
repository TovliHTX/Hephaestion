const WikiOffline = (() => {
  const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
  const DATA_SELECTOR = "#wiki-data";

  // Capture the static page before the controller renders an open workspace.
  const template = document.documentElement.cloneNode(true);
  const templateData = template.querySelector(DATA_SELECTOR);
  if (templateData) templateData.textContent = "null";

  function readEmbedded() {
    const data = document.querySelector(DATA_SELECTOR);
    if (!data) throw new Error("This wiki file is missing its workspace data.");
    try {
      return JSON.parse(data.textContent);
    } catch {
      throw new Error("This wiki file contains unreadable workspace data.");
    }
  }

  function fileStem(title) {
    const slug = title
      .normalize("NFKD")
      .toLowerCase()
      .replace(/\p{M}/gu, "")
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 64)
      .replace(/^-+|-+$/g, "");
    return slug ? "hephastion-" + slug : "hephastion-workspace";
  }

  function download(contents, mimeType, filename) {
    const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.hidden = true;
    try {
      document.body.append(link);
      link.click();
    } finally {
      link.remove();
      // Give the browser time to open the object URL before releasing it.
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    }
    return filename;
  }

  function downloadWorkspace(workspace, edition) {
    const page = template.cloneNode(true);
    page.dataset.edition = edition;
    if (edition === "reader") {
      for (const control of page.querySelectorAll("[data-author-only]")) control.remove();
    }
    const data = page.querySelector(DATA_SELECTOR);
    if (!data) throw new Error("This wiki file is missing its workspace data.");
    const snapshot = edition === "reader" ? WikiModel.forReader(workspace) : workspace;
    data.textContent = JSON.stringify(snapshot)
      .replace(/</g, "\\u003c")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    return download(
      "<!doctype html>\n" + page.outerHTML,
      "text/html;charset=utf-8",
      fileStem(workspace.title) + (edition === "author" ? "-author.html" : ".html"),
    );
  }

  function downloadJson(workspace) {
    return download(
      JSON.stringify(workspace, null, 2) + "\n",
      "application/json;charset=utf-8",
      fileStem(workspace.title) + ".json",
    );
  }

  async function readJson(file) {
    if (!file || typeof file.text !== "function") {
      throw new Error("Choose a JSON backup to import.");
    }
    if (file.size > MAX_IMPORT_BYTES) {
      throw new Error("The JSON backup exceeds the 20 MB import limit.");
    }
    let contents;
    try {
      contents = await file.text();
    } catch {
      throw new Error("The JSON backup could not be read.");
    }
    try {
      return JSON.parse(contents);
    } catch {
      throw new Error("The selected file is not valid JSON.");
    }
  }

  return { readEmbedded, downloadWorkspace, downloadJson, readJson };
})();

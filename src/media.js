const WikiMedia = (() => {
  const FORMAT_BY_EXTENSION = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
  };
  const formats = new Set(Object.values(FORMAT_BY_EXTENSION));
  const editorStates = new WeakMap();
  const GIF_PREFIX = "data:image/gif;base64,";
  const INFINITE_LOOP = "\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00";

  function colorTableLength(flags) {
    return flags & 0x80 ? 3 * (2 << (flags & 0x07)) : 0;
  }

  function skipSubBlocks(bytes, offset, visit) {
    while (offset < bytes.length) {
      const size = bytes.charCodeAt(offset++);
      if (!size) return offset;
      if (offset + size > bytes.length) return -1;
      visit?.(offset, size);
      offset += size;
    }
    return -1;
  }

  function gifSources(image, includeStill = false) {
    if (!image.startsWith(GIF_PREFIX)) return { playback: image };
    let bytes;
    try {
      bytes = atob(image.slice(GIF_PREFIX.length));
    } catch {
      return { playback: image };
    }
    if (bytes.length < 13 || !/^GIF8[79]a/.test(bytes)) return { playback: image };

    // Walk block boundaries rather than looking for an extension inside pixel data.
    // Make a playback copy so JSON and downloaded workspaces keep the original file.
    const blocksStart = 13 + colorTableLength(bytes.charCodeAt(10));
    const countsToClear = [];
    let offset = blocksStart;
    let frameCount = 0;
    let firstFrameEnd;
    let sawEarlyNetscapeLoop = false;
    while (offset >= 0 && offset < bytes.length) {
      const marker = bytes.charCodeAt(offset);
      if (marker === 0x3b) break;
      if (marker === 0x2c) {
        if (offset + 10 > bytes.length) return { playback: image };
        const imageData = offset + 10 + colorTableLength(bytes.charCodeAt(offset + 9));
        offset = skipSubBlocks(bytes, imageData + 1); // Skip the LZW minimum code size.
        frameCount++;
        if (frameCount === 1) firstFrameEnd = offset;
      } else if (marker === 0x21) {
        const application = bytes.charCodeAt(offset + 1) === 0xff && bytes.charCodeAt(offset + 2) === 11
          ? bytes.slice(offset + 3, offset + 14) : "";
        if (application === "NETSCAPE2.0" || application === "ANIMEXTS1.0") {
          offset = skipSubBlocks(bytes, offset + 14, (start, size) => {
            if (size < 3 || (bytes.charCodeAt(start) & 7) !== 1) return;
            if (!frameCount && application === "NETSCAPE2.0") sawEarlyNetscapeLoop = true;
            if (bytes.charCodeAt(start + 1) || bytes.charCodeAt(start + 2)) countsToClear.push(start + 1);
          });
        } else {
          offset = skipSubBlocks(bytes, offset + 2);
        }
      } else {
        return { playback: image };
      }
    }

    if (!frameCount || bytes.charCodeAt(offset) !== 0x3b) return { playback: image };
    // Keep the first frame's palette and transparency, then end the GIF before the next frame.
    const still = includeStill && frameCount > 1
      ? GIF_PREFIX + btoa(bytes.slice(0, firstFrameEnd) + "\x3b") : null;
    if (sawEarlyNetscapeLoop && !countsToClear.length) return { playback: image, still };
    const parts = ["GIF89a", bytes.slice(6, blocksStart)];
    if (!sawEarlyNetscapeLoop) parts.push(INFINITE_LOOP);
    let start = blocksStart;
    for (const count of countsToClear) {
      parts.push(bytes.slice(start, count), "\x00\x00");
      start = count + 2;
    }
    parts.push(bytes.slice(start));
    return { playback: GIF_PREFIX + btoa(parts.join("")), still };
  }

  function renderFigure(asset, { html, compact = false, reader = false }) {
    const caption = asset.caption ? `<figcaption>${html(asset.caption)}</figcaption>` : "";
    const { playback, still } = gifSources(asset.image, reader);
    const image = `<img class="media-image" src="${html(playback)}" alt="${html(asset.alt)}" decoding="async">`;
    const display = still ? `<picture data-gif-picture>
      <source srcset="${html(still)}" media="(prefers-reduced-motion: reduce)">
      ${image}
    </picture>
    <button class="secondary media-gif-toggle" type="button" data-gif-toggle hidden>
      <span data-gif-play>Play GIF</span><span data-gif-stop>Stop GIF</span>
    </button>` : image;
    return `<figure class="media-figure${compact ? " media-figure--compact" : ""}">${display}${caption}</figure>`;
  }

  function renderThumbnail(asset, { html }) {
    if (!asset) return "";
    return `<img class="media-thumbnail" src="${html(imageSource(asset))}" alt="${html(asset.alt)}" decoding="async">`;
  }

  function imageSource(asset) {
    return gifSources(asset.image).playback;
  }

  function mountReader(view) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    for (const button of view.querySelectorAll("[data-gif-toggle]")) {
      const figure = button.closest("figure");
      const image = figure.querySelector("img");
      const source = figure.querySelector("source");
      const hideControl = () => { button.hidden = true; };
      image.addEventListener("error", hideControl);
      if (image.complete && image.naturalWidth === 0) continue;
      button.hidden = false;
      button.addEventListener("click", () => {
        const current = button.dataset.gifMotion;
        const playing = current ? current === "playing" : !reducedMotion.matches;
        button.dataset.gifMotion = playing ? "stopped" : "playing";
        source.media = playing ? "all" : "not all";
      });
    }
  }

  function readMedia(file) {
    const extension = file.name.split(".").at(-1).toLowerCase();
    const type = file.type || (Object.hasOwn(FORMAT_BY_EXTENSION, extension) ? FORMAT_BY_EXTENSION[extension] : "");
    if (!formats.has(type)) throw new Error("Choose a PNG, JPEG, WebP, or GIF image.");
    if (!file.size || file.size > WikiModel.MAX_MEDIA_BYTES) {
      throw new Error("Choose an image no larger than 2 MB.");
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", async () => {
        const image = new Image();
        image.src = reader.result;
        try {
          await image.decode();
          resolve({ image: reader.result, alt: "", caption: "" });
        } catch {
          reject(new Error("The selected image could not be opened."));
        }
      });
      reader.addEventListener("error", () => reject(new Error("The image file could not be read.")));
      reader.readAsDataURL(file.slice(0, file.size, type));
    });
  }

  function mountEditor(host, initial, { onChange }) {
    const limit = WikiModel.MAX_ARTICLE_MEDIA;
    const state = { assets: (initial ?? []).map((asset) => ({ ...asset })), pending: false };
    editorStates.set(host, state);
    host.innerHTML = `<fieldset class="media-editor">
      <legend>Article images</legend>
      <div class="media-editor-list" data-media-editor-list></div>
      <div class="form-row">
        <label for="article-media-upload">Add image</label>
        <input id="article-media-upload" type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif"
          aria-describedby="article-media-hint">
        <p class="muted" id="article-media-hint">PNG, JPEG, WebP, or GIF. Up to ${limit} images, 2 MB each.</p>
      </div>
      <p class="error" role="alert" data-media-error hidden></p>
      <p class="muted" role="status" data-media-status hidden></p>
    </fieldset>`;
    const editor = host.querySelector(".media-editor");
    const list = editor.querySelector("[data-media-editor-list]");
    const upload = editor.querySelector("#article-media-upload");
    const status = editor.querySelector("[data-media-status]");
    const error = editor.querySelector("[data-media-error]");

    function message(node, value = "") {
      node.textContent = value;
      node.hidden = !value;
    }

    function renderList() {
      list.innerHTML = state.assets.map((_, index) => `<div class="media-editor-item" data-media-index="${index}">
        <div class="media-editor-thumb" data-media-editor-thumb></div>
        <div class="media-editor-fields">
          <div class="form-row">
            <label for="article-media-alt-${index}">Image ${index + 1} description</label>
            <input id="article-media-alt-${index}" type="text" maxlength="500" data-media-field="alt">
          </div>
          <div class="form-row">
            <label for="article-media-caption-${index}">Image ${index + 1} caption</label>
            <input id="article-media-caption-${index}" type="text" maxlength="500" data-media-field="caption">
          </div>
          <button type="button" class="secondary" data-media-remove aria-label="Remove image ${index + 1}">Remove</button>
        </div>
      </div>`).join("");
      for (const [index, asset] of state.assets.entries()) {
        const row = list.children[index];
        row.querySelector('[data-media-field="alt"]').value = asset.alt;
        row.querySelector('[data-media-field="caption"]').value = asset.caption;
        const preview = row.querySelector("[data-media-editor-thumb]");
        const image = document.createElement("img");
        image.className = "media-thumbnail";
        image.src = imageSource(asset);
        image.alt = "";
        preview.append(image);
      }
      upload.disabled = state.pending || state.assets.length >= limit;
    }

    upload.addEventListener("change", async () => {
      const file = upload.files[0];
      upload.value = "";
      if (!file || state.pending || state.assets.length >= limit) return;
      state.pending = true;
      upload.disabled = true;
      message(error);
      message(status, "Reading image…");
      try {
        const asset = await readMedia(file);
        if (!host.isConnected || editorStates.get(host) !== state) return;
        state.assets.push(asset);
        onChange();
        state.pending = false;
        renderList();
        message(status, `Image added. ${state.assets.length} of ${limit} image slots used.`);
        list.lastElementChild.querySelector('[data-media-field="alt"]').focus();
      } catch (failure) {
        message(error, failure.message);
        message(status);
      } finally {
        state.pending = false;
        upload.disabled = state.assets.length >= limit;
      }
    });

    list.addEventListener("input", (event) => {
      const field = event.target.dataset.mediaField;
      if (!field) return;
      const index = Number(event.target.closest("[data-media-index]").dataset.mediaIndex);
      state.assets[index][field] = event.target.value;
      onChange();
    });

    list.addEventListener("click", (event) => {
      const button = event.target.closest("[data-media-remove]");
      if (!button) return;
      const index = Number(button.closest("[data-media-index]").dataset.mediaIndex);
      state.assets.splice(index, 1);
      onChange();
      renderList();
      message(error);
      message(status, "Image removed from the draft.");
      const next = list.children[index]?.querySelector("[data-media-remove]") ?? upload;
      next.focus();
    });

    renderList();
  }

  function getEditorMedia(host) {
    const state = editorStates.get(host);
    if (!state) return [];
    if (state.pending) throw new Error("Wait for the image to finish loading before applying changes.");
    return state.assets.map((asset) => ({ ...asset, alt: asset.alt.trim(), caption: asset.caption.trim() }));
  }

  return { renderFigure, renderThumbnail, mountReader, mountEditor, getEditorMedia };
})();

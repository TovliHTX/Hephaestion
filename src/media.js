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
  const playbackViews = new WeakSet();

  function isAnimated(asset) {
    return asset.image.startsWith("data:image/gif;");
  }

  function renderFigure(asset, { html, compact = false }) {
    const caption = asset.caption ? `<figcaption>${html(asset.caption)}</figcaption>` : "";
    const image = isAnimated(asset)
      ? `<div class="media-animated" data-media-animated data-media-source="${html(asset.image)}" data-media-alt="${html(asset.alt)}">
        <div class="media-animation-idle" data-media-idle>
          <p>${html(asset.alt || "Animated image")}</p>
          <button type="button" class="secondary" data-media-play>Play GIF</button>
        </div>
        <div class="media-animation-live" data-media-live hidden>
          <div data-media-frame></div>
          <button type="button" class="secondary" data-media-stop>Stop GIF</button>
        </div>
      </div>`
      : `<img class="media-image" src="${html(asset.image)}" alt="${html(asset.alt)}" decoding="async">`;
    return `<figure class="media-figure${compact ? " media-figure--compact" : ""}">${image}${caption}</figure>`;
  }

  function renderThumbnail(asset, { html }) {
    if (!asset) return "";
    if (isAnimated(asset)) {
      return '<p class="media-thumbnail media-thumbnail--animated">GIF · Playback in article</p>';
    }
    return `<img class="media-thumbnail" src="${html(asset.image)}" alt="${html(asset.alt)}" decoding="async">`;
  }

  function bindPlayback(view) {
    if (playbackViews.has(view)) return;
    playbackViews.add(view);

    view.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-media-play], button[data-media-stop]");
      const animation = button?.closest("[data-media-animated]");
      if (!animation) return;
      const idle = animation.querySelector("[data-media-idle]");
      const live = animation.querySelector("[data-media-live]");
      const frame = animation.querySelector("[data-media-frame]");
      const playing = button.hasAttribute("data-media-play");
      if (playing) {
        const image = document.createElement("img");
        image.className = "media-image";
        image.alt = animation.dataset.mediaAlt;
        image.src = animation.dataset.mediaSource;
        frame.replaceChildren(image);
      } else {
        frame.replaceChildren();
      }
      idle.hidden = playing;
      live.hidden = !playing;
      animation.querySelector(playing ? "[data-media-stop]" : "[data-media-play]").focus();
    });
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
        if (isAnimated(asset)) {
          preview.textContent = "GIF";
        } else {
          const image = document.createElement("img");
          image.className = "media-thumbnail";
          image.src = asset.image;
          image.alt = "";
          preview.append(image);
        }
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

  return { renderFigure, renderThumbnail, bindPlayback, mountEditor, getEditorMedia };
})();

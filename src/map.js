const WikiMap = (() => {
  const IMAGE_TYPES = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };
  const ZOOM_LEVELS = [1, 1.5, 2, 3, 4];
  const LAYER_LABELS = new Map([
    ["character", "People"], ["location", "Locations"], ["event", "Events"],
    ["faction", "Factions"], ["geography", "Regions"], ["", "Other pins"],
  ]);

  function locatedPins(map, articles) {
    const byId = new Map(articles.map((article) => [article.id, article]));
    return map.pins.map((pin, index) => ({ ...pin, index, article: byId.get(pin.articleId) }))
      .filter((pin) => pin.article);
  }

  function markerStyle(x, y) {
    return `--map-x:${x * 100}%;--map-y:${y * 100}%`;
  }

  function mapHref(articleId, index) {
    if (!articleId) return "#map";
    const params = new URLSearchParams({ location: articleId });
    if (index !== undefined) params.set("pin", index);
    return `#map?${params}`;
  }

  function renderImage(map, workspace, html, mode, onlyPinIndex) {
    const pins = locatedPins(map, workspace.articles)
      .filter(({ index }) => onlyPinIndex === undefined || index === onlyPinIndex)
      .map(({ article, index, x, y }) => {
      const number = `<span class="map-pin-number" aria-hidden="true">${index + 1}</span>`;
      const style = markerStyle(x, y);
      return mode === "reader"
        ? `<a class="map-pin" style="${style}" data-map-pin="${html(article.id)}"
            data-map-pin-index="${index}" href="${html(mapHref(article.id, index))}"
            aria-label="Show ${html(article.title)} on the map">${number}</a>`
        : `<span class="map-pin map-draft-pin" style="${style}" aria-hidden="true">${number}</span>`;
    }).join("");

    const stage = `<div class="map-stage">
      <img class="map-image" src="${html(map.image)}" alt="${html(map.alt || `Map of ${workspace.title}`)}"
        ${mode === "reader" ? 'draggable="false"' : ""}>
      ${pins}
      ${mode === "editor" ? '<span class="map-placement" data-map-placement aria-hidden="true" hidden></span>' : ""}
    </div>`;
    return `<div class="map-frame">${mode === "reader"
      ? `<div class="map-viewport" role="region" aria-label="Map viewport" tabindex="0">${stage}</div>`
      : stage}</div>`;
  }

  function renderWidget(workspace, { html }) {
    const map = workspace.map;
    return `<a class="panel home-widget map-widget-link" href="#map" aria-labelledby="widget-map">
      <h2 id="widget-map">Map</h2>
      ${map
        ? renderImage(map, workspace, html, "preview")
        : '<div class="map-placeholder" aria-hidden="true"></div><p class="muted">Space for a future setting map.</p>'}
    </a>`;
  }

  function renderMiniature(workspace, article, { html, type, pinIndex }) {
    const map = workspace.map;
    const requested = /^\d+$/.test(pinIndex ?? "") ? Number(pinIndex) : -1;
    const index = map?.pins[requested]?.articleId === article.id ? requested
      : map?.pins.findIndex(({ articleId }) => articleId === article.id) ?? -1;
    const isLocation = /\b(places?|locations?|settlements?|regions?|landmarks?|cit(?:y|ies)|towns?|villages?|countries|country|continents?|geography)\b/i.test(type);
    if (index < 0 && !isLocation) return "";

    return `<a class="article-mini-map" href="${html(index < 0 ? "#map" : mapHref(article.id, index))}"
      aria-label="${index < 0 ? "View map" : `View ${html(article.title)} on the map`}">
      <span>Location map</span>
      ${index >= 0
        ? renderImage(map, workspace, html, "preview", index)
        : '<div class="map-placeholder" aria-hidden="true"></div>'}
    </a>`;
  }

  function pinCategories(workspace, located) {
    const types = new Map(workspace.types.map((type) => [type.id, type]));
    return new Map(located.map(({ article, index }) => [
      index, WikiCodex.categoryFor(types.get(article.typeId), article),
    ]));
  }

  function renderBrowser(workspace, html) {
    const pins = locatedPins(workspace.map, workspace.articles);
    if (!pins.length) return '<p class="muted">This map has no pins yet.</p>';
    const categories = new Set(pinCategories(workspace, pins).values());
    const choices = [...WikiCodex.categories, { id: "", label: "Other" }].filter(({ id }) => categories.has(id));
    return `<div class="map-browser">
      <div class="map-filter-fields">
        <label>Search map pins<input type="search" data-map-search></label>
        <label>Pin category<select data-map-category>
          <option value="all">All categories</option>
          ${choices.map(({ id, label }) => `<option value="${html(id)}">${html(label)}</option>`).join("")}
        </select></label>
      </div>
      <fieldset class="map-layers">
        <legend>Map layers</legend>
        ${choices.map(({ id, label }) => `<label><input type="checkbox" value="${html(id)}" data-map-layer checked>
          ${html(LAYER_LABELS.get(id) ?? label)}</label>`).join("")}
      </fieldset>
      <p class="muted" role="status" data-map-results-status></p>
      <ul class="link-list map-pin-results" aria-label="Matching pins" data-map-results hidden></ul>
    </div>`;
  }

  function renderCamera() {
    return `<div class="map-camera" role="group" aria-label="Map view">
      <button type="button" class="secondary" aria-label="Zoom in" data-map-zoom-in>+</button>
      <button type="button" class="secondary" aria-label="Zoom out" data-map-zoom-out>−</button>
      <span data-map-zoom-status role="status" aria-label="Map zoom level">100%</span>
      <button type="button" class="secondary" data-map-reset>Reset map</button>
      <span class="map-pan-buttons" role="group" aria-label="Pan map">
        <button type="button" class="secondary" aria-label="Pan left" data-map-pan="left">←</button>
        <button type="button" class="secondary" aria-label="Pan up" data-map-pan="up">↑</button>
        <button type="button" class="secondary" aria-label="Pan down" data-map-pan="down">↓</button>
        <button type="button" class="secondary" aria-label="Pan right" data-map-pan="right">→</button>
      </span>
    </div>`;
  }

  function renderPage(workspace, { html }) {
    const map = workspace.map;
    return `<section class="panel map-panel" aria-labelledby="map-page-title">
      <h1 id="map-page-title">Map</h1>
      ${map
        ? `${renderBrowser(workspace, html)}
        ${renderCamera()}
        <div class="map-reader">
          <aside class="map-detail-pane" data-map-pane aria-label="Location details" hidden></aside>
          ${renderImage(map, workspace, html, "reader")}
        </div>`
        : '<div class="map-placeholder" aria-hidden="true"></div><p class="muted">This workspace does not have a map yet.</p>'}
    </section>`;
  }

  function mountCamera(view, stage, queuePosition) {
    const viewport = stage.parentElement;
    const image = stage.querySelector("img");
    const controls = view.querySelector(".map-camera");
    const zoomIn = controls.querySelector("[data-map-zoom-in]");
    const zoomOut = controls.querySelector("[data-map-zoom-out]");
    const reset = controls.querySelector("[data-map-reset]");
    const level = controls.querySelector("[data-map-zoom-status]");
    const panButtons = [...controls.querySelectorAll("[data-map-pan]")];
    let zoomIndex = 0;
    let drag = null;
    let ignoreClick = false;

    function setImageRatio() {
      if (image.naturalWidth && image.naturalHeight) {
        viewport.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`;
      }
    }

    function updateControls() {
      zoomIn.setAttribute("aria-disabled", String(zoomIndex === ZOOM_LEVELS.length - 1));
      zoomOut.setAttribute("aria-disabled", String(zoomIndex === 0));
      reset.setAttribute("aria-disabled", String(zoomIndex === 0));
      for (const button of panButtons) button.disabled = zoomIndex === 0;
      const text = `${ZOOM_LEVELS[zoomIndex] * 100}%`;
      if (level.textContent !== text) level.textContent = text;
    }

    function setZoom(index) {
      if (index < 0 || index >= ZOOM_LEVELS.length || index === zoomIndex) return;
      const centerX = stage.offsetWidth ? (viewport.scrollLeft + viewport.clientWidth / 2) / stage.offsetWidth : .5;
      const centerY = stage.offsetHeight ? (viewport.scrollTop + viewport.clientHeight / 2) / stage.offsetHeight : .5;
      zoomIndex = index;
      viewport.toggleAttribute("data-map-zoomed", index !== 0);
      stage.style.inlineSize = index ? `${ZOOM_LEVELS[index] * 100}%` : "";
      viewport.scrollLeft = index ? centerX * stage.offsetWidth - viewport.clientWidth / 2 : 0;
      viewport.scrollTop = index ? centerY * stage.offsetHeight - viewport.clientHeight / 2 : 0;
      updateControls();
      queuePosition();
    }

    function pan(direction) {
      if (!zoomIndex) return;
      const horizontal = viewport.clientWidth * .35;
      const vertical = viewport.clientHeight * .35;
      if (direction === "left") viewport.scrollLeft -= horizontal;
      if (direction === "right") viewport.scrollLeft += horizontal;
      if (direction === "up") viewport.scrollTop -= vertical;
      if (direction === "down") viewport.scrollTop += vertical;
    }

    function useControl(event) {
      if (event.target.getAttribute("aria-disabled") === "true") return;
      if (event.target === zoomIn) setZoom(zoomIndex + 1);
      if (event.target === zoomOut) setZoom(zoomIndex - 1);
      if (event.target === reset) setZoom(0);
      if (event.target.dataset.mapPan) pan(event.target.dataset.mapPan);
    }

    function useKeyboard(event) {
      if (event.target !== viewport || event.ctrlKey || event.metaKey || event.altKey) return;
      const commands = {
        "+": () => setZoom(zoomIndex + 1), "=": () => setZoom(zoomIndex + 1),
        "-": () => setZoom(zoomIndex - 1), "0": () => setZoom(0),
        ArrowLeft: () => pan("left"), ArrowRight: () => pan("right"),
        ArrowUp: () => pan("up"), ArrowDown: () => pan("down"),
      };
      if (!Object.hasOwn(commands, event.key) || (!zoomIndex && event.key.startsWith("Arrow"))) return;
      event.preventDefault();
      commands[event.key]();
    }

    function startDrag(event) {
      ignoreClick = false;
      if (!zoomIndex || event.button !== 0 || event.pointerType !== "mouse" || event.target !== image) return;
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        left: viewport.scrollLeft, top: viewport.scrollTop, moved: false,
      };
    }

    function moveDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) viewport.setPointerCapture(event.pointerId);
      drag.moved = true;
      viewport.toggleAttribute("data-map-dragging", true);
      viewport.scrollLeft = drag.left - dx;
      viewport.scrollTop = drag.top - dy;
    }

    function endDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      ignoreClick = drag.moved;
      drag = null;
      viewport.removeAttribute("data-map-dragging");
    }

    function cancelDragClick(event) {
      if (!ignoreClick) return;
      ignoreClick = false;
      event.stopPropagation();
    }

    function reveal(point) {
      if (!zoomIndex || !point) return;
      const x = point.x * stage.offsetWidth;
      const y = point.y * stage.offsetHeight;
      if (x < viewport.scrollLeft + 22 || x > viewport.scrollLeft + viewport.clientWidth - 22) {
        viewport.scrollLeft = x - viewport.clientWidth / 2;
      }
      if (y < viewport.scrollTop + 22 || y > viewport.scrollTop + viewport.clientHeight - 22) {
        viewport.scrollTop = y - viewport.clientHeight / 2;
      }
    }

    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    image.addEventListener("load", setImageRatio, options);
    controls.addEventListener("click", useControl, options);
    viewport.addEventListener("keydown", useKeyboard, options);
    viewport.addEventListener("pointerdown", startDrag, options);
    viewport.addEventListener("pointermove", moveDrag, options);
    viewport.addEventListener("pointerup", endDrag, options);
    viewport.addEventListener("pointercancel", endDrag, options);
    viewport.addEventListener("pointerleave", (event) => { if (!drag?.moved) endDrag(event); }, options);
    viewport.addEventListener("click", cancelDragClick, { ...options, capture: true });
    viewport.addEventListener("scroll", queuePosition, { ...options, passive: true });
    setImageRatio();
    updateControls();
    return { viewport, reveal, dispose: () => listeners.abort() };
  }

  function previewText(value, limit) {
    const text = String(value ?? "").trim().replace(/\s+/g, " ");
    const shortened = Array.from(text).slice(0, limit).join("");
    return shortened.length < text.length ? `${shortened.trimEnd()}…` : shortened;
  }

  function renderFacts(facts, html, compact) {
    const [nameLimit, valueLimit] = compact ? [36, 80] : [80, 200];
    return facts.length ? `<dl class="map-lore-facts">${facts.map(({ name, value }) =>
      `<dt>${html(previewText(name, nameLimit))}</dt>
       <dd>${html(previewText(value, valueLimit))}</dd>`,
    ).join("")}</dl>` : "";
  }

  function renderPreviewCard(summary, html) {
    return `<div class="map-lore-content">
      ${summary.type ? `<p class="eyebrow">${html(summary.type)}</p>` : ""}
      <h3 id="map-lore-title">${html(summary.title)}</h3>
      ${summary.text ? `<p class="map-lore-summary">${html(previewText(summary.text, 225))}</p>` : ""}
      ${renderFacts(summary.facts.slice(0, 3), html, true)}
    </div>
    <button class="map-lore-close secondary" type="button" data-map-lore-close
      aria-label="Close map preview">×</button>
    <div class="map-lore-progress" data-map-lore-progress aria-hidden="true"><span></span></div>`;
  }

  function renderDetailPane(summary, articleId, pinIndex, html) {
    return `<div class="map-detail-heading">
      <h2><a data-map-detail-title href="#article/${html(articleId)}?pin=${html(pinIndex)}">${html(summary.title)}</a></h2>
      <a class="map-detail-close" href="#map" aria-label="Close location details">×</a>
    </div>
    <p class="map-detail-filter-note muted" data-map-filter-note hidden>This location is hidden by the current map filters.</p>
    ${summary.text ? `<p class="map-detail-summary">${html(previewText(summary.text, 650))}</p>` : ""}
    ${renderFacts(summary.facts.slice(0, 8), html, false)}`;
  }

  function overlappingPins(pins, map, stage) {
    if (pins.length < 2) return [];
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return [];

    const pinSize = getComputedStyle(pins[0]);
    const hitWidth = parseFloat(pinSize.width) || 44;
    const hitHeight = parseFloat(pinSize.height) || 44;
    const points = pins.map((pin) => map.pins[Number(pin.dataset.mapPinIndex)]);
    const parents = pins.map((_, index) => index);

    function root(index) {
      while (parents[index] !== index) {
        parents[index] = parents[parents[index]];
        index = parents[index];
      }
      return index;
    }

    for (let left = 0; left < points.length; left += 1) {
      for (let right = left + 1; right < points.length; right += 1) {
        const x = Math.abs(points[left].x - points[right].x) * width;
        const y = Math.abs(points[left].y - points[right].y) * height;
        if (x < hitWidth && y < hitHeight) parents[root(right)] = root(left);
      }
    }

    const groups = new Map();
    pins.forEach((pin, index) => {
      const key = root(index);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(pin);
    });
    return [...groups.values()].filter((group) => group.length > 1);
  }

  function mountReader(view, workspace, { html }) {
    const pane = view.querySelector("[data-map-pane]");
    if (!pane) return null;
    const pins = [...view.querySelectorAll("[data-map-pin]")];
    const stage = view.querySelector(".map-stage");
    const frame = stage.closest(".map-frame");
    const dwell = 1500;
    const crossingGrace = 155;
    const articles = new Map(workspace.articles.map((article) => [article.id, article]));
    const categories = pinCategories(workspace, locatedPins(workspace.map, workspace.articles));
    const search = view.querySelector("[data-map-search]");
    const categoryFilter = view.querySelector("[data-map-category]");
    const layers = [...view.querySelectorAll("[data-map-layer]")];
    const results = view.querySelector("[data-map-results]");
    const resultStatus = view.querySelector("[data-map-results-status]");
    const availablePins = pins.map((pin) => {
      const article = articles.get(pin.dataset.mapPin);
      const category = categories.get(Number(pin.dataset.mapPinIndex));
      pin.dataset.mapLayer = category;
      return { pin, article, category, words: [article.title, ...article.aliases].join(" ").toLowerCase() };
    });
    let visiblePins = new Set(pins);
    let active = null;
    let selected = null;
    let chooser = null;
    let resizeFrame = 0;
    let restoringFocus = false;
    let clusterSignature = "";
    const clusterEntries = new Map();
    const clusterForPin = new Map();
    const camera = mountCamera(view, stage, queuePosition);

    function contains(state, target) {
      return target instanceof Node && (state.anchor.contains(target) || state.card.contains(target));
    }

    function preventFocusPreview(node) {
      restoringFocus = true;
      node.focus({ preventScroll: true });
      restoringFocus = false;
    }

    function dismiss(restoreFocus = false) {
      if (!active) return;
      const { pin, anchor, card, latchTimer, leaveTimer } = active;
      const shouldRestore = restoreFocus && card.contains(document.activeElement);
      active = null;
      clearTimeout(latchTimer);
      clearTimeout(leaveTimer);
      card.remove();
      pin.removeAttribute("aria-expanded");
      pin.removeAttribute("aria-controls");
      if (shouldRestore && anchor.isConnected) preventFocusPreview(anchor);
    }

    function positionPopover(card, anchor) {
      const viewport = document.documentElement;
      const sticky = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
      const zoomed = camera.viewport.hasAttribute("data-map-zoomed");
      const bounds = (zoomed ? camera.viewport : frame).getBoundingClientRect();
      const pinRect = anchor.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const gap = 6;
      const isChooser = card.hasAttribute("data-map-cluster-chooser");
      const keepPinClear = anchor.matches(":focus-visible") || card.contains(document.activeElement);
      const floatOutsideFrame = !zoomed && (isChooser || keepPinClear);
      const left = Math.max(bounds.left + gap, gap);
      const right = Math.min(bounds.right - gap, viewport.clientWidth - gap);
      const top = floatOutsideFrame ? sticky + gap : Math.max(bounds.top + gap, sticky + gap);
      const bottom = floatOutsideFrame ? viewport.clientHeight - gap
        : Math.min(bounds.bottom - gap, viewport.clientHeight - gap);
      card.hidden = right <= left || bottom <= top
        || bounds.bottom < sticky || bounds.top > viewport.clientHeight
        || (zoomed && (pinRect.right <= bounds.left || pinRect.left >= bounds.right ||
          pinRect.bottom <= bounds.top || pinRect.top >= bounds.bottom));
      if (card.hidden) return;

      card.style.maxWidth = `${right - left}px`;
      card.style.maxHeight = `${bottom - top}px`;
      const width = card.offsetWidth;
      const roomRight = right - pinRect.right - gap;
      const roomLeft = pinRect.left - left - gap;
      const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
      let x;
      let y;

      if (roomRight >= width || roomLeft >= width) {
        x = roomRight >= width ? pinRect.right + gap : pinRect.left - gap - width;
        y = clamp(pinRect.top, top, bottom - card.offsetHeight);
      } else {
        const above = pinRect.top - gap - top;
        const below = bottom - pinRect.bottom - gap;
        const placeBelow = below >= card.offsetHeight || below >= above;
        const room = placeBelow ? below : above;
        if (keepPinClear && room < 32) {
          card.hidden = true;
          return;
        }
        if (keepPinClear || room >= (isChooser ? 110 : 72)) card.style.maxHeight = `${room}px`;
        x = clamp(pinRect.left + (pinRect.width - width) / 2, left, right - width);
        const height = card.offsetHeight;
        y = clamp(placeBelow ? pinRect.bottom + gap : pinRect.top - gap - height, top, bottom - height);
      }

      card.style.left = `${x - stageRect.left}px`;
      card.style.top = `${y - stageRect.top}px`;
    }

    function queuePosition() {
      if ((!active && !chooser) || resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        if (active) positionPopover(active.card, active.anchor);
        if (chooser) positionPopover(chooser.panel, chooser.trigger);
      });
    }

    function closeChooser(restoreFocus = false) {
      if (!chooser) return;
      const { panel, trigger } = chooser;
      chooser = null;
      panel.remove();
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
      if (restoreFocus && trigger.isConnected) preventFocusPreview(trigger);
    }

    function showChooser(trigger) {
      if (chooser?.trigger === trigger) {
        closeChooser(true);
        return;
      }
      const group = clusterEntries.get(trigger);
      if (!group) return;
      closeChooser();
      dismiss();
      const panel = document.createElement("section");
      panel.id = "map-cluster-chooser";
      panel.className = "map-cluster-chooser";
      panel.dataset.mapClusterChooser = "";
      panel.setAttribute("aria-labelledby", "map-cluster-title");
      const entries = group.map((pin) => {
        const number = Number(pin.dataset.mapPinIndex) + 1;
        const title = articles.get(pin.dataset.mapPin).title;
        return `<li><a data-map-cluster-choice="${number - 1}" href="${html(pin.getAttribute("href"))}"
          ${pin === selected ? 'aria-current="location"' : ""}>
          <span class="map-cluster-choice-number">${number}</span><span>${html(title)}</span>
        </a></li>`;
      }).join("");
      panel.innerHTML = `<header><h3 id="map-cluster-title">Overlapping pins</h3>
        <button type="button" class="map-lore-close secondary" data-map-cluster-close
          aria-label="Close pin chooser">×</button></header>
        <ul>${entries}</ul>`;
      stage.append(panel);
      trigger.setAttribute("aria-expanded", "true");
      trigger.setAttribute("aria-controls", panel.id);
      chooser = { panel, trigger };
      positionPopover(panel, trigger);
      panel.querySelector("[data-map-cluster-choice]").focus({ preventScroll: true });
    }

    function markSelectedCluster() {
      for (const [trigger, group] of clusterEntries) {
        trigger.toggleAttribute("data-map-cluster-selected", group.includes(selected));
      }
    }

    function refreshClusters() {
      const groups = overlappingPins([...visiblePins], workspace.map, stage);
      const signature = groups.map((group) => group.map((pin) => pin.dataset.mapPinIndex).join("-")).join(",");
      if (signature === clusterSignature) {
        for (const pin of pins) pin.hidden = !visiblePins.has(pin) || clusterForPin.has(pin);
        return;
      }
      clusterSignature = signature;
      const focused = document.activeElement;
      const previousGroup = clusterEntries.get(focused)
        ?? (chooser?.panel.contains(focused) ? clusterEntries.get(chooser.trigger) : null);
      const focusedPin = previousGroup?.[0] ?? (pins.includes(focused) ? focused : null);
      closeChooser();
      for (const trigger of clusterEntries.keys()) trigger.remove();
      clusterEntries.clear();
      clusterForPin.clear();

      for (const group of groups) {
        const original = group[0];
        const point = workspace.map.pins[Number(original.dataset.mapPinIndex)];
        const trigger = document.createElement("button");
        trigger.type = "button";
        trigger.className = "map-pin map-cluster-trigger";
        trigger.dataset.mapCluster = "";
        trigger.style.cssText = markerStyle(point.x, point.y);
        const near = articles.get(original.dataset.mapPin).title;
        trigger.setAttribute("aria-label", `Choose among ${group.length} overlapping map pins near ${near}`);
        trigger.setAttribute("aria-expanded", "false");
        trigger.innerHTML = `<span class="map-pin-number" aria-hidden="true">+${group.length}</span>`;
        for (const pin of group) clusterForPin.set(pin, trigger);
        stage.append(trigger);
        clusterEntries.set(trigger, group);
      }
      for (const pin of pins) pin.hidden = !visiblePins.has(pin) || clusterForPin.has(pin);
      markSelectedCluster();

      if (active) {
        const { pin, card } = active;
        const anchor = clusterForPin.get(pin) ?? pin;
        if (anchor !== active.anchor) {
          active.anchor = anchor;
          anchor.insertAdjacentElement("afterend", card);
        }
        if (anchor === pin) {
          pin.setAttribute("aria-controls", card.id);
          pin.setAttribute("aria-expanded", "true");
        } else {
          pin.removeAttribute("aria-controls");
          pin.removeAttribute("aria-expanded");
        }
      }
      if (focusedPin && visiblePins.has(focusedPin)) {
        const nextFocus = clusterForPin.get(focusedPin) ?? focusedPin;
        if (nextFocus !== focused) preventFocusPreview(nextFocus);
      }
    }

    function geometryChanged() {
      refreshClusters();
      queuePosition();
    }

    function readFilters() {
      if (!search) return null;
      return {
        query: search.value,
        category: categoryFilter.value,
        layers: layers.filter((layer) => layer.checked).map((layer) => layer.value),
      };
    }

    function restoreFilters(filters) {
      if (!filters || !search) return;
      search.value = filters.query;
      categoryFilter.value = filters.category;
      for (const layer of layers) layer.checked = filters.layers.includes(layer.value);
      applyFilters();
    }

    function applyFilters() {
      const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const shownLayers = new Set(layers.filter((layer) => layer.checked).map((layer) => layer.value));
      const category = categoryFilter.value;
      const matches = availablePins.filter((entry) =>
        shownLayers.has(entry.category) && (category === "all" || category === entry.category) &&
        terms.every((term) => entry.words.includes(term)),
      );
      const selectedWasFiltered = selected && !visiblePins.has(selected);
      visiblePins = new Set(matches.map(({ pin }) => pin));
      if (active && !visiblePins.has(active.pin)) dismiss();

      const filtering = Boolean(terms.length || category !== "all" || shownLayers.size !== layers.length);
      results.hidden = !filtering || !matches.length;
      resultStatus.textContent = !filtering ? "" : matches.length
        ? `${matches.length} matching ${matches.length === 1 ? "pin" : "pins"}`
        : "No matching pins.";
      const countsByArticle = new Map();
      for (const { article } of matches) {
        countsByArticle.set(article.id, (countsByArticle.get(article.id) ?? 0) + 1);
      }
      results.innerHTML = results.hidden ? "" : matches
        .sort((a, b) => a.article.title.localeCompare(b.article.title))
        .map(({ article, pin }) => {
          const number = countsByArticle.get(article.id) > 1 ? ` (pin ${Number(pin.dataset.mapPinIndex) + 1})` : "";
          return `<li><a href="${html(pin.getAttribute("href"))}">${html(article.title)}${number}</a></li>`;
        })
        .join("");
      geometryChanged();
      if (selected) updateSelectedPreview(selectedWasFiltered && visiblePins.has(selected));
    }

    function latch(state) {
      clearTimeout(state.latchTimer);
      state.card.dataset.state = "latched";
      state.card.querySelector("[data-map-lore-progress]").hidden = true;
    }

    function show(pin, keepOpen = false) {
      if (active?.pin === pin) {
        if (keepOpen) latch(active);
        queuePosition();
        return;
      }
      const article = articles.get(pin.dataset.mapPin);
      if (!article) return;
      const anchor = clusterForPin.get(pin) ?? pin;
      dismiss();

      const card = document.createElement("section");
      card.id = "map-lore-preview";
      card.className = "map-lore-card";
      card.dataset.mapLoreCard = "";
      card.dataset.state = "pending";
      card.setAttribute("aria-labelledby", "map-lore-title");
      card.style.setProperty("--map-lore-dwell", `${dwell}ms`);
      card.innerHTML = renderPreviewCard(WikiArticle.summary(workspace, article), html);
      anchor.insertAdjacentElement("afterend", card);
      if (anchor === pin) {
        pin.setAttribute("aria-controls", card.id);
        pin.setAttribute("aria-expanded", "true");
      }

      const state = { pin, anchor, card, pointerInside: false, latchTimer: 0, leaveTimer: 0 };
      active = state;
      positionPopover(card, anchor);
      if (keepOpen) {
        latch(state);
        return;
      }
      state.latchTimer = setTimeout(() => {
        if (active !== state) return;
        if (!state.pointerInside && !contains(state, document.activeElement)) {
          dismiss();
          return;
        }
        latch(state);
      }, dwell);
    }

    function updateSelectedPreview(reopen) {
      const visible = visiblePins.has(selected);
      pane.querySelector("[data-map-filter-note]").hidden = visible;
      if (!reopen) return;
      if (visible) {
        camera.reveal(workspace.map.pins[Number(selected.dataset.mapPinIndex)]);
        show(selected, true);
      } else {
        dismiss();
      }
    }

    function select(location, index, focus = false) {
      closeChooser();
      const matching = pins.filter((pin) => pin.dataset.mapPin === location);
      const pin = matching.find((entry) => entry.dataset.mapPinIndex === String(index)) ?? matching[0];
      if (pin !== selected) {
        selected?.removeAttribute("aria-current");
        selected = pin;
        pane.hidden = !pin;
        if (pin) {
          pin.setAttribute("aria-current", "location");
          const article = articles.get(pin.dataset.mapPin);
          pane.innerHTML = renderDetailPane(
            WikiArticle.summary(workspace, article), article.id, pin.dataset.mapPinIndex, html,
          );
        } else {
          pane.replaceChildren();
        }
      }
      refreshClusters();
      markSelectedCluster();
      if (!pin) {
        dismiss();
        if (focus) view.focus({ preventScroll: true });
        return;
      }
      updateSelectedPreview(true);
      if (focus) {
        const title = pane.querySelector("[data-map-detail-title]");
        title.focus({ preventScroll: true });
        const rect = title.getBoundingClientRect();
        const header = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
        if (rect.top < header || rect.bottom > window.innerHeight) title.scrollIntoView({ block: "start" });
      }
    }

    function scheduleDismiss(state) {
      if (state.card.dataset.state === "latched" || state.leaveTimer) return;
      state.leaveTimer = setTimeout(() => {
        state.leaveTimer = 0;
        if (active === state && !state.pointerInside && !contains(state, document.activeElement)) dismiss();
      }, crossingGrace);
    }

    function enterPreview(state) {
      clearTimeout(state.leaveTimer);
      state.leaveTimer = 0;
    }

    function pointerOver(event) {
      if (event.pointerType === "touch") return;
      const pin = event.target.closest("[data-map-pin]");
      if (pin && !chooser) show(pin);
      if (!active || !contains(active, event.target)) return;
      active.pointerInside = true;
      enterPreview(active);
    }

    function pointerOut(event) {
      if (event.pointerType === "touch" || !active || !contains(active, event.target)
        || contains(active, event.relatedTarget)) return;
      active.pointerInside = false;
      scheduleDismiss(active);
    }

    function focusIn(event) {
      const pin = event.target.closest("[data-map-pin]");
      if (pin && !restoringFocus && !chooser) show(pin);
      if (active && contains(active, event.target)) enterPreview(active);
    }

    function focusOut(event) {
      if (active && contains(active, event.target) && !contains(active, event.relatedTarget)) {
        scheduleDismiss(active);
      }
    }

    function click(event) {
      const cluster = event.target.closest("[data-map-cluster]");
      if (cluster) {
        showChooser(cluster);
        return;
      }
      if (event.target.closest("[data-map-cluster-close]")) {
        closeChooser(true);
        return;
      }
      if (chooser && !chooser.panel.contains(event.target)) closeChooser();
      if (!active) return;
      if (event.target.closest("[data-map-lore-close]")) {
        dismiss(true);
      } else if (frame.contains(event.target) && !contains(active, event.target)) {
        dismiss();
      }
    }

    function keydown(event) {
      if (event.key !== "Escape") return;
      if (chooser) {
        if (chooser.panel.contains(event.target)) event.preventDefault();
        closeChooser(true);
        return;
      }
      if (!active) return;
      if (contains(active, event.target)) event.preventDefault();
      dismiss(true);
    }

    view.addEventListener("pointerover", pointerOver);
    view.addEventListener("pointerout", pointerOut);
    view.addEventListener("focusin", focusIn);
    view.addEventListener("focusout", focusOut);
    view.addEventListener("click", click);
    view.addEventListener("load", geometryChanged, true);
    search?.addEventListener("input", applyFilters);
    categoryFilter?.addEventListener("change", applyFilters);
    for (const layer of layers) layer.addEventListener("change", applyFilters);
    document.addEventListener("keydown", keydown);
    window.addEventListener("resize", geometryChanged);
    window.addEventListener("scroll", queuePosition, { passive: true });
    const geometry = new ResizeObserver(geometryChanged);
    geometry.observe(stage);
    refreshClusters();

    function dispose() {
      closeChooser();
      dismiss();
      cancelAnimationFrame(resizeFrame);
      geometry.disconnect();
      camera.dispose();
      search?.removeEventListener("input", applyFilters);
      categoryFilter?.removeEventListener("change", applyFilters);
      for (const layer of layers) layer.removeEventListener("change", applyFilters);
      for (const trigger of clusterEntries.keys()) trigger.remove();
      for (const pin of pins) pin.hidden = false;
      selected?.removeAttribute("aria-current");
      view.removeEventListener("pointerover", pointerOver);
      view.removeEventListener("pointerout", pointerOut);
      view.removeEventListener("focusin", focusIn);
      view.removeEventListener("focusout", focusOut);
      view.removeEventListener("click", click);
      view.removeEventListener("load", geometryChanged, true);
      document.removeEventListener("keydown", keydown);
      window.removeEventListener("resize", geometryChanged);
      window.removeEventListener("scroll", queuePosition);
    }

    return { select, dispose, readFilters, restoreFilters };
  }

  function readImage(file) {
    const extension = file.name.split(".").at(-1).toLowerCase();
    const type = file.type || (Object.hasOwn(IMAGE_TYPES, extension) ? IMAGE_TYPES[extension] : "");
    if (!Object.values(IMAGE_TYPES).includes(type)) {
      throw new Error("Choose a PNG, JPEG, or WebP map image.");
    }
    if (!file.size || file.size > WikiModel.MAX_MAP_BYTES) {
      throw new Error("Choose a map image no larger than 3 MB.");
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", async () => {
        const image = new Image();
        image.src = reader.result;
        try {
          await image.decode();
          resolve(reader.result);
        } catch {
          reject(new Error("The map image could not be opened."));
        }
      });
      reader.addEventListener("error", () => reject(new Error("The map file could not be read.")));
      reader.readAsDataURL(file.slice(0, file.size, type));
    });
  }

  function editorMarkup(workspace, draft, html) {
    const types = new Map(workspace.types.map((type) => [type.id, type.name]));
    const options = [...workspace.articles]
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((article) =>
        `<option value="${html(article.id)}">${html(article.title)} · ${html(types.get(article.typeId))}</option>`,
      ).join("");
    return `<section class="panel map-panel" aria-labelledby="map-editor-title">
      <h1 id="map-editor-title">Edit map</h1>
      <form class="editor-form" id="map-editor" novalidate>
        <div class="form-row">
          <label for="map-upload">Map image</label>
          <input id="map-upload" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
            aria-describedby="map-upload-hint">
          <p id="map-upload-hint" class="muted">PNG, JPEG, or WebP up to 3 MB. Replacing the image keeps each pin’s percentage position. Check the preview and remove or re-add pins that no longer line up before applying changes.</p>
        </div>
        <div class="form-row">
          <label for="map-alt">Map description</label>
          <input id="map-alt" type="text" maxlength="500" value="${html(draft.alt)}" aria-describedby="map-alt-hint">
          <p id="map-alt-hint" class="muted">Describe the map for readers who cannot see it.</p>
        </div>
        <div data-map-preview></div>
        <fieldset class="map-pin-editor" aria-describedby="map-pin-hint">
          <legend>Add a pin</legend>
          <p id="map-pin-hint" class="muted" data-map-pin-hint></p>
          <div class="form-row">
            <label for="map-pin-article">Location article</label>
            <select id="map-pin-article">
              <option value="">Choose an article</option>
              ${options}
            </select>
          </div>
          <div class="map-pin-coordinates">
            <div class="form-row">
              <label for="map-pin-x">Horizontal position (%)</label>
              <input id="map-pin-x" type="number" min="0" max="100" step="any">
            </div>
            <div class="form-row">
              <label for="map-pin-y">Vertical position (%)</label>
              <input id="map-pin-y" type="number" min="0" max="100" step="any">
            </div>
          </div>
          <button type="button" class="secondary" data-map-add-pin>Add pin</button>
        </fieldset>
        <ol class="map-edit-pins" data-map-pin-list aria-label="Saved pin positions" hidden></ol>
        <p class="error" role="alert" data-map-error hidden></p>
        <p class="muted" role="status" data-map-status hidden></p>
        <div class="actions">
          <button type="submit">Apply changes</button>
          <button type="button" class="secondary" data-map-cancel>Cancel</button>
          <button type="button" class="danger" data-map-remove-image hidden>Remove map</button>
        </div>
      </form>
    </section>`;
  }

  function mountEditor(view, workspace, { html, onChange, onApply, onCancel }) {
    let draft = workspace.map
      ? { ...workspace.map, pins: [...workspace.map.pins] }
      : { image: "", alt: "", pins: [] };
    let uploadVersion = 0;
    view.innerHTML = editorMarkup(workspace, draft, html);
    const form = view.querySelector("#map-editor");
    const upload = form.querySelector("#map-upload");
    const alt = form.querySelector("#map-alt");
    const preview = form.querySelector("[data-map-preview]");
    const pinEditor = form.querySelector(".map-pin-editor");
    const pinHint = form.querySelector("[data-map-pin-hint]");
    const articlePicker = form.querySelector("#map-pin-article");
    const horizontal = form.querySelector("#map-pin-x");
    const vertical = form.querySelector("#map-pin-y");
    const pinList = form.querySelector("[data-map-pin-list]");
    const removeImage = form.querySelector("[data-map-remove-image]");
    const apply = form.querySelector('button[type="submit"]');
    const errorMessage = form.querySelector("[data-map-error]");
    const statusMessage = form.querySelector("[data-map-status]");

    function message(node, text = "") {
      node.textContent = text;
      node.hidden = !text;
    }

    function position() {
      const x = horizontal.valueAsNumber;
      const y = vertical.valueAsNumber;
      return x >= 0 && x <= 100 && y >= 0 && y <= 100 ? { x: x / 100, y: y / 100 } : null;
    }

    function renderPlacement() {
      const cursor = preview.querySelector("[data-map-placement]");
      const point = position();
      if (!cursor) return;
      cursor.hidden = !point || pinEditor.disabled;
      if (!cursor.hidden) cursor.style.cssText = markerStyle(point.x, point.y);
    }

    function renderPreview() {
      const pins = locatedPins(draft, workspace.articles);
      preview.innerHTML = draft.image
        ? renderImage(draft, workspace, html, "editor")
        : '<div class="map-placeholder" aria-hidden="true"></div>';
      pinList.innerHTML = pins.map(({ article, index, x, y }) =>
        `<li value="${index + 1}">
          <span>${html(article.title)} <small class="muted">(${Math.round(x * 1000) / 10}%, ${Math.round(y * 1000) / 10}%)</small></span>
          <button type="button" class="secondary" data-map-remove-pin="${index}" aria-label="Remove pin ${index + 1} for ${html(article.title)}">Remove</button>
        </li>`,
      ).join("");
      pinList.hidden = !pins.length;
      removeImage.hidden = !draft.image;
      pinEditor.disabled = !draft.image || !workspace.articles.length;
      pinHint.textContent = !draft.image
        ? "Upload a map before adding pins."
        : !workspace.articles.length
          ? "Create a location article before adding pins."
          : "Choose a spot on the map or enter both percentages, then choose the linked article.";
      renderPlacement();
    }

    upload.addEventListener("change", async () => {
      const file = upload.files[0];
      if (!file) return;
      const version = ++uploadVersion;
      upload.value = "";
      apply.disabled = true;
      removeImage.disabled = true;
      message(errorMessage);
      message(statusMessage, "Loading map image…");

      try {
        const image = await readImage(file);
        if (version !== uploadVersion || !view.contains(form)) return;
        draft.image = image;
        actionTaken("Map image ready.");
        renderPreview();
      } catch (error) {
        if (version !== uploadVersion || !view.contains(form)) return;
        message(errorMessage, error.message);
        message(statusMessage);
      } finally {
        if (version === uploadVersion) {
          apply.disabled = false;
          removeImage.disabled = false;
        }
      }
    });

    function actionTaken(status) {
      onChange();
      message(errorMessage);
      message(statusMessage, status);
    }

    alt.addEventListener("input", () => {
      draft.alt = alt.value;
      const image = preview.querySelector(".map-image");
      if (image) image.alt = draft.alt || `Map of ${workspace.title}`;
      onChange();
    });
    preview.addEventListener("click", (event) => {
      const image = event.target.closest(".map-image");
      if (!image || pinEditor.disabled) return;
      const box = image.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const percent = (delta, size) => Math.min(100, Math.max(0, Math.round(delta / size * 1000) / 10));
      horizontal.value = percent(event.clientX - box.left, box.width);
      vertical.value = percent(event.clientY - box.top, box.height);
      renderPlacement();
      actionTaken("Map position selected.");
    });
    for (const field of [horizontal, vertical, articlePicker]) {
      field.addEventListener("input", () => {
        renderPlacement();
        onChange();
      });
    }

    form.querySelector("[data-map-add-pin]").addEventListener("click", () => {
      const point = position();
      if (!point || !articlePicker.value) {
        message(errorMessage, "Choose a location article and enter both positions from 0 to 100.");
        return;
      }
      if (draft.pins.length >= WikiModel.MAX_MAP_PINS) {
        message(errorMessage, `Add up to ${WikiModel.MAX_MAP_PINS} pins to a map.`);
        return;
      }
      draft.pins.push({ articleId: articlePicker.value, ...point });
      horizontal.value = "";
      vertical.value = "";
      articlePicker.value = "";
      actionTaken("Pin added to the draft.");
      renderPreview();
    });
    pinList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-map-remove-pin]");
      if (!button) return;
      const index = Number(button.dataset.mapRemovePin);
      draft.pins.splice(index, 1);
      actionTaken("Pin removed from the draft.");
      renderPreview();
      const next = pinList.querySelectorAll("[data-map-remove-pin]")[index];
      (next ?? form.querySelector("[data-map-add-pin]")).focus();
    });
    removeImage.addEventListener("click", () => {
      draft = { image: "", alt: "", pins: [] };
      alt.value = "";
      horizontal.value = "";
      vertical.value = "";
      articlePicker.value = "";
      actionTaken("Map and pins removed from the draft.");
      renderPreview();
      upload.focus();
    });
    form.querySelector("[data-map-cancel]").addEventListener("click", onCancel);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (apply.disabled) return;
      try {
        onApply(draft.image ? { ...draft, alt: draft.alt.trim(), pins: [...draft.pins] } : null);
      } catch (error) {
        message(errorMessage, error.message);
      }
    });

    renderPreview();
  }

  return { renderWidget, renderMiniature, renderPage, mountReader, mountEditor };
})();

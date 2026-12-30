const WikiMap = (() => {
  const IMAGE_TYPES = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };
  const AUTHOR_ZOOM_LEVELS = [100, 150, 200, 300, 400];
  const READER_ZOOM_LEVELS = Array.from({ length: 61 }, (_, index) => 100 + index * 5);
  const PIN_ZOOM = { capital: 100, city: 100, town: 150, village: 200, outpost: 300 };
  const AREA_LAYERS = new Map([
    ["regional", "Regional"], ["political", "Political"],
    ["water", "Water"], ["feature", "Features"],
  ]);
  const AREA_LINK = /^area-(\d+)$/;
  const LAYER_LABELS = new Map([
    ["character", "People"], ["location", "Locations"], ["event", "Events"],
    ["faction", "Factions"], ["geography", "Regions"], ["", "Other pins"],
  ]);

  function pinKindLabel(kind) {
    return kind[0].toUpperCase() + kind.slice(1);
  }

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

  function renderAreas(map, workspace, html, onlyArea) {
    const areas = map.areas ?? [];
    if (!areas.length) return "";
    const articles = new Map(workspace.articles.map((article) => [article.id, article]));
    const overlays = [...AREA_LAYERS.keys()].flatMap((layer) => areas.map((area, index) => {
      const article = articles.get(area.articleId);
      if (!article || area.layer !== layer || (onlyArea !== undefined && index !== onlyArea)) return "";
      const points = area.points.map(({ x, y }) => `${x * 1000},${y * 1000}`).join(" ");
      const polygon = `<polygon class="map-area-shape" points="${points}" vector-effect="non-scaling-stroke"></polygon>`;
      if (onlyArea !== undefined) return `<g class="map-area" data-area-layer="${layer}">${polygon}</g>`;
      return `<a class="map-area" data-map-area="${index}" data-area-layer="${layer}"
          href="${html(mapHref(article.id, `area-${index}`))}" aria-label="Show ${html(article.title)} on the map">
          ${polygon}</a>`;
    })).join("");
    return `<svg class="map-areas" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Map areas">${overlays}</svg>`;
  }

  function renderImage(map, workspace, html, mode, onlyPinIndex, onlyArea) {
    const named = mode === "reader" && document.documentElement.dataset.edition === "reader";
    const articles = new Map(workspace.articles.map((article) => [article.id, article]));
    const areaNames = named ? (map.areas ?? []).map((area, index) => {
      const article = articles.get(area.articleId);
      if (!article) return "";
      const feature = String(article.values?.["geographic-feature-kind"] ?? "").trim().toLowerCase();
      const size = ["sea", "ocean", "mountain range"].includes(feature) ? ' data-map-label-size="major"' : "";
      return `<a class="map-coordinate-label map-area-label" data-map-area="${index}" data-map-area-label="${index}"
          data-area-layer="${html(area.layer)}" href="${html(mapHref(article.id, `area-${index}`))}"${size}
          aria-label="Show ${html(article.title)} on the map" draggable="false">${html(article.title)}</a>`;
    }).join("") : "";
    const pins = locatedPins(map, workspace.articles)
      .filter(({ index, kind }) => onlyPinIndex !== undefined ? index === onlyPinIndex
        : mode !== "preview" || (PIN_ZOOM[kind] ?? 100) === 100)
      .map(({ article, index, x, y, kind }) => {
        const kindAttribute = kind ? ` data-pin-kind="${html(kind)}"` : "";
      const number = `<span class="map-pin-number" aria-hidden="true">${index + 1}</span>`;
      const style = markerStyle(x, y);
      /* @mistmere */ if (mode === "preview") return `<span class="mistmere-mini-mark" style="${style}" aria-hidden="true"></span>`;
      return mode === "reader"
          ? `<a class="map-pin${named ? ' map-named-pin map-coordinate-label map-pin-label' : ''}" style="${style}"${kindAttribute} data-map-pin="${html(article.id)}"
            data-map-pin-index="${index}" href="${html(mapHref(article.id, index))}"
              aria-label="Show ${html(article.title)} on the map"${named ? ' draggable="false"' : ''}>${named ? html(article.title) : number}</a>`
        : `<span class="map-pin map-draft-pin" style="${style}"${kindAttribute} aria-hidden="true">${number}</span>`;
    }).join("");

    const stage = `<div class="map-stage">
      <img class="map-image" src="${html(map.image)}" alt="${html(map.alt || `Map of ${workspace.title}`)}"
        ${mode === "reader" ? 'draggable="false"' : ""}>
      ${named ? `<div class="map-label-layer">${areaNames}</div>`
        : mode === "reader" || onlyArea !== undefined ? renderAreas(map, workspace, html, onlyArea) : ""}
      ${pins}
      ${mode === "editor" ? '<span class="map-placement" data-map-placement aria-hidden="true" hidden></span>' : ""}
    </div>`;
    return `<div class="map-frame">${mode === "reader"
      ? `<div class="map-viewport" role="region" aria-label="Map viewport"
        ${named ? 'aria-describedby="map-keyboard-help"' : ""} tabindex="0">${stage}</div>`
      : stage}</div>`;
  }

  function renderWidget(workspace, { html }) {
    /* @mistmere */ if (workspace.map) workspace = { ...workspace, map: { ...workspace.map, pins: [] } };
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
    const areaRequest = AREA_LINK.exec(pinIndex ?? "");
    const areas = map?.areas ?? [];
    const areaIndex = areaRequest && areas[Number(areaRequest[1])]?.articleId === article.id
      ? Number(areaRequest[1]) : areas.findIndex(({ articleId }) => articleId === article.id);
    const requested = /^\d+$/.test(pinIndex ?? "") ? Number(pinIndex) : -1;
    const index = map?.pins[requested]?.articleId === article.id ? requested
      : map?.pins.findIndex(({ articleId }) => articleId === article.id) ?? -1;
    const useArea = areaIndex >= 0 && (areaRequest || index < 0);
    const target = useArea ? `area-${areaIndex}` : index >= 0 ? index : null;
    const isLocation = /\b(places?|locations?|settlements?|regions?|landmarks?|cit(?:y|ies)|towns?|villages?|countries|country|continents?|geography)\b/i.test(type);
    if (target === null && !isLocation) return "";

    return `<a class="article-mini-map" href="${html(target === null ? "#map" : mapHref(article.id, target))}"
      aria-label="${target === null ? "View map" : `View ${html(article.title)} on the map`}">
      <span>Location map</span>
      ${target !== null
        ? renderImage(map, workspace, html, "preview", useArea ? -1 : index, useArea ? areaIndex : undefined)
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
    /* @mistmere */ return WikiMistmereViewer.renderBrowser(workspace, html, mapHref);
    const pins = locatedPins(workspace.map, workspace.articles);
    const reader = document.documentElement.dataset.edition === "reader";
    const layers = new Set((workspace.map.areas ?? []).map(({ layer }) => layer));
    const areaControls = layers.size ? `<fieldset class="map-layers">
      <legend>Map areas</legend>
      ${[...AREA_LAYERS].filter(([id]) => layers.has(id)).map(([id, label]) =>
        `<label><input type="checkbox" value="${id}" data-map-area-layer${id === "political" && layers.has("regional") ? "" : " checked"}>
          ${label}</label>`).join("")}
      </fieldset>` : "";
    if (!pins.length && !areaControls) return '<p class="muted">This map has no pins yet.</p>';
    const categories = new Set(pinCategories(workspace, pins).values());
    const choices = [...WikiCodex.categories, { id: "", label: "Other" }].filter(({ id }) => categories.has(id));
    return `<div class="map-browser">
      ${pins.length ? `<div class="map-filter-fields">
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
      ${reader ? `<div class="map-results-feedback" hidden>
        <p class="muted" role="status" data-map-results-status></p>
        <button type="button" class="secondary map-pin-filter-reset" data-map-pin-filter-reset>Reset pin filters</button>
      </div>` : '<p class="muted" role="status" data-map-results-status></p>'}
      <ul class="link-list map-pin-results" aria-label="Matching pins" data-map-results hidden></ul>
      ` : ""}${areaControls}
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

  function renderLegend(map) {
    /* @mistmere */ return WikiMistmereViewer.renderStyleKey();
    const named = document.documentElement.dataset.edition === "reader";
    const kinds = new Set(map.pins.map(({ kind }) => kind));
    const layers = new Set((map.areas ?? []).map(({ layer }) => layer));
    if (!kinds.size && !layers.size) return "";

    const pinItems = Object.entries(PIN_ZOOM).filter(([kind]) => kinds.has(kind)).map(([kind, zoom]) =>
      `<li>${named ? "" : `<span class="map-legend-pin" data-legend-kind="${kind}" aria-hidden="true"><span class="map-pin-number"></span></span>`}
        <span><span${named ? ` class="map-legend-name" data-pin-kind="${kind}"` : ""}>${pinKindLabel(kind)}</span>
        <small>from ${zoom}%</small></span></li>`,
    );
    if (kinds.has(undefined)) {
      pinItems.push(`<li>${named ? "" : '<span class="map-legend-pin" aria-hidden="true"><span class="map-pin-number">1</span></span>'}
        <span>${named ? "Standard name" : "Standard pin"} <small>at all zoom levels</small></span></li>`);
    }
    const areaItems = [...AREA_LAYERS].filter(([layer]) => layers.has(layer)).map(([layer, label]) =>
      named ? `<li><span class="map-legend-area-name" data-legend-layer="${layer}">${label}</span></li>`
        : `<li><svg class="map-legend-area" data-legend-layer="${layer}" viewBox="0 0 22 16" aria-hidden="true">
          <rect class="map-area-shape" x="1" y="1" width="20" height="14" rx="2"></rect></svg><span>${label}</span></li>`,
    );
    return `<details class="map-legend">
      <summary>Map legend</summary>
      <div class="map-legend-content">
        ${pinItems.length ? `<section aria-labelledby="map-legend-pins"><h2 id="map-legend-pins">${named
          ? (kinds.has(undefined) ? "Map names" : "Settlement names") : (kinds.has(undefined) ? "Map pins" : "Settlement pins")}</h2>
          <ul>${pinItems.join("")}</ul></section>` : ""}
        ${areaItems.length ? `<section aria-labelledby="map-legend-areas"><h2 id="map-legend-areas">${named ? "Area names" : "Area overlays"}</h2>
          <ul>${areaItems.join("")}</ul></section>` : ""}
      </div>
    </details>`;
  }

  function renderPage(workspace, { html }) {
    const map = workspace.map;
    const reader = document.documentElement.dataset.edition === "reader";
    const terrain = map ? `<div class="map-reader">
      <aside class="map-detail-pane" data-map-pane aria-label="Location details" hidden></aside>
      ${renderImage(map, workspace, html, "reader")}
    </div>` : "";
    return `<section class="panel map-panel${reader && map ? " map-immersive" : ""}" aria-labelledby="map-page-title">
      ${map
        ? reader
          ? `<h1 id="map-page-title" class="map-assistive">Map</h1>
            <span class="map-assistive" data-map-zoom-status role="status" aria-label="Map zoom level">100%</span>
            <span id="map-keyboard-help" hidden>Use plus or minus to zoom, zero to reset, and the arrow keys to pan.</span>
            <details class="map-filter-drawer" data-map-filter-drawer>
              <summary>Map filters</summary>
              <div class="map-filter-sheet">${renderBrowser(workspace, html)}${renderLegend(map)}</div>
            </details>
            ${terrain}`
          : `<h1 id="map-page-title">Map</h1>${renderBrowser(workspace, html)}${renderCamera()}${renderLegend(map)}${terrain}`
        : '<h1 id="map-page-title">Map</h1><div class="map-placeholder" aria-hidden="true"></div><p class="muted">This workspace does not have a map yet.</p>'}
    </section>`;
  }

  function mountCamera(view, stage, queuePosition, onZoomStart, onZoomEnd) {
    const reader = document.documentElement.dataset.edition === "reader";
    /* @mistmere */ if (reader && READER_ZOOM_LEVELS.at(-1) === 400) {
    /* @mistmere */   READER_ZOOM_LEVELS.push(...Array.from({ length: (WikiMistmereViewer.maximumZoom - 400) / 5 }, (_, index) => 405 + index * 5));
    /* @mistmere */ }
    const zoomLevels = reader ? READER_ZOOM_LEVELS : AUTHOR_ZOOM_LEVELS;
    const viewport = stage.parentElement;
    const frame = viewport.parentElement;
    // The detail pane can resize the map under a touch after its target already activated.
    const clickBoundary = reader ? frame : viewport;
    const image = stage.querySelector("img");
    const controls = view.querySelector(".map-camera");
    const zoomIn = controls?.querySelector("[data-map-zoom-in]");
    const zoomOut = controls?.querySelector("[data-map-zoom-out]");
    const reset = controls?.querySelector("[data-map-reset]");
    const level = view.querySelector("[data-map-zoom-status]");
    const panButtons = controls?.querySelectorAll("[data-map-pan]") ?? [];
    let zoomIndex = 0;
    const smoothMotion = matchMedia("(prefers-reduced-motion: no-preference)");
    let visualScale = 1;
    /* @mistmere */ let scaleObserver;
    let zoomMotion = null;
    let zoomFrame = 0;
    let drag = null;
    const touchPointers = new Map();
    let pinch = null;
    let pinching = false;
    let pinchFrame = 0;
    let ignoreClick = false;
    let wheelDelta = 0;
    let lastWheelTime = -Infinity;
    let lastWheelWasPinch = false;

    function setImageRatio() {
      if (image.naturalWidth && image.naturalHeight) {
        if (reader) viewport.style.setProperty("--map-image-ratio", image.naturalWidth / image.naturalHeight);
        else viewport.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`;
      }
    }

    function updateControls() {
      zoomIn?.setAttribute("aria-disabled", String(zoomIndex === zoomLevels.length - 1));
      zoomOut?.setAttribute("aria-disabled", String(zoomIndex === 0));
      reset?.setAttribute("aria-disabled", String(zoomIndex === 0));
      for (const button of panButtons) button.disabled = zoomIndex === 0;
      const text = `${zoomLevels[zoomIndex]}%`;
      if (level.textContent !== text) level.textContent = text;
    }

    function imagePoint(x, y) {
      return {
        x: stage.offsetWidth ? (viewport.scrollLeft + x - (reader ? stage.offsetLeft : 0)) / stage.offsetWidth : .5,
        y: stage.offsetHeight ? (viewport.scrollTop + y - (reader ? stage.offsetTop : 0)) / stage.offsetHeight : .5,
      };
    }

    function scrollToPoint(point, x, y, zoomed = zoomIndex !== 0) {
      viewport.scrollLeft = zoomed ? point.x * stage.offsetWidth + (reader ? stage.offsetLeft : 0) - x : 0;
      viewport.scrollTop = zoomed ? point.y * stage.offsetHeight + (reader ? stage.offsetTop : 0) - y : 0;
    }

    function showScale(scale, point, x, y) {
      visualScale = scale;
      viewport.toggleAttribute("data-map-zoomed", scale !== 1);
      stage.style.setProperty("--map-scale", scale);
      scrollToPoint(point, x, y, scale !== 1);
      /* @mistmere */ if (scaleObserver) { scaleObserver(); return; }
      queuePosition();
    }

    function finishZoom() {
      if (!zoomMotion) return;
      const { scale, point, x, y } = zoomMotion;
      cancelAnimationFrame(zoomFrame);
      zoomMotion = null;
      showScale(scale, point, x, y);
      onZoomEnd();
    }

    function stepZoom(now) {
      const { from, scale, point, x, y, start } = zoomMotion;
      const progress = Math.max(0, Math.min(1, (now - start) / 140));
      if (progress === 1 || !smoothMotion.matches) {
        finishZoom();
        return;
      }
      const eased = 1 - (1 - progress) ** 3;
      showScale(from + (scale - from) * eased, point, x, y);
      zoomFrame = requestAnimationFrame(stepZoom);
    }

    function setZoom(index, anchorX = viewport.clientWidth / 2, anchorY = viewport.clientHeight / 2, point, instant = false) {
      if (index < 0 || index >= zoomLevels.length || index === zoomIndex) return;
      /* @mistmere */ if (reader && !instant && !pinching && Math.abs(index - zoomIndex) === 1) {
      /* @mistmere */   const step = Math.max(1, Math.round(zoomLevels[zoomIndex] / 100));
      /* @mistmere */   index = Math.min(zoomLevels.length - 1, Math.max(0, zoomIndex + Math.sign(index - zoomIndex) * step));
      /* @mistmere */ }
      point ??= imagePoint(anchorX, anchorY);
      zoomIndex = index;
      const scale = zoomLevels[index] / 100;
      if (reader) {
        cancelAnimationFrame(zoomFrame);
        if (!instant && !pinching && smoothMotion.matches && scale !== visualScale) {
          zoomMotion = { scale, from: visualScale, point, x: anchorX, y: anchorY, start: performance.now() };
          onZoomStart(zoomLevels[index]);
          zoomFrame = requestAnimationFrame(stepZoom);
        } else {
          const wasMoving = Boolean(zoomMotion);
          zoomMotion = null;
          showScale(scale, point, anchorX, anchorY);
          if (wasMoving) onZoomEnd();
        }
      } else {
        viewport.toggleAttribute("data-map-zoomed", index !== 0);
        stage.style.inlineSize = index ? `${zoomLevels[index]}%` : "";
        scrollToPoint(point, anchorX, anchorY);
        queuePosition();
      }
      updateControls();
    }

    function zoomWithWheel(event, pinchWheel) {
      if (!event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const overTerrain = stage.contains(event.target) &&
        !event.target.closest("[data-map-lore-card], [data-map-cluster-chooser]");
      if (reader && !pinchWheel && !overTerrain) return;
      const bounds = viewport.getBoundingClientRect();
      const inside = event.clientX >= bounds.left && event.clientX < bounds.right &&
        event.clientY >= bounds.top && event.clientY < bounds.bottom;
      if (!pinchWheel && !inside) return;
      const direction = event.deltaY < 0 ? 1 : -1;
      const next = zoomIndex + direction;
      if (!pinchWheel && next < 0) return;
      event.preventDefault();
      if (next < 0 || next >= zoomLevels.length) {
        if (pinchWheel) wheelDelta = 0;
        return;
      }

      if (pinchWheel !== lastWheelWasPinch || event.timeStamp - lastWheelTime > 150 ||
          Math.sign(wheelDelta) !== Math.sign(event.deltaY)) {
        wheelDelta = 0;
      }
      lastWheelTime = event.timeStamp;
      lastWheelWasPinch = pinchWheel;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
      wheelDelta += event.deltaY * unit;
      // Chromium reports trackpad pinch as Ctrl-wheel, often in small pixel deltas.
      if (Math.abs(wheelDelta) < (pinchWheel ? 6 : 48)) return;
      wheelDelta = 0;

      if (pinchWheel && (!overTerrain || !inside)) {
        setZoom(next);
        return;
      }
      const x = Math.max(0, Math.min(event.clientX - bounds.left - viewport.clientLeft, viewport.clientWidth));
      const y = Math.max(0, Math.min(event.clientY - bounds.top - viewport.clientTop, viewport.clientHeight));
      setZoom(next, x, y);
    }

    function useWheel(event) {
      if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) zoomWithWheel(event, false);
    }

    function useTrackpadPinch(event) {
      if (event.cancelable && event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        zoomWithWheel(event, true);
      }
    }

    function pan(direction) {
      finishZoom();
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
        "-": () => setZoom(zoomIndex - 1), "0": () => {
          if (zoomIndex === 0) finishZoom();
          else setZoom(0, undefined, undefined, undefined, true);
        },
        ArrowLeft: () => pan("left"), ArrowRight: () => pan("right"),
        ArrowUp: () => pan("up"), ArrowDown: () => pan("down"),
      };
      if (!Object.hasOwn(commands, event.key) || (!zoomIndex && event.key.startsWith("Arrow"))) return;
      event.preventDefault();
      commands[event.key]();
    }

    function startDrag(event) {
      if (!event.isPrimary || (pinching && event.pointerType === "touch")) return;
      ignoreClick = false;
      if (!zoomIndex || event.button !== 0) return;
      const area = event.target.closest("[data-map-area], [data-map-area-label]");
      const canDrag = event.pointerType === "touch" ? stage.contains(event.target) :
        event.pointerType === "mouse" && (event.target === image || area || event.target.closest(".map-named-pin"));
      if (!canDrag) return;
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        left: viewport.scrollLeft, top: viewport.scrollTop, moved: false,
        tapTarget: event.pointerType === "touch" ? event.target.closest("[data-map-pin], [data-map-cluster], [data-map-area], [data-map-area-label]") : null,
      };
    }

    function moveDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (zoomMotion) {
        finishZoom();
        drag.left = viewport.scrollLeft;
        drag.top = viewport.scrollTop;
      }
      if (!drag.moved) viewport.setPointerCapture(event.pointerId);
      drag.moved = true;
      viewport.toggleAttribute("data-map-dragging", true);
      viewport.scrollLeft = drag.left - dx;
      viewport.scrollTop = drag.top - dy;
    }

    function endDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const tapTarget = event.type === "pointerup" && !drag.moved ? drag.tapTarget : null;
      ignoreClick = drag.moved || Boolean(tapTarget);
      drag = null;
      viewport.removeAttribute("data-map-dragging");
      // Activate the marker before browser touch retargeting can move the click to the stage.
      if (tapTarget instanceof SVGElement) tapTarget.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      else tapTarget?.click();
    }

    function cancelDragClick(event) {
      if (!ignoreClick || event.detail === 0) return;
      ignoreClick = false;
      event.preventDefault();
      event.stopPropagation();
    }

    function updatePinch() {
      pinchFrame = 0;
      const [[firstId, first], [secondId, second]] = [...touchPointers];
      const bounds = viewport.getBoundingClientRect();
      const x = (first.clientX + second.clientX) / 2 - bounds.left;
      const y = (first.clientY + second.clientY) / 2 - bounds.top;
      const distance = Math.max(1, Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY));
      if (!pinch || firstId !== pinch.first || secondId !== pinch.second) {
        pinch = { first: firstId, second: secondId, distance, zoom: zoomIndex, point: imagePoint(x, y) };
        return;
      }

      const zoom = zoomLevels[pinch.zoom] * distance / pinch.distance;
      const step = zoomLevels[1] - zoomLevels[0];
      const next = Math.max(0, Math.min(zoomLevels.length - 1, Math.round((zoom - zoomLevels[0]) / step)));
      if (next === zoomIndex) scrollToPoint(pinch.point, x, y);
      else setZoom(next, x, y, pinch.point);
    }

    function startTouch(event) {
      if (event.pointerType !== "touch") return;
      touchPointers.set(event.pointerId, event);
      if (touchPointers.size < 2) return;
      finishZoom();
      pinching = true;
      ignoreClick = true;
      drag = null;
      viewport.removeAttribute("data-map-dragging");
      // Keep both contacts on the stable viewport even if a label or cluster changes under them.
      for (const id of touchPointers.keys()) viewport.setPointerCapture(id);
      if (!pinch) updatePinch();
    }

    function moveTouch(event) {
      if (!touchPointers.has(event.pointerId)) return;
      touchPointers.set(event.pointerId, event);
      if (touchPointers.size >= 2 && !pinchFrame) pinchFrame = requestAnimationFrame(updatePinch);
    }

    function finishTouch(event) {
      if (!touchPointers.has(event.pointerId)) return;
      if (pinchFrame) {
        cancelAnimationFrame(pinchFrame);
        updatePinch();
      }
      touchPointers.delete(event.pointerId);
      if (touchPointers.size < 2) pinch = null;
      if (!touchPointers.size) pinching = false;
    }

    function preventNativePinch(event) {
      if (pinching && event.cancelable) event.preventDefault();
    }

    function reveal(point) {
      if (!zoomIndex || !point) return;
      const x = point.x * stage.offsetWidth + (reader ? stage.offsetLeft : 0);
      const y = point.y * stage.offsetHeight + (reader ? stage.offsetTop : 0);
      if (x < viewport.scrollLeft + 22 || x > viewport.scrollLeft + viewport.clientWidth - 22) {
        viewport.scrollLeft = x - viewport.clientWidth / 2;
      }
      if (y < viewport.scrollTop + 22 || y > viewport.scrollTop + viewport.clientHeight - 22) {
        viewport.scrollTop = y - viewport.clientHeight / 2;
      }
    }
    /* @mistmere */ function revealBesideDetails(readLabel, inset) {
    /* @mistmere */   const view = viewport.getBoundingClientRect();
    /* @mistmere */   const left = view.left + inset + 8;
    /* @mistmere */   const right = view.right - 8;
    /* @mistmere */   const top = view.top + 8;
    /* @mistmere */   const bottom = view.bottom - 8;
    /* @mistmere */   let label = readLabel();
    /* @mistmere */   if (!zoomIndex && right > left && label.left < left) {
    /* @mistmere */     const onImage = (label.left + label.right) / 2 - stage.getBoundingClientRect().left;
    /* @mistmere */     const center = (left + right) / 2 - view.left;
    /* @mistmere */     const index = Math.ceil((center / Math.max(1, onImage) - 1) * 20);
    /* @mistmere */     setZoom(Math.min(zoomLevels.length - 1, Math.max(1, index)), undefined, undefined, undefined, true);
    /* @mistmere */     label = readLabel();
    /* @mistmere */   }
    /* @mistmere */   if (!zoomIndex) return;
    /* @mistmere */   if (right > left && (label.left < left || label.right > right)) {
    /* @mistmere */     viewport.scrollLeft += (label.left + label.right - left - right) / 2;
    /* @mistmere */   }
    /* @mistmere */   if (label.top < top || label.bottom > bottom) {
    /* @mistmere */     viewport.scrollTop += (label.top + label.bottom - top - bottom) / 2;
    /* @mistmere */   }
    /* @mistmere */ }

    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    image.addEventListener("load", setImageRatio, options);
    controls?.addEventListener("click", useControl, options);
    if (reader) {
      document.addEventListener("wheel", useTrackpadPinch, { ...options, capture: true, passive: false });
      viewport.addEventListener("pointerdown", startTouch, options);
      viewport.addEventListener("pointermove", moveTouch, options);
      viewport.addEventListener("pointerup", finishTouch, options);
      viewport.addEventListener("pointercancel", finishTouch, options);
      viewport.addEventListener("touchstart", preventNativePinch, { ...options, passive: false });
      viewport.addEventListener("touchmove", preventNativePinch, { ...options, passive: false });
    }
    viewport.addEventListener("keydown", useKeyboard, options);
    viewport.addEventListener("wheel", useWheel, { ...options, passive: false });
    clickBoundary.addEventListener("pointerdown", startDrag, options);
    viewport.addEventListener("pointermove", moveDrag, options);
    viewport.addEventListener("pointerup", endDrag, options);
    viewport.addEventListener("pointercancel", endDrag, options);
    viewport.addEventListener("lostpointercapture", (event) => {
      if (event.target === viewport) endDrag(event);
    }, options);
    viewport.addEventListener("pointerleave", (event) => { if (!drag?.moved) endDrag(event); }, options);
    clickBoundary.addEventListener("click", cancelDragClick, { ...options, capture: true });
    viewport.addEventListener("scroll", queuePosition, { ...options, passive: true });
    setImageRatio();
    updateControls();
    return { viewport, reveal, get zoom() { return zoomLevels[zoomIndex]; },
      get easing() { return Boolean(zoomMotion); },
      /* @mistmere */ get displayScale() { return visualScale; },
      /* @mistmere */ onScaleChange: (observer) => { scaleObserver = observer; },
      /* @mistmere */ revealBesideDetails,
      /* @mistmere */ save: () => ({ zoom: zoomLevels[zoomIndex], center: imagePoint(viewport.clientWidth / 2, viewport.clientHeight / 2) }),
      /* @mistmere */ restore: ({ zoom, center }) => { setZoom(zoomLevels.indexOf(zoom), undefined, undefined, undefined, true); scrollToPoint(center, viewport.clientWidth / 2, viewport.clientHeight / 2); },
      zoomTo: (percent) => {
        if (zoomLevels[zoomIndex] === percent) finishZoom();
        else setZoom(zoomLevels.indexOf(percent), undefined, undefined, undefined, true);
      },
      dispose: () => {
        cancelAnimationFrame(zoomFrame);
        cancelAnimationFrame(pinchFrame);
        listeners.abort();
      } };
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
    // Compare CSS hit targets in layout space, before the paper-unfold projection.
    const layout = getComputedStyle(stage);
    const width = parseFloat(layout.width);
    const height = parseFloat(layout.height);
    if (!width || !height) return [];

    const named = pins[0].classList.contains("map-named-pin");
    const pinSize = getComputedStyle(pins[0]);
    // Named targets retain the same geographic grouping as the old 2.75rem pin targets.
    const footprint = 2.75 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const hitWidth = named ? footprint : parseFloat(pinSize.width) || 44;
    const hitHeight = named ? footprint : parseFloat(pinSize.height) || 44;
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

  function areaLabelPoints(points) {
    const top = Math.min(...points.map(({ y }) => y));
    const height = Math.max(...points.map(({ y }) => y)) - top;
    const chords = [];
    for (const row of [.5, .35, .65]) {
      const y = top + height * row;
      const edges = [];
      for (let index = 0; index < points.length; index += 1) {
        const start = points[index];
        const end = points[(index + 1) % points.length];
        if ((start.y > y) !== (end.y > y)) {
          edges.push(start.x + (end.x - start.x) * (y - start.y) / (end.y - start.y));
        }
      }
      edges.sort((a, b) => a - b);
      for (let index = 0; index + 1 < edges.length; index += 2) {
        const [left, right] = [edges[index], edges[index + 1]];
        if (right > left) chords.push({ left, width: right - left, y });
      }
    }
    return chords.sort((a, b) => b.width - a.width).slice(0, 3)
      .flatMap(({ left, width, y }) => [.5, .25, .75].map((fraction) => ({ x: left + width * fraction, y })));
  }

  function mountMapLabels(stage, workspace, pins, areas) {
    if (document.documentElement.dataset.edition !== "reader") return null;
    const previousSlots = new WeakMap();
    const areaLabels = areas.map((label) => {
      const area = workspace.map.areas[Number(label.dataset.mapArea)];
      const points = areaLabelPoints(area.points);
      return { label, points: points.length ? points : [area.points[0]] };
    });

    function overlaps(a, b) {
      return a.x < b.x + b.width + 3 && a.x + a.width + 3 > b.x &&
        a.y < b.y + b.height + 3 && a.y + a.height + 3 > b.y;
    }

    function update(selected, clusterForPin) {
      const { clientWidth: width, clientHeight: height } = stage;
      if (!width || !height) return;
      const focused = document.activeElement;
      const markers = [...new Set([...pins.filter((pin) => !pin.hidden), ...clusterForPin.values()])];
      const selectedMarker = clusterForPin.get(selected) ?? selected;
      const entries = markers.map((label) => {
        const point = workspace.map.pins[Number(label.dataset.mapPinIndex ?? label.dataset.mapClusterPinIndex)];
        const highlighted = label === selectedMarker || label === focused;
        label.toggleAttribute("data-map-label-highlight", highlighted);
        const rank = label.dataset.pinKind === "capital" ? 0 : PIN_ZOOM[label.dataset.pinKind] ?? 100;
        return { label, point, rank: highlighted ? -1 : rank };
      }).sort((a, b) => a.rank - b.rank);

      const features = areaLabels.filter(({ label }) => {
        label.toggleAttribute("data-map-label-highlight", label === selected || label === focused);
        return !label.hasAttribute("data-area-hidden");
      });
      const occupied = [];
      const dimensions = ({ label, ...entry }) => ({ label, ...entry, width: label.offsetWidth, height: label.offsetHeight });
      const pinSizes = entries.map(dimensions);
      const featureSizes = features.map(dimensions);

      function candidate(item, point, offsetX = 0, offsetY = 0) {
        const left = offsetX - item.width / 2;
        const top = offsetY - item.height / 2;
        return { point, left, top, width: item.width, height: item.height,
          x: Math.max(0, Math.min(width - item.width, point.x * width + left)),
          y: Math.max(0, Math.min(height - item.height, point.y * height + top)) };
      }

      function available(position) {
        return !occupied.some((other) => overlaps(position, other));
      }

      function place(label, options) {
        const preferred = previousSlots.get(label);
        const slot = preferred !== undefined && available(options[preferred])
          ? preferred : options.findIndex(available);
        const position = options[slot] ?? options[0];
        if (slot !== -1) previousSlots.set(label, slot);
        // Keep the geographic anchor in CSS so it follows the image before the next collision pass.
        const { point, left, top, width, height } = position;
        label.style.left = `clamp(0px, calc(${point.x * 100}% + ${left}px), calc(100% - ${width}px))`;
        label.style.top = `clamp(0px, calc(${point.y * 100}% + ${top}px), calc(100% - ${height}px))`;
        occupied.push(position);
      }

      function placeFeature(item) {
        const columns = [0, .4, -.4, .8, -.8, 1.2, -1.2];
        const rows = [0, 1, -1, 2, -2, 3, -3];
        const options = item.points.map((point) => candidate(item, point));
        for (const row of rows) {
          for (const column of columns) {
            if (!row && !column) continue;
            options.push(candidate(item, item.points[0], column * item.width, row * (item.height + 4)));
          }
        }
        place(item.label, options);
      }

      for (const item of featureSizes.filter(({ label }) => label === focused || label === selected)) placeFeature(item);
      for (const item of pinSizes) {
        const step = item.height + 4;
        const options = [0, 1, -1, 2, -2].flatMap((row) => [0, 1, -1].map((column) =>
          candidate(item, item.point, column * item.width * .66, row * step),
        ));
        // Even crowded imported maps must keep each unclustered name reachable by keyboard and search.
        place(item.label, options);
      }
      for (const item of featureSizes.filter(({ label }) => label !== focused && label !== selected)) placeFeature(item);
    }

    return { update };
  }

  function mountReader(view, workspace, { html }) {
    const pane = view.querySelector("[data-map-pane]");
    if (!pane) return null;
    const drawer = view.querySelector("[data-map-filter-drawer]");
    const pins = [...view.querySelectorAll("[data-map-pin]")];
    const areas = [...view.querySelectorAll("[data-map-area]")];
    const areaLayers = [...view.querySelectorAll("[data-map-area-layer]")];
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
    const resetPinFilters = view.querySelector("[data-map-pin-filter-reset]");
    const availablePins = pins.map((pin) => {
      const article = articles.get(pin.dataset.mapPin);
      /* @mistmere */ if (drawer?.querySelector("[data-mistmere-controls]")) {
      /* @mistmere */   const category = WikiMistmereViewer.layer(pin);
      /* @mistmere */   pin.dataset.mapLayer = category;
      /* @mistmere */   return { pin, article, category, words: [article.title, ...article.aliases].join(" ").toLowerCase() };
      /* @mistmere */ }
      const category = categories.get(Number(pin.dataset.mapPinIndex));
      pin.dataset.mapLayer = category;
      return { pin, article, category, words: [article.title, ...article.aliases].join(" ").toLowerCase() };
    });
    let matchingPins = new Set(pins);
    let visiblePins = new Set();
    let shownMatches = [];
    let pendingReveal = null;
    let unfoldObserver = null;
    let active = null;
    let selected = null;
    let chooser = null;
    let resizeFrame = 0;
    let restoringFocus = false;
    let touchFocus = false;
    let pointerPosition = null;
    /* @mistmere */ let keepHoverWhileZooming = false;
    let keepSelectionWhileStill = false;
    let restoredAreaLayerState = false;
    let clusterSignature = "";
    const clusterEntries = new Map();
    const clusterForPin = new Map();
    const camera = mountCamera(view, stage, queuePosition, markFadingPins, settleLabels);
    /* @mistmere */ const mistmere = drawer?.querySelector("[data-mistmere-controls]") ? WikiMistmereViewer.mount(stage, workspace, pins, drawer) : null;
    const labels = mountMapLabels(stage, workspace, pins, areas);
    let labelsFrame = 0;
    /* @mistmere */ if (mistmere) camera.onScaleChange(() => {
    /* @mistmere */   if (active?.pointerInside) keepHoverWhileZooming = true;
    /* @mistmere */   cancelAnimationFrame(labelsFrame);
    /* @mistmere */   drawMistmereFrame();
    /* @mistmere */ });

    function queueLabels() {
      /* @mistmere */ if (mistmere) { queueMistmereLabels(); return; }
      if (!labels || labelsFrame) return;
      labelsFrame = requestAnimationFrame(() => {
        labelsFrame = 0;
        labels.update(selected, clusterForPin);
        queuePosition();
      });
    }
    /* @mistmere */ function drawMistmereLabels() {
    /* @mistmere */   visiblePins = mistmere.draw(camera, selected, matchingPins);
    /* @mistmere */   if (active && !targetVisible(active.pin)) dismiss();
    /* @mistmere */ }
    /* @mistmere */ function queueMistmereLabels() {
    /* @mistmere */   if (labelsFrame) return;
    /* @mistmere */   labelsFrame = requestAnimationFrame(drawMistmereFrame);
    /* @mistmere */ }
    /* @mistmere */ function drawMistmereFrame() {
    /* @mistmere */   labelsFrame = 0;
    /* @mistmere */   drawMistmereLabels();
    /* @mistmere */   if (active) positionPopover(active.card, active.anchor);
    /* @mistmere */ }

    function unfold() {
      if (document.documentElement.dataset.edition === "author") {
        frame.classList.add("map-unfold");
        return;
      }
      const motion = matchMedia("(prefers-reduced-motion: no-preference) and (forced-colors: none)");
      if (!motion.matches || unfoldObserver || frame.classList.contains("map-unfold")) return;
      const bounds = frame.getBoundingClientRect();
      if (bounds.top < window.innerHeight && bounds.bottom > 0) {
        frame.classList.add("map-unfold");
        return;
      }
      unfoldObserver = new IntersectionObserver((entries) => {
        if (!unfoldObserver || !entries.some((entry) => entry.isIntersecting)) return;
        unfoldObserver.disconnect();
        unfoldObserver = null;
        if (motion.matches) frame.classList.add("map-unfold");
      });
      unfoldObserver.observe(frame);
    }

    function mapArea(target) {
      return target?.hasAttribute("data-map-area") ? workspace.map.areas[Number(target.dataset.mapArea)] : null;
    }

    function mapTargetId(target) {
      return mapArea(target)?.articleId ?? target.dataset.mapPin;
    }

    function targetVisible(target) {
      return mapArea(target) ? !target.hasAttribute("data-area-hidden") : visiblePins.has(target);
    }

    function previewTarget(target) {
      return target.closest(labels ? "[data-map-pin], [data-map-area]" :
        "[data-map-pin], [data-area-layer=water], [data-area-layer=feature]");
    }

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
      /* @mistmere */ const fixedCard = mistmere && card.hasAttribute("data-map-lore-card");
      /* @mistmere */ if (fixedCard && frame.classList.contains("map-unfold") && getComputedStyle(frame).transform !== "none") {
      /* @mistmere */   card.hidden = true;
      /* @mistmere */   return;
      /* @mistmere */ }
      const viewport = document.documentElement;
      const sticky = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
      const zoomed = camera.viewport.hasAttribute("data-map-zoomed");
      const bounds = (zoomed ? camera.viewport : frame).getBoundingClientRect();
      const label = anchor.matches("[data-map-area-label]");
      const anchorRect = anchor.getBoundingClientRect();
      /* @mistmere */ if (mistmere && anchor.matches("[data-map-pin]")) {
      /* @mistmere */   const { x, y, width, height } = mistmere.bounds(anchor);
      /* @mistmere */   Object.assign(anchorRect, { x, y, width, height });
      /* @mistmere */ }
      const xCenter = Math.max(bounds.left, Math.min(bounds.right, (anchorRect.left + anchorRect.right) / 2));
      const yCenter = Math.max(bounds.top, Math.min(bounds.bottom, (anchorRect.top + anchorRect.bottom) / 2));
      const pinRect = mapArea(anchor) && !label ? { left: xCenter, right: xCenter, top: yCenter, bottom: yCenter, width: 0 } : anchorRect;
      const stageRect = stage.getBoundingClientRect();
      const gap = 6;
      const isChooser = card.hasAttribute("data-map-cluster-chooser");
      const keepPinClear = Boolean(label) || anchor.matches(":focus-visible") || card.contains(document.activeElement);
      const floatOutsideFrame = !zoomed && (isChooser || keepPinClear);
      // The panel's layout edge is final even while its entrance animation is running.
      const panelRight = drawer && !pane.hidden && !isChooser
        ? pane.offsetParent.getBoundingClientRect().left + pane.offsetLeft + pane.offsetWidth : 0;
      const left = Math.max(bounds.left + gap, panelRight + gap, gap);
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
      /* @mistmere */ if (fixedCard) {
      /* @mistmere */   const position = WikiMistmereViewer.positionPreview(card, pinRect, { left, right, top, bottom, gap });
      /* @mistmere */   if (!position) { card.hidden = true; return; }
      /* @mistmere */   const containingBlock = card.offsetParent;
      /* @mistmere */   const origin = containingBlock?.getBoundingClientRect();
      /* @mistmere */   card.style.left = `${position.x - (origin ? origin.left + containingBlock.clientLeft - containingBlock.scrollLeft : 0)}px`;
      /* @mistmere */   card.style.top = `${position.y - (origin ? origin.top + containingBlock.clientTop - containingBlock.scrollTop : 0)}px`;
      /* @mistmere */   return;
      /* @mistmere */ }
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
      /* @mistmere */ if (mistmere) { queueMistmereLabels(); return; }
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
        trigger.className = `map-pin map-cluster-trigger${labels ? " map-named-pin map-coordinate-label map-cluster-label" : ""}`;
        trigger.dataset.mapCluster = "";
        if (labels) {
          trigger.dataset.mapClusterPinIndex = original.dataset.mapPinIndex;
          if (original.dataset.pinKind) trigger.dataset.pinKind = original.dataset.pinKind;
        }
        trigger.style.cssText = markerStyle(point.x, point.y);
        const near = articles.get(original.dataset.mapPin).title;
        trigger.setAttribute("aria-label", `Choose among ${group.length} overlapping map pins near ${near}`);
        trigger.setAttribute("aria-expanded", "false");
        if (labels) trigger.innerHTML = `<span class="map-cluster-label-near">${html(near)}</span> <span class="map-cluster-label-count">+${group.length - 1}</span>`;
        else trigger.innerHTML = `<span class="map-pin-number" aria-hidden="true">+${group.length}</span>`;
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
      const selectedWasVisible = selected && targetVisible(selected);
      /* @mistmere */ if (mistmere) {
      /* @mistmere */   drawMistmereLabels();
      /* @mistmere */   if (selected) updateSelectedPreview(!selectedWasVisible && targetVisible(selected));
      /* @mistmere */   updateResultAvailability();
      /* @mistmere */   queuePosition();
      /* @mistmere */   return;
      /* @mistmere */ }
      for (const pin of pins) {
        pin.toggleAttribute("data-map-tier-hidden", (PIN_ZOOM[pin.dataset.pinKind] ?? 100) > camera.zoom);
      }
      visiblePins = new Set([...matchingPins].filter((pin) => !pin.hasAttribute("data-map-tier-hidden")));
      if (active && !targetVisible(active.pin)) dismiss();
      refreshClusters();
      if (selected) updateSelectedPreview(!selectedWasVisible && targetVisible(selected));
      queueLabels();
      if (resetPinFilters) updateResultAvailability();
      queuePosition();
    }

    function markFadingPins(zoom) {
      /* @mistmere */ if (mistmere) return;
      for (const pin of pins) {
        const exits = !pin.hidden && (PIN_ZOOM[pin.dataset.pinKind] ?? 100) > zoom;
        pin.toggleAttribute("data-map-zoom-exit", exits);
        pin.inert = exits && document.activeElement !== pin;
      }
    }

    function settleLabels() {
      geometryChanged();
      markFadingPins(Infinity);
    }

    function readFilters() {
      return {
        query: search?.value ?? "",
        category: categoryFilter?.value ?? "all",
        layers: layers.filter((layer) => layer.checked).map((layer) => layer.value),
        areaLayers: areaLayers.filter((layer) => layer.checked).map((layer) => layer.value),
        /* @mistmere */ ...(mistmere ? { camera: camera.save(), listOpen: mistmere.listed.open } : {}),
        ...(drawer ? { drawerOpen: drawer.open } : {}),
      };
    }

    function restoreFilters(filters) {
      restoredAreaLayerState = Boolean(filters?.areaLayers);
      if (!filters) return;
      if (drawer) drawer.open = Boolean(filters.drawerOpen);
      if (search) search.value = filters.query;
      if (categoryFilter) categoryFilter.value = filters.category;
      for (const layer of layers) layer.checked = filters.layers.includes(layer.value);
      if (filters.areaLayers) {
        for (const layer of areaLayers) layer.checked = filters.areaLayers.includes(layer.value);
      }
      if (search) applyFilters();
      /* @mistmere */ if (mistmere && filters.camera) {
      /* @mistmere */   camera.restore(filters.camera);
      /* @mistmere */   mistmere.listed.open = Boolean(filters.listOpen);
      /* @mistmere */   geometryChanged();
      /* @mistmere */ }
      applyAreaLayers();
    }

    function applyFilters() {
      const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const shownLayers = new Set(layers.filter((layer) => layer.checked).map((layer) => layer.value));
      const category = categoryFilter.value;
      const textMatches = availablePins.filter(({ words }) => terms.every((term) => words.includes(term)));
      const matches = textMatches.filter((entry) => shownLayers.has(entry.category) && (category === "all" || category === entry.category));
      matchingPins = new Set(matches.map(({ pin }) => pin));
      /* @mistmere */ if (mistmere && !terms.length) {
      /* @mistmere */   shownMatches = [];
      /* @mistmere */   results.hidden = true;
      /* @mistmere */   resetPinFilters.parentElement.hidden = true;
      /* @mistmere */   geometryChanged();
      /* @mistmere */   return;
      /* @mistmere */ }

      const filtering = Boolean(terms.length || category !== "all" || shownLayers.size !== layers.length);
      const resultMatches = resetPinFilters && terms.length ? textMatches : matches;
      shownMatches = filtering ? [...resultMatches].sort((a, b) => a.article.title.localeCompare(b.article.title)) : [];
      results.hidden = !shownMatches.length;
      if (resetPinFilters) {
        resetPinFilters.parentElement.hidden = !filtering;
      } else {
        resultStatus.textContent = !filtering ? "" : matches.length
          ? `${matches.length} matching ${matches.length === 1 ? "pin" : "pins"}` : "No matching pins.";
      }
      const countsByArticle = new Map();
      for (const { article } of shownMatches) {
        countsByArticle.set(article.id, (countsByArticle.get(article.id) ?? 0) + 1);
      }
      results.innerHTML = shownMatches.map(({ article, pin }) => {
        const index = pin.dataset.mapPinIndex;
        const number = countsByArticle.get(article.id) > 1 ? ` (pin ${Number(index) + 1})` : "";
        const statusId = `map-result-note-${index}`;
        return `<li><a href="${html(pin.getAttribute("href"))}"${resetPinFilters
          ? ` data-map-result-pin="${index}" aria-describedby="${statusId}"` : ""}>${html(article.title)}${number}</a>${resetPinFilters
          ? `<small class="map-result-note muted" id="${statusId}" hidden></small>` : ""}</li>`;
      }).join("");
      geometryChanged();
    }

    function updateResultAvailability() {
      if (resetPinFilters.parentElement.hidden) {
        if (resultStatus.textContent) resultStatus.textContent = "";
        return;
      }
      const { category, layers: showing } = readFilters();
      let hiddenCount = 0;
      shownMatches.forEach(({ pin, category: pinCategory }, index) => {
        const reasons = [];
        /* @mistmere */ if (!mistmere) {
        if (category !== "all" && category !== pinCategory) reasons.push("Outside the selected category");
        if (!showing.includes(pinCategory)) {
          const name = LAYER_LABELS.get(pinCategory) ?? WikiCodex.categories.find(({ id }) => id === pinCategory)?.label ?? "Pin";
          reasons.push(`${name} layer is off`);
        }
        const zoom = PIN_ZOOM[pin.dataset.pinKind] ?? 100;
        if (zoom > camera.zoom) reasons.push(`Shown from ${zoom}% zoom`);
        /* @mistmere */ } else {
        /* @mistmere */   if (!showing.includes(pinCategory)) reasons.push(`${({ natural: "Natural features", ward: "Wards", settlement: "Settlements" })[pinCategory]} layer is off`);
        /* @mistmere */   if (mistmere.revealZoom(pin, camera) !== camera.zoom) reasons.push("Shown at a different zoom level");
        /* @mistmere */ }
        if (reasons.length) hiddenCount += 1;
        const note = results.children[index].querySelector(".map-result-note");
        const text = reasons.join(". ");
        if (note.textContent !== text) note.textContent = text;
        note.hidden = !text;
      });
      const count = shownMatches.length;
      let message = search.value.trim() ? "No matching pins. Try another name or reset the pin filters."
        : "No pins match these filters. Reset the pin filters to broaden the results.";
      if (count) {
        message = `${count} matching ${count === 1 ? "pin" : "pins"}.`;
        if (hiddenCount) message += ` ${hiddenCount} hidden by filters or zoom. Choose a match to reveal it.`;
      }
      /* @mistmere */ if (mistmere) message = count
      /* @mistmere */   ? `${count} matching map ${count === 1 ? "name" : "names"}.${hiddenCount ? " Choose a match to reveal it." : ""}`
      /* @mistmere */   : "No matching map names. Try another name.";
      if (resultStatus.textContent !== message) resultStatus.textContent = message;
    }

    function resetSearchFilters() {
      search.value = "";
      categoryFilter.value = "all";
      for (const layer of layers) layer.checked = true;
      /* @mistmere */ mistmere?.resetLayers();
      search.focus({ preventScroll: true });
      applyFilters();
    }

    function revealResult(pin) {
      const entry = availablePins.find((item) => item.pin === pin);
      if (!entry || matchingPins.has(pin)) return;
      if (categoryFilter.value !== "all") categoryFilter.value = entry.category;
      const layer = layers.find((control) => control.value === entry.category);
      if (layer) layer.checked = true;
      applyFilters();
    }

    function applyAreaLayers() {
      const selectedWasVisible = selected && targetVisible(selected);
      const shown = new Set(areaLayers.filter((layer) => layer.checked).map((layer) => layer.value));
      for (const area of areas) area.toggleAttribute("data-area-hidden", !shown.has(area.dataset.areaLayer));
      if (active && !targetVisible(active.pin)) dismiss();
      if (selected) updateSelectedPreview(!selectedWasVisible && targetVisible(selected));
      queueLabels();
    }

    function latch(state) {
      clearTimeout(state.latchTimer);
      state.card.dataset.state = "latched";
      state.card.querySelector("[data-map-lore-progress]").hidden = true;
    }

    function show(pin, keepOpen = false) {
      if (drawer && !pane.hidden && pin === selected) return;
      if (active?.pin === pin) {
        if (keepOpen) latch(active);
        queuePosition();
        return;
      }
      const article = articles.get(mapTargetId(pin));
      if (!article) return;
      const anchor = clusterForPin.get(pin) ?? pin;
      dismiss();

      const card = document.createElement("section");
      card.id = "map-lore-preview";
      card.className = "map-lore-card";
      /* @mistmere */ if (mistmere) card.style.position = "fixed";
      card.dataset.mapLoreCard = "";
      card.dataset.state = "pending";
      card.setAttribute("aria-labelledby", "map-lore-title");
      card.style.setProperty("--map-lore-dwell", `${dwell}ms`);
      card.innerHTML = renderPreviewCard(WikiArticle.summary(workspace, article), html);
      if (mapArea(pin)) stage.append(card);
      else anchor.insertAdjacentElement("afterend", card);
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
      const visible = targetVisible(selected);
      const note = pane.querySelector("[data-map-filter-note]");
      note.hidden = visible;
      if (!visible) {
        note.textContent = !mapArea(selected) && matchingPins.has(selected)
          ? "Zoom in to show this pin." : "This location is hidden by the current map filters.";
      }
      if (!reopen) return;
      /* @mistmere */ if (mistmere) return;
      if (visible) {
        if (!mapArea(selected)) {
          const marker = clusterForPin.get(selected) ?? selected;
          const label = marker.getBoundingClientRect();
          const viewport = camera.viewport.getBoundingClientRect();
          const alreadyVisible = label.right > viewport.left && label.left < viewport.right &&
            label.bottom > viewport.top && label.top < viewport.bottom;
          if (!drawer || !alreadyVisible) camera.reveal(workspace.map.pins[Number(selected.dataset.mapPinIndex)]);
        }
        if (!drawer) show(selected, true);
      } else if (!drawer || active?.pin === selected) {
        dismiss();
      }
    }

    function select(location, index, focus = false) {
      closeChooser();
      const matching = pins.filter((pin) => pin.dataset.mapPin === location);
      const areaRequest = AREA_LINK.exec(index ?? "");
      const matchingAreas = areas.filter((area) => mapArea(area).articleId === location);
      const pin = matchingAreas.find((area) => area.dataset.mapArea === areaRequest?.[1])
        ?? matching.find((entry) => entry.dataset.mapPinIndex === String(index)) ?? matching[0] ?? matchingAreas[0];
      /* @mistmere */ const revealSelection = mistmere && pin && !restoredAreaLayerState &&
      /* @mistmere */   (pendingReveal === pin.dataset.mapPinIndex || !targetVisible(pin));
      if (pendingReveal !== null && pendingReveal === pin?.dataset.mapPinIndex) {
        pendingReveal = null;
        if (drawer) drawer.open = false;
        revealResult(pin);
      }
      /* @mistmere */ if (mistmere && pin && !restoredAreaLayerState) revealResult(pin);
      if (mapArea(pin) && !restoredAreaLayerState && !targetVisible(pin)) {
        const layer = areaLayers.find((control) => control.value === pin.dataset.areaLayer);
        if (layer) layer.checked = true;
        applyAreaLayers();
      }
      if (pin !== selected) {
        // Reflow can move an unrelated target underneath a stationary pointer.
        keepSelectionWhileStill = Boolean(labels && pointerPosition);
        selected?.removeAttribute("aria-current");
        selected = pin;
        pane.hidden = !pin;
        if (pin) {
          if (drawer && active?.pin === pin) dismiss();
          pin.setAttribute("aria-current", "location");
          const article = articles.get(mapTargetId(pin));
          const marker = mapArea(pin) ? `area-${pin.dataset.mapArea}` : pin.dataset.mapPinIndex;
          pane.innerHTML = renderDetailPane(
            WikiArticle.summary(workspace, article), article.id, marker, html,
          );
        } else {
          pane.replaceChildren();
        }
      }
      if (pin && matchingPins.has(pin)) {
        /* @mistmere */ if (revealSelection) {
        /* @mistmere */   const target = mistmere.revealZoom(pin, camera);
        /* @mistmere */   if (target !== camera.zoom) camera.zoomTo(target);
        /* @mistmere */   camera.revealBesideDetails(() => { drawMistmereLabels(); return mistmere.bounds(pin); }, pane.offsetWidth);
        /* @mistmere */ }
        const required = PIN_ZOOM[pin.dataset.pinKind] ?? 100;
        if (required > camera.zoom) camera.zoomTo(required);
      }
      geometryChanged();
      markSelectedCluster();
      if (!pin) {
        if (!drawer) dismiss();
        if (focus) view.focus({ preventScroll: true });
        return;
      }
      updateSelectedPreview(true);
      if (focus) {
        const title = pane.querySelector("[data-map-detail-title]");
        title.focus({ preventScroll: true });
        if (drawer) return;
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
      /* @mistmere */ if (keepHoverWhileZooming && stationaryPointer(event)) return;
      trackPointer(event);
      if (keepSelectionWhileStill) return;
      const pin = previewTarget(event.target);
      if (pin && !chooser) show(pin);
      if (!active || !contains(active, event.target)) return;
      active.pointerInside = true;
      enterPreview(active);
    }

    function pointerOut(event) {
      if (event.pointerType === "touch" || !active || !contains(active, event.target)
        || contains(active, event.relatedTarget)) return;
      /* @mistmere */ if (keepHoverWhileZooming && stationaryPointer(event)) return;
      active.pointerInside = false;
      scheduleDismiss(active);
    }

    function focusIn(event) {
      queueLabels();
      const pin = previewTarget(event.target);
      /* @mistmere */ if (mistmere && pin && !touchFocus && pin.matches(":focus-visible")) {
      /* @mistmere */   camera.reveal(workspace.map.pins[Number(pin.dataset.mapPinIndex)]);
      /* @mistmere */   drawMistmereLabels();
      /* @mistmere */ }
      // On touch, a preview opened by focus can intercept the tap's pending click.
      if (pin && !touchFocus && !restoringFocus && !chooser) show(pin);
      if (active && contains(active, event.target)) enterPreview(active);
    }

    function focusOut(event) {
      queueLabels();
      if (active && contains(active, event.target) && !contains(active, event.relatedTarget)) {
        scheduleDismiss(active);
      }
    }

    function click(event) {
      /* @mistmere */ if (event.target.closest("[data-mistmere-full-map]")) { camera.zoomTo(100); geometryChanged(); return; }
      const resultLink = event.target.closest("[data-map-result-pin]");
      if (resultLink && event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        pendingReveal = resultLink.dataset.mapResultPin;
        // The route handler records the old filters before select() reveals this match.
        setTimeout(() => { pendingReveal = null; }, 0);
      }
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
      touchFocus = false;
      if (event.key !== "Escape") return;
      if (drawer?.open && drawer.contains(event.target)) {
        event.preventDefault();
        drawer.open = false;
        drawer.querySelector("summary").focus({ preventScroll: true });
        return;
      }
      if (chooser) {
        if (chooser.panel.contains(event.target)) event.preventDefault();
        closeChooser(true);
        return;
      }
      if (!active) return;
      if (contains(active, event.target)) event.preventDefault();
      dismiss(true);
    }

    function pointerDown(event) {
      touchFocus = event.pointerType === "touch";
      trackPointer(event);
    }

    function trackPointer(event) {
      if (!labels || event.pointerType === "touch") return;
      const { clientX: x, clientY: y } = event;
      if (pointerPosition?.x === x && pointerPosition?.y === y) return;
      pointerPosition = { x, y };
      /* @mistmere */ keepHoverWhileZooming = false;
      keepSelectionWhileStill = false;
    }
    /* @mistmere */ function stationaryPointer(event) {
    /* @mistmere */   return pointerPosition?.x === event.clientX && pointerPosition?.y === event.clientY;
    /* @mistmere */ }

    function pointerMove(event) {
      const held = keepSelectionWhileStill;
      /* @mistmere */ const heldHover = keepHoverWhileZooming;
      trackPointer(event);
      /* @mistmere */ if (heldHover && !keepHoverWhileZooming) {
      /* @mistmere */   if (active && !contains(active, event.target)) { active.pointerInside = false; scheduleDismiss(active); }
      /* @mistmere */   if (view.contains(event.target)) pointerOver(event);
      /* @mistmere */   return;
      /* @mistmere */ }
      if (held && !keepSelectionWhileStill && view.contains(event.target)) pointerOver(event);
    }

    view.addEventListener("pointerdown", pointerDown);
    view.addEventListener("pointerover", pointerOver);
    view.addEventListener("pointerout", pointerOut);
    view.addEventListener("focusin", focusIn);
    view.addEventListener("focusout", focusOut);
    view.addEventListener("click", click);
    view.addEventListener("load", geometryChanged, true);
    /* @mistmere */ if (mistmere) {
    /* @mistmere */   frame.addEventListener("animationend", queuePosition);
    /* @mistmere */   frame.addEventListener("animationcancel", queuePosition);
    /* @mistmere */ }
    search?.addEventListener("input", applyFilters);
    categoryFilter?.addEventListener("change", applyFilters);
    resetPinFilters?.addEventListener("click", resetSearchFilters);
    for (const layer of layers) layer.addEventListener("change", applyFilters);
    for (const layer of areaLayers) layer.addEventListener("change", applyAreaLayers);
    document.addEventListener("keydown", keydown);
    if (labels) window.addEventListener("pointermove", pointerMove, { passive: true });
    window.addEventListener("resize", geometryChanged);
    window.addEventListener("scroll", queuePosition, { passive: true });
    const geometry = new ResizeObserver(() => {
      if (!camera.easing) geometryChanged();
    });
    geometry.observe(stage);
    applyAreaLayers();
    /* @mistmere */ if (mistmere) applyFilters();
    geometryChanged();

    function dispose() {
      unfoldObserver?.disconnect();
      unfoldObserver = null;
      closeChooser();
      dismiss();
      cancelAnimationFrame(resizeFrame);
      cancelAnimationFrame(labelsFrame);
      geometry.disconnect();
      camera.dispose();
      /* @mistmere */ mistmere?.destroy();
      search?.removeEventListener("input", applyFilters);
      categoryFilter?.removeEventListener("change", applyFilters);
      resetPinFilters?.removeEventListener("click", resetSearchFilters);
      for (const layer of layers) layer.removeEventListener("change", applyFilters);
      for (const layer of areaLayers) layer.removeEventListener("change", applyAreaLayers);
      for (const trigger of clusterEntries.keys()) trigger.remove();
      for (const pin of pins) pin.hidden = false;
      selected?.removeAttribute("aria-current");
      view.removeEventListener("pointerdown", pointerDown);
      view.removeEventListener("pointerover", pointerOver);
      view.removeEventListener("pointerout", pointerOut);
      view.removeEventListener("focusin", focusIn);
      view.removeEventListener("focusout", focusOut);
      view.removeEventListener("click", click);
      view.removeEventListener("load", geometryChanged, true);
      /* @mistmere */ if (mistmere) {
      /* @mistmere */   frame.removeEventListener("animationend", queuePosition);
      /* @mistmere */   frame.removeEventListener("animationcancel", queuePosition);
      /* @mistmere */ }
      document.removeEventListener("keydown", keydown);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("resize", geometryChanged);
      window.removeEventListener("scroll", queuePosition);
    }

    return { select, dispose, readFilters, restoreFilters, unfold };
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
          <p id="map-upload-hint" class="muted">PNG, JPEG, or WebP up to 3 MB. Replacing the image keeps pin and area coordinates. Review placement before applying changes.</p>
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
          <div class="form-row">
            <label for="map-pin-kind">Pin size</label>
            <select id="map-pin-kind">
              <option value="">Standard, visible at every zoom</option>
              ${Object.keys(PIN_ZOOM).map((kind) => `<option value="${kind}">${pinKindLabel(kind)}</option>`).join("")}
            </select>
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
    const kindPicker = form.querySelector("#map-pin-kind");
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
    for (const field of [horizontal, vertical, articlePicker, kindPicker]) {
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
      const kind = kindPicker.value;
      draft.pins.push({ articleId: articlePicker.value, ...point, ...(kind ? { kind } : {}) });
      horizontal.value = "";
      vertical.value = "";
      articlePicker.value = "";
      kindPicker.value = "";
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

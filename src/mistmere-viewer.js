const WikiMistmereViewer = (() => {
  const masterWidth = 1824;
  const hitOpacity = .1;
  const maximumZoom = 1800;
  const previewSlots = new WeakMap();

  function positionPreview(card, label, { left, right, top, bottom, gap }) {
    const room = {
      right: right - label.right - gap,
      left: label.left - left - gap,
      below: bottom - label.bottom - gap,
      above: label.top - top - gap,
    };
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const previous = previewSlots.get(card);
    const horizontal = (side) => side === "right" || side === "left";
    const fits = (side) => horizontal(side)
      ? room[side] >= Math.max(32, width - 16)
      : room[side] >= Math.min(48, height);
    // Retain the open side through small changes in letter width and room at the edge.
    let side = previous && fits(previous.side) ? previous.side :
      ["right", "left"].find((side) => room[side] >= width);
    side ??= room.below >= height || room.below >= room.above ? "below" : "above";
    if (room[side] < 32) return null;

    const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
    if (horizontal(side)) {
      const reserve = room[side] < width + 16 ? 8 : 0;
      const widthLimit = Math.min(width, previous?.side === side ? previous.widthLimit : room[side] - reserve);
      card.style.maxWidth = `${Math.min(room[side], widthLimit)}px`;
      previewSlots.set(card, { side, widthLimit });
      return {
        x: side === "right" ? label.right + gap : label.left - gap - card.offsetWidth,
        y: clamp(label.top, top, bottom - card.offsetHeight),
      };
    }
    card.style.maxHeight = `${room[side]}px`;
    previewSlots.set(card, { side });
    return {
      x: clamp(label.left + (label.width - width) / 2, left, right - width),
      y: side === "below" ? label.bottom + gap : label.top - gap - card.offsetHeight,
    };
  }

  function renderBrowser(workspace, html, mapHref) {
    const articles = new Map(workspace.articles.map((article) => [article.id, article]));
    const locations = workspace.map.pins.map(({ articleId }, index) => ({ article: articles.get(articleId), index }))
      .filter(({ article }) => article)
      .sort((left, right) => left.article.title.localeCompare(right.article.title));
    return `<div class="map-browser mistmere-map-browser" data-mistmere-controls>
      <label class="mistmere-map-search">Search map names<input type="search" data-map-search></label>
      <select data-map-category hidden aria-hidden="true"><option value="all">All categories</option></select>
      <fieldset class="map-layers mistmere-map-layers">
        <legend>Map layers</legend>
        <label><input type="radio" name="mistmere-map-layer" data-map-layer value="natural" checked>Natural features</label>
        <label><input type="radio" name="mistmere-map-layer" data-map-layer value="ward">Wards</label>
        <label><input type="checkbox" data-map-layer value="settlement" checked>Settlements</label>
        <input type="checkbox" data-map-layer value="physical" checked hidden aria-hidden="true">
      </fieldset>
      <button type="button" class="secondary" data-mistmere-full-map>Full map</button>
      <div class="map-results-feedback" hidden>
        <p class="muted" role="status" data-map-results-status></p>
        <button type="button" class="secondary map-pin-filter-reset" data-map-pin-filter-reset>Reset map filters</button>
      </div>
      <ul class="link-list map-pin-results" aria-label="Matching map names" data-map-results hidden></ul>
      <details class="mistmere-map-list" data-mistmere-map-list>
        <summary>All mapped places</summary>
        <ul class="link-list" aria-label="Mapped places">${locations.map(({ article, index }) =>
          `<li><a href="${html(mapHref(article.id, index))}" data-map-result-pin="${index}">${html(article.title)}</a></li>`,
        ).join("")}</ul>
      </details>
    </div>`;
  }

  function mount(stage, workspace, pins, drawer) {
    const menu = drawer.querySelector(":scope > summary");
    menu.title = "Map filters";
    menu.setAttribute("aria-label", menu.title);
    menu.innerHTML = `<svg width="24" height="12" viewBox="0 0 24 12" fill="currentColor" aria-hidden="true">
      <circle cx="4" cy="6" r="2.25"/><circle cx="12" cy="6" r="2.25"/><circle cx="20" cy="6" r="2.25"/>
    </svg>`;
    const layerControl = (layer) => drawer.querySelector(`[data-map-layer][value="${layer}"]`);
    const labels = WikiMistmereLabels.create(stage, { pins, workspace });
    const layer = (pin) => WikiMistmereLabels.layer(pin);
    const listed = drawer.querySelector("[data-mistmere-map-list]");
    const describe = (zoom) => ({ scale: stage.clientWidth / masterWidth, zoom });

    function draw(camera, selected, matchingPins) {
      const view = describe(camera.displayScale);
      const focused = document.activeElement;
      labels.draw(view, {
        layer: layerControl("ward").checked ? "ward" : "natural",
        settlements: layerControl("settlement").checked,
        selectedId: selected?.dataset.mapPin,
        focusedId: focused?.dataset.mapPin,
      });
      const visible = new Set();
      for (const pin of pins) {
        const matches = matchingPins.has(pin);
        const pinned = pin === selected || pin === focused;
        const opacity = matches ? labels.opacity(pin, view) : 0;
        const accessible = matches && (pinned || opacity >= hitOpacity);
        pin.hidden = !matches || (!pinned && opacity <= 0);
        pin.inert = !accessible;
        if (accessible) visible.add(pin);
      }
      return visible;
    }

    function revealZoom(pin, camera) {
      const fit = describe(camera.displayScale).scale / camera.displayScale;
      const showAt = (zoom) => labels.opacity(pin, { scale: fit * zoom / 100, zoom: zoom / 100 }) >= .3;
      if (showAt(camera.zoom)) return camera.zoom;
      for (let zoom = 100; zoom <= maximumZoom; zoom += 5) {
        if (showAt(zoom)) return zoom;
      }
      return camera.zoom;
    }

    function resetLayers() {
      layerControl("natural").checked = true;
      layerControl("settlement").checked = true;
    }

    return { draw, revealZoom, resetLayers, layer, layerControl, listed, bounds: labels.bounds, destroy: labels.destroy };
  }

  return { renderBrowser, mount, maximumZoom, positionPreview, renderStyleKey: () => WikiMistmereLabels.renderStyleKey(),
    layer: (pin) => WikiMistmereLabels.layer(pin) };
})();

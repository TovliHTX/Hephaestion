const WikiMistmereViewer = (() => {
  const masterWidth = 1824;
  const hitOpacity = .1;
  const maximumZoom = 1800;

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

  return { renderBrowser, mount, maximumZoom, renderStyleKey: () => WikiMistmereLabels.renderStyleKey(),
    layer: (pin) => WikiMistmereLabels.layer(pin) };
})();

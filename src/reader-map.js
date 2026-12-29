const WikiAlerionMap = (() => {
  function unmarked(map) {
    return map && !map.pins.length && !map.areas?.length;
  }

  function removeEmptyFilters(view, workspace) {
    if (unmarked(workspace.map)) view.querySelector("[data-map-filter-drawer]")?.remove();
  }

  function showUnmarkedPreview(view, workspace) {
    const map = workspace.map;
    if (!unmarked(map)) return;
    const miniature = view.querySelector('.article-mini-map[href="#map"]');
    const placeholder = miniature?.querySelector(".map-placeholder");
    if (!placeholder) return;

    const frame = document.createElement("div");
    frame.className = "map-frame";
    const image = document.createElement("img");
    image.className = "map-image";
    image.alt = map.alt || `Map of ${workspace.title}`;
    image.src = map.image;
    frame.append(image);
    miniature.firstElementChild.textContent = "Map";
    placeholder.replaceWith(frame);
  }

  return { removeEmptyFilters, showUnmarkedPreview };
})();

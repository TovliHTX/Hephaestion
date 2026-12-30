const WikiMistmereLabels = (() => {
  const svgNamespace = "http://www.w3.org/2000/svg";
  const categories = [
    ["settlement", "Settlements"], ["water", "Waterways"], ["mountain", "Mountains"],
    ["landmark", "Cliffs and landmarks"], ["region", "Natural regions"], ["wetland", "Wetlands"],
    ["forest", "Forests"], ["ward", "Wards"],
  ];
  let mountNumber = 0;

  function articleId(pinOrId) {
    return typeof pinOrId === "string" ? pinOrId : pinOrId?.dataset.mapPin;
  }

  function layer(pinOrId) {
    return WikiMistmereMapData.labels[articleId(pinOrId)]?.layer;
  }

  function element(tag, attributes = {}) {
    const node = document.createElementNS(svgNamespace, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function fade(value, [start, full]) {
    const t = Math.max(0, Math.min(1, (value - start) / (full - start)));
    return t * t * (3 - 2 * t);
  }

  function screenSize(label, limit, { scale, zoom }) {
    const base = label.size * (.61 + .45 * scale / (scale + .60));
    const overview = label.overviewSize;
    const ratio = overview
      ? overview.min + (overview.max - overview.min) * fade(zoom, overview.zoom)
      : 1;
    return Math.min(base, limit * scale) * ratio;
  }

  function opacityFor(label, limit, { scale, zoom }, size) {
    const reveal = label.fadeIn ? fade(scale, label.fadeIn) : 1;
    const regional = label.afterOverview ? Math.min(reveal, fade(zoom, [1.06, 1.6])) : reveal;
    const handoff = label.fadeOut ? 1 - fade(scale, label.fadeOut) : 1;
    const fit = Number.isFinite(limit) ? fade(size, [6.5, 9.5]) : 1;
    return regional * handoff * fit;
  }

  function layerIsActive(label, mode, settlements) {
    if (label.layer === "physical") return true;
    if (label.layer === "settlement") return settlements;
    return label.layer === mode;
  }

  function renderStyleKey() {
    const examples = categories.map(([ink, title]) =>
      `<li class="mistmere-lettering" data-ink="${ink}">${title}</li>`).join("");
    return `<details class="mistmere-label-styles">
      <summary>Label styles</summary>
      <ul class="mistmere-label-style-samples">${examples}</ul>
    </details>`;
  }

  function create(stage, { pins, workspace }) {
    const { frame, placements, labels } = WikiMistmereMapData;
    const points = new Map(placements.map((point) => [point.articleId, point]));
    const articles = new Map(workspace.articles.map((article) => [article.id, article.title]));
    const measurement = document.createElement("canvas").getContext("2d");
    const prefix = `mistmere-guide-${++mountNumber}-`;
    const guides = element("defs");
    const guideSvg = element("svg", { class: "mistmere-label-guides", "aria-hidden": "true" });
    guideSvg.append(guides);
    stage.append(guideSvg);
    stage.setAttribute("data-mistmere-label-stage", "");

    const entries = new Map();
    for (const pin of pins) {
      const id = articleId(pin);
      const point = points.get(id);
      const label = labels[id];
      if (!point || !label) continue;

      const title = articles.get(id) ?? pin.textContent.trim();
      const originalText = pin.textContent;
      const svg = element("svg", {
        class: "mistmere-reader-svg", "aria-hidden": "true", focusable: "false",
        viewBox: `0 0 ${frame.width} ${frame.height}`, preserveAspectRatio: "none",
      });
      const exact = element("g", { class: "mistmere-map-anchor", visibility: "hidden" });
      const shape = label.layer === "settlement" ? ["circle", { r: 7 }]
        : ["rect", { x: -5.2, y: -5.2, width: 10.4, height: 10.4, rx: 1, transform: "rotate(45)" }];
      exact.append(element(shape[0], { ...shape[1], class: "mistmere-map-anchor-edge" }),
        element(shape[0], { ...shape[1], class: "mistmere-map-anchor-ring" }));
      const text = element("text", {
        class: "mistmere-map-name mistmere-lettering", "data-layer": label.layer, "data-ink": label.ink,
        "text-anchor": label.offset?.anchor ?? "middle", visibility: "hidden",
      });
      svg.append(exact, text);
      pin.classList.add("mistmere-reader-link");
      pin.replaceChildren(svg);

      let limit = Infinity;
      if (label.curve) {
        const path = element("path", { id: prefix + id, d: label.curve.d });
        guides.append(path);
        const textPath = element("textPath", { href: "#" + path.id, startOffset: label.curve.station });
        textPath.textContent = title;
        text.append(textPath);
        const font = getComputedStyle(text);
        measurement.font = `${font.fontStyle} ${font.fontWeight} 24px ${font.fontFamily}`;
        const inkWidth = measurement.measureText(title).width;
        const usableLength = 2 * Math.min(label.curve.station, path.getTotalLength() - label.curve.station) - 6;
        limit = .98 * 24 * usableLength / inkWidth;
      } else {
        text.setAttribute("x", point.x);
        text.setAttribute("y", point.y);
        text.setAttribute("dominant-baseline", "central");
        text.textContent = title;
      }
      entries.set(pin, { id, point, label, limit, exact, text, originalText, opacity: 0 });
    }

    function draw(camera, { layer: mode = "natural", settlements = true, selectedId, focusedId } = {}) {
      const { scale } = camera;
      if (!(scale > 0)) return;
      for (const entry of entries.values()) {
        const { id, point, label, limit, exact, text } = entry;
        const active = layerIsActive(label, mode, settlements);
        const size = screenSize(label, limit, camera);
        entry.opacity = active ? opacityFor(label, limit, camera, size) : 0;
        text.style.fontSize = `${size / scale}px`;
        text.style.strokeWidth = `${(size * .085 + .25) / scale}px`;
        text.style.opacity = String(entry.opacity);
        text.setAttribute("visibility", entry.opacity ? "visible" : "hidden");
        text.classList.toggle("mistmere-map-name-hit", entry.opacity >= .1);
        const offset = label.offset;
        if (offset) {
          const visibleScale = Math.min(1, offset.maxScale / scale);
          text.setAttribute("dx", offset.x * visibleScale);
          text.setAttribute("dy", offset.y * visibleScale);
        }
        const highlighted = active && (id === selectedId || id === focusedId);
        exact.setAttribute("visibility", highlighted ? "visible" : "hidden");
        if (highlighted) exact.setAttribute("transform", `translate(${point.x},${point.y}) scale(${1 / scale})`);
      }
    }

    function opacity(pin, camera) {
      const entry = entries.get(pin);
      if (!entry || !(camera.scale > 0)) return 0;
      const { label, limit } = entry;
      return opacityFor(label, limit, camera, screenSize(label, limit, camera));
    }

    function bounds(pin) {
      const entry = entries.get(pin);
      if (!entry) return pin.getBoundingClientRect();
      if (entry.opacity >= .1) {
        const box = entry.text.getBoundingClientRect();
        if (box.width && box.height) return box;
      }
      const box = stage.getBoundingClientRect();
      return new DOMRect(
        box.left + box.width * entry.point.x / frame.width,
        box.top + box.height * entry.point.y / frame.height,
        0, 0,
      );
    }

    function destroy() {
      for (const [pin, entry] of entries) {
        pin.classList.remove("mistmere-reader-link");
        pin.textContent = entry.originalText;
      }
      guideSvg.remove();
      stage.removeAttribute("data-mistmere-label-stage");
      entries.clear();
    }

    return { draw, opacity, bounds, destroy };
  }

  return { create, layer, renderStyleKey };
})();

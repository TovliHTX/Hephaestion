const WikiCapitalHome = (() => {
  const { painter, pixelGlyph, scenes } = WikiCapitalArt;
  const storageKey = "hephastion-capital-scene";
  const surveyAlt = "A 2400 by 1500 survey chart with a coastline and grid";
  const placement = {
    pella: ["#312122", 39, 62],
    mistmere: ["#152f31", 56, 77],
    valdris: ["#0f3439", 57, 69],
    karandrim: ["#21191d", 52, 73],
    miraleth: ["#392325", 48, 70],
    acadia: ["#282024", 53, 73],
    wraithtown: ["#211d2b", 54, 70],
    thornspire: ["#172532", 53, 70],
  };
  const iconHosts = [
    [".brand", "brand"], ["#widget-codex", "codex"], ["#widget-featured", "featured"],
    ["#widget-map", "map"], [".timeline-home h2", "time"], [".home-glance h2", "glance"],
  ];
  let active;
  let lastScene;

  function chooseScene() {
    let previous = lastScene;
    if (!previous) {
      try {
        previous = window.sessionStorage.getItem(storageKey);
      } catch {
        // An offline file can be opened with storage disabled.
      }
    }
    const choices = scenes.filter(({ key }) => key !== previous);
    const scene = choices[Math.floor(Math.random() * choices.length)];
    lastScene = scene.key;
    try {
      window.sessionStorage.setItem(storageKey, lastScene);
    } catch {
      // The current reader still remembers its last scene in memory.
    }
    return scene;
  }

  function refreshTheme() {
    if (!active) return;
    const style = getComputedStyle(document.documentElement);
    const tones = ["--accent-dark", "--accent-alt", "--foil"].map((token) => style.getPropertyValue(token).trim());
    for (const [key, image] of active.icons) image.src = pixelGlyph(key, tones);
  }

  function mount(view) {
    const hero = view.querySelector(".home-intro");
    if (active?.hero === hero) return;
    dispose();
    if (!hero) return;

    const brush = painter(576, 160);
    const context = brush.canvas.getContext("2d");
    if (!context) return;
    const scene = chooseScene();
    const plate = scene.render();
    const root = document.documentElement;
    const palette = "home-" + scene.key;
    const [caseColor, desktopFocal, mobileFocal] = placement[scene.key];
    root.dataset.palette = palette;
    hero.style.setProperty("--scene-case", caseColor);
    hero.style.setProperty("--focus-art", desktopFocal + "%");
    hero.style.setProperty("--mobile-art", mobileFocal + "%");
    brush.canvas.className = "study-scene";
    brush.canvas.setAttribute("aria-hidden", "true");
    context.imageSmoothingEnabled = false;

    const copy = document.createElement("div");
    copy.className = "study-hero-copy";
    copy.append(...hero.children);
    hero.append(brush.canvas, copy);

    const icons = [];
    for (const [selector, key] of iconHosts) {
      const host = key === "brand" ? document.querySelector(selector) : view.querySelector(selector);
      if (!host) continue;
      const image = document.createElement("img");
      image.alt = "";
      image.className = "study-glyph";
      host.prepend(image);
      icons.push([key, image]);
    }

    const chart = view.querySelector(".map-widget-link .map-stage > .map-image");
    const survey = chart?.alt === surveyAlt && chart.getAttribute("src")?.startsWith("data:image/png;")
      ? chart.parentElement
      : null;
    survey?.setAttribute("data-capital-survey", "");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const listeners = new AbortController();
    let frame = 0;
    let timer;

    function paint() {
      context.drawImage(plate, 0, 0);
      scene.animate(brush, frame / 12);
    }

    function stop() {
      clearInterval(timer);
      timer = undefined;
    }

    function updatePlayback() {
      if (reduced.matches || document.hidden) {
        stop();
      } else if (timer === undefined) {
        timer = setInterval(() => {
          frame = (frame + 1) % 96;
          paint();
        }, 1000 / 12);
      }
    }

    document.addEventListener("visibilitychange", updatePlayback, { signal: listeners.signal });
    reduced.addEventListener("change", updatePlayback, { signal: listeners.signal });

    function cleanup() {
      stop();
      listeners.abort();
      if (root.dataset.palette === palette) delete root.dataset.palette;
      hero.style.removeProperty("--scene-case");
      hero.style.removeProperty("--focus-art");
      hero.style.removeProperty("--mobile-art");
      survey?.removeAttribute("data-capital-survey");
      for (const [, image] of icons) image.remove();
      brush.canvas.remove();
      copy.replaceWith(...copy.children);
    }

    active = { hero, view, icons, stop, cleanup };
    paint();
    refreshTheme();
    updatePlayback();
  }

  function dispose() {
    if (!active) return;
    active.cleanup();
    active = undefined;
  }

  window.addEventListener("pagehide", () => active?.stop());
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || !active) return;
    const { view } = active;
    dispose();
    mount(view);
  });

  return { mount, dispose, refreshTheme };
})();

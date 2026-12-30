const WikiCapitalHome = (() => {
  const { pixelGlyph } = WikiCapitalArt;
  const iconHosts = [
    [".brand", "brand"], ["#widget-codex", "codex"], ["#widget-featured", "featured"],
    ["#widget-map", "map"], [".timeline-home h2", "time"], [".home-glance h2", "glance"],
  ];
  let active;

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

    const art = WikiMistmereHomeMotion.create(WikiMistmereHomeArtwork);
    if (!art) return;
    const { artwork, paint, loopSeconds = 8 } = art;
    const root = document.documentElement;
    const palette = "home-mistmere";
    const [caseColor, desktopFocal, mobileFocal] = ["#112a30", 74, 100];
    root.dataset.palette = palette;
    hero.style.setProperty("--scene-case", caseColor);
    hero.style.setProperty("--focus-art", desktopFocal + "%");
    hero.style.setProperty("--mobile-art", mobileFocal + "%");
    artwork.classList.add("study-scene");
    artwork.setAttribute("aria-hidden", "true");

    const copy = document.createElement("div");
    copy.className = "study-hero-copy";
    copy.append(...hero.children);
    hero.append(artwork, copy);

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

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const listeners = new AbortController();
    let frame = 0;
    let timer;

    function stop() {
      clearInterval(timer);
      timer = undefined;
    }

    function updatePlayback() {
      if (reduced.matches || document.hidden) {
        stop();
      } else if (timer === undefined) {
        timer = setInterval(() => {
          frame = (frame + 1) % (loopSeconds * 12);
          paint(frame / 12, false);
        }, 1000 / 12);
      }
    }

    function onMotionChange() {
      updatePlayback();
      if (artwork.classList.contains("mistmere-home-art")) paint(frame / 12, reduced.matches);
    }

    document.addEventListener("visibilitychange", updatePlayback, { signal: listeners.signal });
    reduced.addEventListener("change", onMotionChange, { signal: listeners.signal });

    function cleanup() {
      stop();
      listeners.abort();
      if (root.dataset.palette === palette) delete root.dataset.palette;
      hero.style.removeProperty("--scene-case");
      hero.style.removeProperty("--focus-art");
      hero.style.removeProperty("--mobile-art");
      for (const [, image] of icons) image.remove();
      artwork.remove();
      copy.replaceWith(...copy.children);
    }

    active = { hero, view, icons, stop, cleanup };
    paint(0, reduced.matches);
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

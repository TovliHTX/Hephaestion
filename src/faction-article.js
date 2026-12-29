const WikiFactionArticle = (() => {
  function dispose() {
    const root = document.documentElement;
    if (root.dataset.palette?.startsWith("article-")) delete root.dataset.palette;
  }

  function mount(view, article, factionKey) {
    if (!article || typeof WikiFactionArt === "undefined" || !Object.hasOwn(WikiFactionArt, factionKey)) return;
    const artwork = WikiFactionArt[factionKey];
    const layout = view.querySelector(".article-layout");
    const heading = layout?.querySelector(".article-heading");
    const title = heading?.querySelector("h1");
    const eyebrow = heading?.querySelector(".eyebrow");
    if (!title || !eyebrow) return;

    layout.classList.add("faction-article");
    document.documentElement.dataset.palette = "article-" + factionKey;

    const hero = document.createElement("div");
    hero.className = "faction-article-hero";
    const copy = document.createElement("div");
    copy.className = "faction-article-copy";
    eyebrow.textContent = [artwork.faction, eyebrow.textContent, "Sample"].join(" · ");
    copy.append(eyebrow, title);
    const summary = heading.querySelector(".article-summary");
    if (summary) copy.append(summary);

    const figure = document.createElement("figure");
    figure.className = "faction-article-art";
    const image = new Image(1728, 480);
    image.src = artwork.image;
    image.alt = artwork.alt;
    figure.append(image);
    hero.append(copy, figure);
    heading.append(hero);
    layout.querySelector(".article-mini-map:has(.map-placeholder)")?.remove();
  }

  return { mount, dispose };
})();

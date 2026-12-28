const WikiSearch = (() => {
  function normalize(value) {
    return String(value ?? "").normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function compare(left, right) {
    if (left === right) return 0;
    return left < right ? -1 : 1;
  }

  function nameMatches(name, term, prefixes) {
    if (name.includes(term)) return true;
    if (prefixes.length < 2) return false;
    const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
    return words.some((_, index) => prefixes.every((prefix, offset) => words[index + offset]?.startsWith(prefix)));
  }

  function findMatches(articles, query, typeId = "", { includeAliases = false } = {}) {
    const term = normalize(query);
    const prefixes = term.match(/[\p{L}\p{N}]+/gu) ?? [];
    const matches = [];

    for (const article of articles) {
      if (typeId && article.typeId !== typeId) continue;
      const title = normalize(article.title);
      if (nameMatches(title, term, prefixes)) {
        matches.push({ article, title, priority: title === term ? 0 : 1 });
      } else if (includeAliases) {
        const alias = article.aliases?.find((name) => nameMatches(normalize(name), term, prefixes));
        if (alias) matches.push({ article, title, priority: 2, alias });
      }
    }

    return matches.sort((left, right) =>
      left.priority - right.priority || compare(left.title, right.title) || compare(left.article.id, right.article.id),
    );
  }

  function rank(articles, query, typeId) {
    return findMatches(articles, query, typeId).map(({ article }) => article);
  }

  function snippet(text) {
    const limit = 180;
    const normalized = text.trim().replace(/\s+/gu, " ");
    const characters = Array.from(normalized);
    if (characters.length <= limit) return normalized;
    const preview = characters.slice(0, limit).join("");
    const space = preview.lastIndexOf(" ");
    return `${space >= limit * .8 ? preview.slice(0, space) : preview.trimEnd()}…`;
  }

  return { findMatches, rank, snippet };
})();

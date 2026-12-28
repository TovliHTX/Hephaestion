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

  function score(article, title, term, prefixes) {
    if (title === term) return 0;
    const aliases = (article.aliases ?? []).map(normalize);
    if (aliases.includes(term)) return 1;
    if (nameMatches(title, term, prefixes) || aliases.some((alias) => nameMatches(alias, term, prefixes))) return 2;
    if (normalize(article.summary).includes(term)) return 3;
    if (normalize(article.body).includes(term)) return 4;
    return Infinity;
  }

  function rank(articles, query, typeId = "") {
    const term = normalize(query);
    const prefixes = term.match(/[\p{L}\p{N}]+/gu) ?? [];
    const matches = [];

    for (const article of articles) {
      if (typeId && article.typeId !== typeId) continue;
      const title = normalize(article.title);
      const weight = term ? score(article, title, term, prefixes) : 0;
      if (Number.isFinite(weight)) matches.push({ article, title, weight });
    }

    return matches.sort((left, right) =>
      left.weight - right.weight || compare(left.title, right.title) || compare(left.article.id, right.article.id),
    ).map(({ article }) => article);
  }

  return { rank };
})();

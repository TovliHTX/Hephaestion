const WikiSearch = (() => {
  function normalize(value) {
    return String(value ?? "").normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function compare(left, right) {
    if (left === right) return 0;
    return left < right ? -1 : 1;
  }

  function titleMatches(title, term, prefixes) {
    if (title.includes(term)) return true;
    if (prefixes.length < 2) return false;
    const words = title.match(/[\p{L}\p{N}]+/gu) ?? [];
    return words.some((_, index) => prefixes.every((prefix, offset) => words[index + offset]?.startsWith(prefix)));
  }

  function rank(articles, query, typeId = "") {
    const term = normalize(query);
    const prefixes = term.match(/[\p{L}\p{N}]+/gu) ?? [];
    const matches = [];

    for (const article of articles) {
      if (typeId && article.typeId !== typeId) continue;
      const title = normalize(article.title);
      if (titleMatches(title, term, prefixes)) matches.push({ article, title, exact: title === term });
    }

    return matches.sort((left, right) =>
      Number(right.exact) - Number(left.exact) || compare(left.title, right.title) || compare(left.article.id, right.article.id),
    ).map(({ article }) => article);
  }

  return { rank };
})();

const WikiArticle = (() => {
  function content(body) {
    const sections = [];
    const usedIds = new Set();
    let section = null;
    let lines = [];
    let intro = "";

    function finishBlock() {
      const text = lines.join("\n");
      if (section) section.body = text;
      else intro = text;
      lines = [];
    }

    for (const line of body.split(/\r?\n/)) {
      const heading = /^(#{2,6})[ \t]+(.+)$/.exec(line);
      const title = heading?.[2].replace(/[ \t]+#+[ \t]*$/, "").trim();
      if (!title) {
        lines.push(line);
        continue;
      }

      finishBlock();
      const slug = title.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
      const base = `body-${Array.from(slug).slice(0, 80).join("") || "section"}`;
      let id = base;
      for (let suffix = 2; usedIds.has(id); suffix += 1) id = `${base}-${suffix}`;
      usedIds.add(id);
      section = { id, level: heading[1].length, title, body: "" };
      sections.push(section);
    }

    finishBlock();
    return { intro, sections };
  }

  function firstParagraph(body) {
    const { intro, sections } = content(body);
    const start = [intro, ...sections.map((section) => section.body)].find((text) => text.trim());
    return start?.trim().split(/\n[\t ]*\n/, 1)[0] ?? "";
  }

  function inlineText(text, titleFor, html) {
    const escape = html ?? String;
    let result = "";
    let end = 0;
    for (const match of WikiModel.inlineLinks(text)) {
      const [markup, id, label] = match;
      const title = titleFor(id);
      const caption = escape(label?.trim() || title || WikiModel.UNAVAILABLE_LINK);
      result += escape(text.slice(end, match.index));
      result += html && title ? `<a href="#article/${html(id)}">${caption}</a>` : caption;
      end = match.index + markup.length;
    }
    return result + escape(text.slice(end));
  }

  function summary(workspace, article) {
    const type = workspace.types.find((entry) => entry.id === article.typeId);
    const facts = type.fields.flatMap((field) => {
      const value = article.values[field.id];
      if (!value?.trim()) return [];
      const target = field.kind === "reference"
        ? workspace.articles.find((entry) => entry.id === value)
        : null;
      return [{ name: field.name, value: target?.title ?? value, articleId: target?.id ?? null }];
    });

    return {
      title: article.title,
      type: type.name,
      text: article.summary.trim() || inlineText(
        firstParagraph(article.body),
        (id) => workspace.articles.find((entry) => entry.id === id)?.title,
      ),
      aliases: [...article.aliases],
      facts,
    };
  }

  return { content, inlineText, summary };
})();

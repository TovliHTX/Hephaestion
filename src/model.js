const WikiModel = (() => {
  const SCHEMA_VERSION = 1;
  const MAX_NAME = 200;
  const MAX_MAP_BYTES = 3 * 1024 * 1024;
  const MAX_MAP_PINS = 150;
  const MAX_MAP_AREAS = 150;
  const MAP_PIN_KINDS = new Set(["capital", "city", "town", "village", "outpost"]);
  const MAP_AREA_LAYERS = new Set(["regional", "political", "water", "feature"]);
  const MAX_ARTICLE_MEDIA = 4;
  const MAX_MEDIA_BYTES = 2 * 1024 * 1024;
  const MAX_WORKSPACE_MEDIA_BYTES = 10 * 1024 * 1024;
  const DEFAULT_APPEARANCE = { introduction: "", theme: "paper", background: "grain" };
  const INLINE_LINK = /\[\[article:([A-Za-z0-9_-]{1,128})(?:\|([^\[\]\r\n]*))?\]\]/g;
  const UNAVAILABLE_LINK = "[…]";

  function createId() {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function createWorkspace(title) {
    return {
      schemaVersion: SCHEMA_VERSION,
      id: createId(),
      title: name(title, "Workspace title"),
      appearance: { ...DEFAULT_APPEARANCE },
      map: null,
      types: WikiTemplates.createTypes(),
      articles: [],
    };
  }

  function record(value, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`${label} must be an object.`);
    }
    return value;
  }

  function array(value, label, maximum) {
    if (!Array.isArray(value) || value.length > maximum) {
      throw new Error(`${label} must be a list of up to ${maximum} items.`);
    }
    return value;
  }

  function string(value, label, maximum) {
    if (typeof value !== "string" || value.length > maximum) {
      throw new Error(`${label} must be text of up to ${maximum} characters.`);
    }
    return value;
  }

  function name(value, label) {
    const trimmed = string(value, label, MAX_NAME).trim();
    if (!trimmed) {
      throw new Error(`${label} is required.`);
    }
    return trimmed;
  }

  function id(value, label) {
    if (
      typeof value !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(value) ||
      Object.hasOwn(Object.prototype, value) ||
      value === "prototype"
    ) {
      throw new Error(`${label} must be a safe identifier.`);
    }
    return value;
  }

  function indexById(items, label) {
    const indexed = new Map();
    for (const item of items) {
      if (indexed.has(item.id)) {
        throw new Error(`${label} contains duplicate ID "${item.id}".`);
      }
      indexed.set(item.id, item);
    }
    return indexed;
  }

  function normalizeType(input, index) {
    const label = `Article type ${index + 1}`;
    const type = record(input, label);
    const fields = Array.from(array(type.fields, `${label} fields`, 100), (inputField, fieldIndex) => {
      const fieldLabel = `${label}, field ${fieldIndex + 1}`;
      const field = record(inputField, fieldLabel);
      if (field.kind !== "text" && field.kind !== "reference") {
        throw new Error(`${fieldLabel} kind must be text or reference.`);
      }
      return {
        id: id(field.id, `${fieldLabel} ID`),
        name: name(field.name, `${fieldLabel} name`),
        kind: field.kind,
      };
    });
    return {
      type: {
        id: id(type.id, `${label} ID`),
        name: name(type.name, `${label} name`),
        fields,
      },
      fieldsById: indexById(fields, `${label} fields`),
    };
  }

  function normalizeArticle(input, index, typesById, fieldsByTypeId) {
    const label = `Article ${index + 1}`;
    const article = record(input, label);
    const typeId = id(article.typeId, `${label} type ID`);
    if (!typesById.has(typeId)) {
      throw new Error(`${label} refers to an unknown article type.`);
    }

    const fields = fieldsByTypeId.get(typeId);
    const values = {};
    for (const [fieldId, value] of Object.entries(record(article.values, `${label} field values`))) {
      const field = fields.get(fieldId);
      if (!field) {
        throw new Error(`${label} has a value for unknown field "${fieldId}".`);
      }
      const fieldLabel = `${label}, field "${field.name}"`;
      values[fieldId] = field.kind === "reference" && value !== ""
        ? id(value, fieldLabel)
        : string(value, fieldLabel, 20000);
    }

    const aliases = Array.from(array(article.aliases, `${label} aliases`, 100), alias => name(alias, `${label} alias`));
    const links = Array.from(array(article.links, `${label} links`, 5000), link => id(link, `${label} link`));
    return {
      id: id(article.id, `${label} ID`),
      typeId,
      title: name(article.title, `${label} title`),
      summary: string(article.summary, `${label} summary`, 10000),
      body: string(article.body, `${label} body`, 500000),
      aliases: [...new Set(aliases)],
      links: [...new Set(links)],
      values,
      media: normalizeArticleMedia(article.media, label),
      editorial: normalizeEditorial(article.editorial, label),
      codexCategory: normalizeCategory(article.codexCategory, label),
      featured: optionalBoolean(article.featured, `${label} featured status`),
      chronology: normalizeChronology(article.chronology, label),
    };
  }

  function optionalBoolean(value, label) {
    if (value === undefined) return false;
    if (typeof value !== "boolean") throw new Error(`${label} must be true or false.`);
    return value;
  }

  function normalizeEditorial(input, label) {
    if (input === undefined) return { status: "approved", source: "", notes: "" };
    const entry = record(input, `${label} editorial data`);
    if (!["approved", "draft", "restricted"].includes(entry.status)) {
      throw new Error(`${label} has an unsupported review status.`);
    }
    return {
      status: entry.status,
      source: string(entry.source ?? "", `${label} source`, 2000).trim(),
      notes: string(entry.notes ?? "", `${label} private notes`, 20000),
    };
  }

  function normalizeCategory(value, label) {
    if (value === undefined || value === "") return "";
    if (!WikiCodex.categories.some(({ id }) => id === value)) {
      throw new Error(`${label} has an unknown World Codex category.`);
    }
    return value;
  }

  function chronologyYear(value, label) {
    if (value === undefined || value === null) return null;
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`${label} must be a nonnegative whole number of years ago.`);
    }
    return value;
  }

  function normalizeChronology(input, articleLabel) {
    if (input === undefined || input === null) return null;
    const entry = record(input, `${articleLabel} chronology`);
    const label = string(entry.label ?? "", `${articleLabel} date wording`, 500).trim();
    const start = chronologyYear(entry.start, `${articleLabel} start year`);
    const end = chronologyYear(entry.end, `${articleLabel} end year`);
    const approximate = optionalBoolean(entry.approximate, `${articleLabel} approximate date`);
    if (end !== null && (start === null || end > start)) {
      throw new Error(`${articleLabel} must have an earlier or equal start before its end.`);
    }
    return !label && start === null ? null : { label, start, end, approximate };
  }

  function outgoingForType(type, article) {
    const links = new Set(article.links);
    for (const field of type.fields) {
      const value = article.values[field.id];
      if (field.kind === "reference" && value) {
        links.add(value);
      }
    }
    for (const [, targetId] of inlineLinks(article.body)) links.add(targetId);
    return [...links];
  }

  function inlineLinks(text) {
    return text.matchAll(INLINE_LINK);
  }

  function removeInlineLinks(text, shouldRemove) {
    return text.replace(INLINE_LINK, (markup, targetId) =>
      shouldRemove(targetId) ? UNAVAILABLE_LINK : markup,
    );
  }

  function normalizeAppearance(input) {
    if (input === undefined) return { ...DEFAULT_APPEARANCE };
    const appearance = record(input, "Appearance");
    const introduction = string(appearance.introduction, "Introduction", 12000);
    if (!["paper", "ink"].includes(appearance.theme)) {
      throw new Error("Choose a supported foreground theme.");
    }
    if (!["solid", "grain", "grid"].includes(appearance.background)) {
      throw new Error("Choose a supported page background.");
    }
    return { introduction, theme: appearance.theme, background: appearance.background };
  }

  function rasterImage(value, label, maxBytes, allowGif) {
    const invalid = () => new Error(`${label} must be an embedded PNG, JPEG, WebP${allowGif ? ", or GIF" : ""} image.`);
    const tooLarge = () => new Error(`${label} must be ${maxBytes / (1024 * 1024)} MB or smaller.`);
    const maximumLength = Math.ceil(maxBytes / 3) * 4 + 32;
    if (typeof value !== "string") throw invalid();
    if (value.length > maximumLength) throw tooLarge();
    const format = /^data:image\/(png|jpeg|webp|gif);base64,/.exec(value);
    const encoded = format && value.slice(format[0].length);
    if (!encoded || (!allowGif && format[1] === "gif") || encoded.length < 16 ||
        encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}(?![\s\S])/.test(encoded)) {
      throw invalid();
    }
    if (rasterBytes(value) > maxBytes) throw tooLarge();

    const header = atob(encoded.slice(0, 16));
    const matchesFormat = {
      png: header.startsWith("\x89PNG\r\n\x1a\n"),
      jpeg: header.startsWith("\xff\xd8\xff"),
      webp: header.startsWith("RIFF") && header.slice(8, 12) === "WEBP",
      gif: header.startsWith("GIF87a") || header.startsWith("GIF89a"),
    };
    if (!matchesFormat[format[1]]) throw new Error(`${label} format and data do not match.`);
    return value;
  }

  function rasterBytes(image) {
    const encodedLength = image.length - image.indexOf(",") - 1;
    const padding = image.endsWith("==") ? 2 : image.endsWith("=") ? 1 : 0;
    return encodedLength / 4 * 3 - padding;
  }

  function normalizeArticleMedia(input, label) {
    if (input === undefined) return [];
    return Array.from(array(input, `${label} media`, MAX_ARTICLE_MEDIA), (item, index) => {
      const mediaLabel = `${label} image ${index + 1}`;
      const asset = record(item, mediaLabel);
      return {
        image: rasterImage(asset.image, mediaLabel, MAX_MEDIA_BYTES, true),
        alt: string(asset.alt, `${mediaLabel} description`, 500).trim(),
        caption: string(asset.caption, `${mediaLabel} caption`, 500).trim(),
      };
    });
  }

  function mapCoordinate(value, label) {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error(`${label} must be within the map image.`);
    }
    return value;
  }

  function mapPoint(value, label) {
    const point = record(value, label);
    return {
      x: mapCoordinate(point.x, `${label} horizontal position`),
      y: mapCoordinate(point.y, `${label} vertical position`),
    };
  }

  function normalizeMap(input, articlesById) {
    if (input === undefined || input === null) return null;
    const map = record(input, "Map");
    const image = rasterImage(map.image, "Map image", MAX_MAP_BYTES, false);
    const alt = string(map.alt, "Map description", 500).trim();
    const pins = Array.from(array(map.pins, "Map pins", MAX_MAP_PINS), (inputPin, index) => {
      const label = `Map pin ${index + 1}`;
      const pin = record(inputPin, label);
      const articleId = id(pin.articleId, `${label} article ID`);
      if (!articlesById.has(articleId)) throw new Error(`${label} links to an unknown article.`);
      if (pin.kind !== undefined && !MAP_PIN_KINDS.has(pin.kind)) {
        throw new Error(`${label} has an unknown settlement type.`);
      }
      return {
        articleId, ...mapPoint(pin, label),
        ...(pin.kind === undefined ? {} : { kind: pin.kind }),
      };
    });
    if (map.areas === undefined) return { image, alt, pins };
    const areas = Array.from(array(map.areas, "Map areas", MAX_MAP_AREAS), (inputArea, index) => {
      const label = `Map area ${index + 1}`;
      const area = record(inputArea, label);
      const articleId = id(area.articleId, `${label} article ID`);
      if (!articlesById.has(articleId)) throw new Error(`${label} links to an unknown article.`);
      if (!MAP_AREA_LAYERS.has(area.layer)) throw new Error(`${label} has an unknown layer.`);
      const points = Array.from(array(area.points, `${label} points`, 150),
        (point, pointIndex) => mapPoint(point, `${label}, point ${pointIndex + 1}`));
      const doubleArea = points.reduce((sum, point, pointIndex) => {
        const next = points[(pointIndex + 1) % points.length];
        return sum + point.x * next.y - next.x * point.y;
      }, 0);
      if (points.length < 3 || Math.abs(doubleArea) <= Number.EPSILON) {
        throw new Error(`${label} must have at least three points enclosing an area.`);
      }
      return { articleId, layer: area.layer, points };
    });
    return { image, alt, pins, areas };
  }

  function validateWorkspace(input) {
    const raw = record(input, "Workspace");
    if (raw.schemaVersion !== SCHEMA_VERSION) {
      throw new Error("This workspace format is not supported. Expected schema version 1.");
    }

    const workspaceId = id(raw.id, "Workspace ID");
    const title = name(raw.title, "Workspace title");
    const typeInputs = array(raw.types, "Article types", 500);
    if (!typeInputs.length) {
      throw new Error("The workspace must have at least one article type.");
    }

    const normalizedTypes = Array.from(typeInputs, normalizeType);
    const types = normalizedTypes.map(({ type }) => type);
    const typesById = indexById(types, "Article types");
    const fieldsByTypeId = new Map(normalizedTypes.map(({ type, fieldsById }) => [type.id, fieldsById]));
    const articles = Array.from(array(raw.articles, "Articles", 20000), (article, index) =>
      normalizeArticle(article, index, typesById, fieldsByTypeId)
    );
    const articlesById = indexById(articles, "Articles");

    let mediaBytes = 0;
    for (const article of articles) {
      for (const asset of article.media) mediaBytes += rasterBytes(asset.image);
      if (mediaBytes > MAX_WORKSPACE_MEDIA_BYTES) {
        throw new Error("Article media exceeds the workspace limit of 10 MB.");
      }
      for (const targetId of outgoingForType(typesById.get(article.typeId), article)) {
        if (!articlesById.has(targetId)) {
          throw new Error(`"${article.title}" refers to unknown article "${targetId}".`);
        }
      }
    }

    return {
      schemaVersion: SCHEMA_VERSION,
      id: workspaceId,
      title,
      appearance: normalizeAppearance(raw.appearance),
      map: normalizeMap(raw.map, articlesById),
      types,
      articles,
    };
  }

  function getOutgoing(workspace, article) {
    return outgoingForType(workspace.types.find(type => type.id === article.typeId), article);
  }

  function getBacklinks(workspace, articleId) {
    const typesById = new Map(workspace.types.map(type => [type.id, type]));
    return workspace.articles.filter(article => outgoingForType(typesById.get(article.typeId), article).includes(articleId));
  }

  function forReader(input) {
    const workspace = validateWorkspace(input);
    const approved = workspace.articles.filter((article) => article.editorial.status === "approved");
    const publicIds = new Set(approved.map(({ id }) => id));
    const referenceFields = new Map(workspace.types.map((type) => [
      type.id, new Set(type.fields.filter(({ kind }) => kind === "reference").map(({ id }) => id)),
    ]));
    return {
      schemaVersion: workspace.schemaVersion,
      id: workspace.id,
      title: workspace.title,
      appearance: workspace.appearance,
      types: workspace.types,
      map: workspace.map ? {
        image: workspace.map.image,
        alt: workspace.map.alt,
        pins: workspace.map.pins.filter(({ articleId }) => publicIds.has(articleId)),
        ...(workspace.map.areas ? { areas: workspace.map.areas.filter(({ articleId }) => publicIds.has(articleId)) } : {}),
      } : null,
      articles: approved.map((article) => ({
        id: article.id,
        typeId: article.typeId,
        title: article.title,
        summary: article.summary,
        body: removeInlineLinks(article.body, (id) => !publicIds.has(id)),
        aliases: article.aliases,
        links: article.links.filter((id) => publicIds.has(id)),
        values: Object.fromEntries(Object.entries(article.values).filter(([id, value]) =>
          !referenceFields.get(article.typeId).has(id) || value === "" || publicIds.has(value),
        )),
        media: article.media,
        codexCategory: article.codexCategory,
        featured: article.featured,
        chronology: article.chronology,
      })),
    };
  }

  return {
    MAX_MAP_BYTES, MAX_MAP_PINS, MAX_ARTICLE_MEDIA, MAX_MEDIA_BYTES, createId, createWorkspace,
    UNAVAILABLE_LINK, validateWorkspace, getOutgoing, getBacklinks, forReader, inlineLinks, removeInlineLinks,
  };
})();

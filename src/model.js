const WikiModel = (() => {
  const SCHEMA_VERSION = 1;
  const MAX_NAME = 200;
  const MAX_MAP_BYTES = 3 * 1024 * 1024;
  const MAX_MAP_PINS = 150;
  const DEFAULT_APPEARANCE = { introduction: "", theme: "paper", background: "grain" };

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
      types: [{ id: createId(), name: "Note", fields: [] }],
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
    };
  }

  function outgoingForType(type, article) {
    const links = new Set(article.links);
    for (const field of type.fields) {
      const value = article.values[field.id];
      if (field.kind === "reference" && value) {
        links.add(value);
      }
    }
    return [...links];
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

  function mapImage(value) {
    const maximumLength = Math.ceil(MAX_MAP_BYTES / 3) * 4 + 32;
    if (typeof value !== "string") throw new Error("Use a PNG, JPEG, or WebP map image.");
    if (value.length > maximumLength) throw new Error("Map images must be 3 MB or smaller.");
    const format = /^data:image\/(png|jpeg|webp);base64,/.exec(value);
    const encoded = format && value.slice(format[0].length);
    if (!encoded || encoded.length < 16 || encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}(?![\s\S])/.test(encoded)) {
      throw new Error("Use a PNG, JPEG, or WebP map image.");
    }
    const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
    if (encoded.length / 4 * 3 - padding > MAX_MAP_BYTES) {
      throw new Error("Map images must be 3 MB or smaller.");
    }

    const header = atob(encoded.slice(0, 16));
    const matchesFormat = {
      png: header.startsWith("\x89PNG\r\n\x1a\n"),
      jpeg: header.startsWith("\xff\xd8\xff"),
      webp: header.startsWith("RIFF") && header.slice(8, 12) === "WEBP",
    };
    if (!matchesFormat[format[1]]) throw new Error("The map image format and data do not match.");
    return value;
  }

  function mapCoordinate(value, label) {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error(`${label} must be within the map image.`);
    }
    return value;
  }

  function normalizeMap(input, articlesById) {
    if (input === undefined || input === null) return null;
    const map = record(input, "Map");
    const image = mapImage(map.image);
    const alt = string(map.alt, "Map description", 500).trim();
    const pins = Array.from(array(map.pins, "Map pins", MAX_MAP_PINS), (inputPin, index) => {
      const label = `Map pin ${index + 1}`;
      const pin = record(inputPin, label);
      const articleId = id(pin.articleId, `${label} article ID`);
      if (!articlesById.has(articleId)) throw new Error(`${label} links to an unknown article.`);
      return {
        articleId,
        x: mapCoordinate(pin.x, `${label} horizontal position`),
        y: mapCoordinate(pin.y, `${label} vertical position`),
      };
    });
    return { image, alt, pins };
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

    for (const article of articles) {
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

  return { MAX_MAP_BYTES, MAX_MAP_PINS, createId, createWorkspace, validateWorkspace, getOutgoing, getBacklinks };
})();

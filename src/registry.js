const WikiRegistry = (() => {
  const MAX_FILE_BYTES = 20 * 1024 * 1024;
  const VISIBLE_ROWS = 250;
  const legacyGroups = new Set([
    "characters", "legendary_figures", "military_religious_leaders", "military_and_religious_leaders",
    "seven_fold_council", "council_members", "current_leaders", "current_leadership",
  ]);
  const knownFields = new Set([
    "id", "name", "epithet", "role", "roles", "rank", "life_status", "historical_status",
    "current_status", "legacy", "relationships", "cross_references", "canon",
  ]);

  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function present(value) {
    if (typeof value === "string") return Boolean(value.trim());
    if (Array.isArray(value)) return value.length > 0;
    return record(value) && Object.keys(value).length > 0;
  }

  function displayText(value) {
    if (typeof value !== "string") return "";
    return value.trim().replace(/\s+/gu, " ").slice(0, 160);
  }

  function groupName(key) {
    return key.replaceAll("_", " ");
  }

  function registryLists(input) {
    if (Array.isArray(input)) {
      if (input.length && !input.some((row) => record(row) && "name" in row)) {
        throw new Error("The list has no named character records.");
      }
      return { shape: "Legacy character list", lists: [{ key: "", records: input }], extra: [] };
    }
    if (!record(input)) throw new Error("Choose a JSON character registry or a list of character records.");

    if (Object.hasOwn(input, "schema_version")) {
      if (input.schema_version !== 1 && input.schema_version !== "1" && input.schema_version !== "1.0") {
        throw new Error("This registry schema version is unsupported. The preview supports version 1.0.");
      }
      if (!Array.isArray(input.characters)) {
        throw new Error("A version 1.0 registry needs a characters array.");
      }
      return {
        shape: "Character registry 1.0",
        lists: [{ key: "", records: input.characters }],
        extra: Object.keys(input).filter((key) => !["schema_version", "registry", "characters"].includes(key)),
      };
    }

    const lists = Object.entries(input).filter(([key, rows]) =>
      Array.isArray(rows) && (legacyGroups.has(key) ||
        (rows.length > 0 && rows.every((row) => record(row) && typeof row.name === "string"))),
    ).map(([key, records]) => ({ key, records }));
    if (!lists.length) {
      throw new Error("This file has no character list. Choose a version 1.0 registry, a character array, or a legacy group file.");
    }
    const keys = new Set(lists.map(({ key }) => key));
    return {
      shape: "Legacy group file",
      lists,
      extra: Object.keys(input).filter((key) => key !== "registry" && !keys.has(key)),
    };
  }

  function analyze(input) {
    const { shape, lists, extra } = registryLists(input);
    const ids = new Map();
    const names = new Map();
    const additionalFields = new Set(extra.map((key) => `File field ${key}`));
    const rows = [];

    for (const { key, records } of lists) {
      records.forEach((entry, index) => {
        if (!record(entry)) {
          const location = key ? ` in ${groupName(key)}` : "";
          throw new Error(`Record ${index + 1}${location} must be a JSON object.`);
        }
        const fullName = typeof entry.name === "string" ? entry.name : "";
        const nameKey = fullName.trim().replace(/\s+/gu, " ").normalize("NFC").toLowerCase();
        const id = typeof entry.id === "string" && entry.id.trim() ? entry.id : "";
        if (id) ids.set(id, (ids.get(id) ?? 0) + 1);
        if (nameKey) names.set(nameKey, (names.get(nameKey) ?? 0) + 1);
        for (const field of Object.keys(entry)) {
          if (!knownFields.has(field)) additionalFields.add(field);
        }

        const roles = Array.isArray(entry.roles) ? entry.roles.map(displayText).filter(Boolean) : [];
        rows.push({
          group: groupName(key),
          name: displayText(fullName),
          nameKey,
          epithet: displayText(entry.epithet),
          id,
          invalidId: entry.id !== undefined && entry.id !== null &&
            (typeof entry.id !== "string" || (Boolean(id) && !/^[a-zA-Z0-9_-]+$/.test(id))),
          role: displayText(entry.role) || displayText(entry.roles) || roles.slice(0, 2).join(", ") || displayText(entry.rank),
          status: displayText(entry.life_status) || displayText(entry.historical_status) ||
            (record(entry.current_status) ? "Current profile" : record(entry.legacy) ? "Legacy profile" : ""),
          linkReview: present(entry.relationships) || present(entry.cross_references) ||
            (record(entry.canon) && present(entry.canon.cross_references)),
        });
      });
    }

    return {
      shape,
      rows: rows.map(({ nameKey, ...row }) => ({
        ...row,
        duplicateId: Boolean(row.id && ids.get(row.id) > 1),
        duplicateName: Boolean(nameKey && names.get(nameKey) > 1),
      })),
      additionalFields: [...additionalFields].sort(),
    };
  }

  function parse(text) {
    let input;
    try {
      input = JSON.parse(text.replace(/^\uFEFF/u, ""));
    } catch {
      throw new Error("The selected file is not valid JSON.");
    }
    return analyze(input);
  }

  function textElement(tag, value) {
    const element = document.createElement(tag);
    element.textContent = value;
    return element;
  }

  function reviewNotes(row) {
    return [
      !row.name && "Missing name",
      !row.id && !row.invalidId && "Missing source ID",
      row.invalidId && "Source ID needs review",
      row.duplicateId && "Duplicate source ID",
      row.duplicateName && "Repeated name",
      row.linkReview && "Review links",
    ].filter(Boolean).join(" · ");
  }

  function renderPreview(result, output) {
    const { rows, additionalFields } = result;
    if (rows.length) {
      const table = document.createElement("table");
      table.setAttribute("aria-label", "Character registry preview");
      const header = table.createTHead().insertRow();
      for (const label of ["Name", "Source ID", "Profile", "Review"]) {
        const cell = textElement("th", label);
        cell.scope = "col";
        header.append(cell);
      }
      const body = table.createTBody();
      for (const row of rows.slice(0, VISIBLE_ROWS)) {
        const line = body.insertRow();
        const name = line.insertCell();
        name.append(textElement("strong", row.name || "Unnamed record"));
        if (row.epithet) name.append(textElement("div", row.epithet));
        if (row.group) name.append(textElement("small", row.group));
        line.insertCell().textContent = row.id || "—";
        line.insertCell().textContent = [row.role, row.status].filter(Boolean).join(" · ") || "—";
        line.insertCell().textContent = reviewNotes(row) || "—";
      }
      output.append(table);
    }
    if (additionalFields.length) {
      const details = document.createElement("details");
      details.append(
        textElement("summary", "Additional field names"),
        textElement("p", additionalFields.join(", ")),
      );
      output.append(details);
    }
  }

  function mount(view) {
    view.innerHTML = `<section class="panel registry-preview" aria-labelledby="registry-title">
      <h1 id="registry-title">Character registry preview</h1>
      <p class="muted" id="registry-help">Review a local registry before planning articles. This preview does not import records or change the workspace.</p>
      <label for="registry-file">Character registry JSON</label>
      <input id="registry-file" type="file" accept=".json,application/json" aria-describedby="registry-help">
      <p role="status"></p>
      <p class="error" role="alert" hidden></p>
      <div class="registry-results" hidden></div>
      <p class="muted registry-note" hidden>Relationship notes and cross-references need author review before they become article links.</p>
    </section>`;

    const panel = view.querySelector(".registry-preview");
    const input = panel.querySelector("input");
    const status = panel.querySelector('[role="status"]');
    const alert = panel.querySelector('[role="alert"]');
    const output = panel.querySelector(".registry-results");
    const note = panel.querySelector(".registry-note");
    let currentRead = 0;

    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      input.value = "";
      const request = ++currentRead;
      status.textContent = "";
      alert.hidden = true;
      output.hidden = true;
      note.hidden = true;
      output.replaceChildren();

      try {
        if (file.size > MAX_FILE_BYTES) throw new Error("This file exceeds the 20 MB preview limit.");
        let text;
        try {
          text = await file.text();
        } catch {
          throw new Error("The selected file could not be read.");
        }
        if (request !== currentRead || !view.contains(panel)) return;
        const result = parse(text);
        const count = result.rows.length;
        const limited = count > VISIBLE_ROWS ? ` Showing the first ${VISIBLE_ROWS}.` : "";
        status.textContent = `${file.name}. ${result.shape}. ${count} ${count === 1 ? "record" : "records"}.${limited}`;
        renderPreview(result, output);
        output.hidden = !output.childElementCount;
        note.hidden = !result.rows.some((row) => row.linkReview);
      } catch (error) {
        if (request !== currentRead || !view.contains(panel)) return;
        alert.textContent = error.message;
        alert.hidden = false;
      }
    });
  }

  return { analyze, parse, mount };
})();

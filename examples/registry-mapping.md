# Character registry mapping

Synthetic format exercise. Every name, date, and ID below was invented for this example.

Use **Preview registry JSON** to inspect the record, then use the mapping below when preparing an author draft.

```json
{
  "schema_version": "1.0",
  "registry": "Format exercise",
  "characters": [
    {
      "id": "SAMPLE-H-014",
      "name": "Rowan Rill",
      "epithet": "The Bellkeeper",
      "roles": ["Harbor keeper"],
      "affiliations": ["Tidewatch Guild"],
      "approximate_dates": "Probably late Harbor Era",
      "legacy": { "description": "Local records credit Rowan with establishing the harbor bell schedule." },
      "relationships": { "mentor": "J. Reed" }
    }
  ]
}
```

| Source field | Draft mapping | Reader after approval |
| --- | --- | --- |
| `id` | Keep `Format exercise / SAMPLE-H-014` in editorial Source. Retain the wiki article ID when renaming the draft. | Author-only provenance. |
| `name`, `epithet` | Title **Rowan Rill**. Add **The Bellkeeper** as an alias. If another row has the same name, compare source IDs and epithets before merging. | Title and approved alias. |
| `roles` | Put **Harbor keeper** in the Role infobox field. | Role. |
| `approximate_dates` | Put **Probably late Harbor Era** in the Era infobox field. Leave sortable years empty until the chronology is supported. | Qualified date wording. |
| `legacy.description` | Add a **Legacy** prose section and preserve the attribution to local records. | Reviewed prose with attribution. |
| `affiliations` | Once the source reference is resolved to the existing `sample-tidewatch` article, set the Affiliation infobox reference to that article. | Link to the approved faction article. An unresolved reference stays in author notes. |
| `relationships.mentor` | Keep **J. Reed** in editorial Notes pending identity review. | Author-only while unresolved. |

The approved faction link can also appear in prose as `[[article:sample-tidewatch|Tidewatch Guild]]`.

Keep the draft unpublished during review. When checking a reader export, verify that the approved facts and links appear while editorial Source, Notes, unpublished entries, and references to them are absent from the HTML data.

# Hephastion

An offline, browser-based wiki for the Continent of Alerion.

Open [wiki.html](wiki.html) directly in a browser. This is the reader edition,
with a sample map and placeholder articles. Choose a **World Codex**
category to see its featured entries and a link to its full listing. Browser
Back restores the open Codex categories and their scroll position.
**At a glance** links to approved Geography, Faction, and Character articles.
Press Enter in the header search field to find articles by full or partial
title. Exact titles appear first. Select the setting title to return home.
Use the header's **Light / Dark** switch to change the reading theme.
Hephastion remembers the choice when the browser allows local file storage.

Try **Iona Vale** under **People** to follow the non-canon beacon survey
through linked character, location, faction, profession, and event articles.

## Authoring and publishing

Open [author.html](author.html) for the internal tools. It starts with the
same sample workspace. Use **Article types**, **New article**, or
**Configure map** to edit it. **Apply changes** updates the open workspace.

Use **Save author copy** to download an editable snapshot for your next
session. Keep that snapshot or export JSON for backup. **Publish reader
copy** downloads a separate HTML file for reading and sharing. Both editions
work offline.

New articles start as drafts. Change the **Publication status** to Approved
to include an article in a reader copy. Reader copies exclude Draft and
Restricted entries, links and map pins targeting those entries, and all
editorial sources and private notes. Older articles without editorial
metadata retain their existing reader visibility. Each article can also
have a World Codex category and a **Feature on homepage** flag for that
category. The standalone Featured Articles widget uses placeholders.

Use **Review removal** on an article before retiring it. The review lists
the articles, reference fields, and map pins that would be affected.
Confirming removes those references from the open workspace. Existing saved
copies stay available.

**Preview registry JSON** opens a local character file for review without
adding any articles. The preview preserves source IDs and flags duplicate
names, missing IDs, additional field names, and text relationships that
need review. [See an example mapping with a synthetic record](examples/registry-mapping.md).

## Map and pins

The homepage uses a placeholder in workspaces without a map. In the author
copy, choose **Configure map** and upload a PNG, JPEG, or WebP image
up to 3 MB. Add a short map description, choose an existing location article,
and set its position on the image. Apply the map changes and save an author
copy to keep the image and pins.

[Open the map demo](examples/map-demo.html) to try location and region pins
with clearly labeled non-canon articles.

Click the homepage map widget to open the full map. Hover over a pin there
for a brief lore card drawn from the linked article’s
summary and facts. Move away before the progress bar fills to dismiss the
preview. Once the bar fills, the card stays until you hover over another
pin, click elsewhere on the map, or use **×**. Click a pin to open its detail
pane, then click the location name to read the article. Click the article's
mini map to return to the same pin and reopen both the card and pane.
Where pins overlap, choose a location from the temporary map picker.
On the full map, zoom, pan, or reset the view. Search pins by article name or
alias, filter by category, and toggle the marker layers. Choosing a search
result opens the corresponding pin and its article link.
If a filter hides your selected pin, its detail pane shows that it falls
outside the filter. The map preview returns when the pin matches again.

## Article layout

Use `## Heading` in the article body for a major section and
`### Subheading` for a subsection. You can use up to six hash marks for
deeper levels. These headings appear in the left-hand article outline.
The infobox uses the populated fields from the article's type, including
references to other articles.

In body prose, use `[[article:ID]]` to display a link with the destination's
current title. Use `[[article:ID|label]]` to supply your own link text. The ID
is the part of the destination address after `#article/` and before any
`?` parameters. Links to unpublished entries are removed from reader copies.

On the homepage, **The Book of Time** shows up to five dated milestones.
Articles marked **Feature on homepage** get priority. Available slots cover the
date span, starting with the oldest and newest when both fit, then filling the
largest gaps. When more than five articles are featured, the same spacing rule
selects five of those. The selected milestones appear from oldest to newest.
Event articles show the current event alongside nearby milestones. Select
a pin to open its article. **Full timeline** opens the complete history,
where you can filter dated entries by category or an inclusive range in
years ago. Undated and unplaced entries have their own section. Back returns
to the timeline with its applied filters and your previous position.
In the author copy, keep the source's wording in **Date label**. Add
numeric years before present only when known. The older start sorts before
the later end, and entries with no sortable start appear separately.

The four standard types include optional fields and a **Section starters**
guide in the author editor. Insert those headings into an empty body, or
write your own outline. Character prompts include optional Current Status
and Legacy sections. Existing text stays in place.

### Article images

In **Edit article**, add up to four local PNG, JPEG, WebP, or GIF files.
Each file can be up to 2 MB, with a 10 MB total for article media in the
workspace. Add a description and an optional caption. The first attachment
appears in the infobox, and additional attachments appear under **Media**.
GIFs start automatically and loop while the view is open. Saved and published
copies embed the files for offline reading.

## Homepage appearance

The homepage reads the optional `appearance` object in the workspace JSON. To
preview a change, export a JSON backup from the author copy, edit this object
in a text editor, and import the updated JSON. Save or publish the result.

```json
{
  "introduction": "",
  "theme": "paper",
  "background": "grain"
}
```

Use `paper` or `ink` for the foreground theme, and `solid`, `grain`, or `grid`
for the page background. The introduction is plain text and preserves line
breaks. Older backups without this object use the defaults shown above.

## Building

The standalone HTML is built from `src/` using Node.js. After changing a
source file, run `node scripts/build.mjs` to regenerate the reader, author, and
demo files.

Run `npm ci` and `npm test` with Node.js 22 or newer to check the generated
files and run the offline browser suite. The tests use an installed Chrome,
Edge, or Chromium. If the executable is in a custom location, set
`HEPHASTION_BROWSER` to its path. The HTML files require no test dependencies.

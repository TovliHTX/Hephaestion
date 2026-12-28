# Hephastion

An offline, browser-based wiki for the Continent of Alerion.

Open [wiki.html](wiki.html) directly in a browser. It opens Alerion's homepage
with no setup, installation, or server. Press Enter in the search field on
the left to search across articles. Select the setting title to return home.

1. Choose **Browse all articles** for the directory and its authoring and file
   tools. Use **Article types**
   to add a type or edit the default Note type. Types can have optional text
   and article-reference fields.
2. Create articles and use the link picker to connect them. Linked articles
   show both outgoing links and backlinks.
3. Use **Apply changes** to update the open workspace. Use **Download wiki**
   to save a new editable HTML copy, and reopen that copy for the next session.
   **Export JSON** and **Import JSON** provide a backup workflow.

The opened file is a snapshot. Check your browser's downloads for the newly
saved copy before closing the tab.

## Map and pins

The homepage keeps its map placeholder until a map is configured. In the
directory, choose **Configure map** and upload a PNG, JPEG, or WebP image
up to 3 MB. Add a short map description, choose an existing location article,
and set its position on the image. Apply the map changes, then download the
wiki to keep the image and pins in the offline copy.

[Open the map demo](examples/map-demo.html) to try two pins with sample
articles. It is a separate workspace with its own sample content.

## Homepage appearance

The homepage reads the optional `appearance` object in the workspace JSON. To
preview a change, export a JSON backup from the directory, edit this object
in a text editor, and import the updated JSON. Download the wiki to keep it.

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
source file, run `node scripts/build.mjs` to regenerate `wiki.html`.

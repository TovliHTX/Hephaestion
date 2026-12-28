# Lore Companion

An offline, browser-based wiki for fictional settings. The Continent of Alerion
is the first intended workspace. The platform is reusable across settings.

Open [wiki.html](wiki.html) directly in a browser to create a blank workspace.
It runs offline with no installation or server.

1. Use **Article types** to add a type or edit the default Note type. Types can
   have optional text and article-reference fields.
2. Create articles and use the link picker to connect them. Linked articles
   show both outgoing links and backlinks.
3. Use **Apply changes** to update the open workspace. Use **Download wiki**
   to save a new editable HTML copy, and reopen that copy for the next session.
   **Export JSON** and **Import JSON** provide a backup workflow.

The opened file is a snapshot. Check your browser's downloads for the newly
saved copy before closing the tab.

The standalone HTML is built from `src/` using Node.js. After changing a
source file, run `node scripts/build.mjs` to regenerate `wiki.html`.

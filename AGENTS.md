# Hephaestion reader publication

The [working reader](https://hephastion.creativechameleon9.chatgpt.site) is a
public ChatGPT Site. Keep its URL stable across builds. A Site update is
independent of a GitHub release. The owner authorizes publication as soon
as Reader QA approves the standalone reader. No separate user confirmation
is needed for a Site update. Keep GitHub releases separate.

1. Feature owners run their focused checks. Reader QA owns integrated testing
   and checks the standalone reader for private material. On approval, report
   the SHA-256 of the exact tested `Hephaestion.html` and the test results to
   the orchestrator. For a review bundle, prepare the standalone public
   reader for QA in the same pass. Keep the private original, notes, source
   register, review companion and ZIP outside the Site. QA verifies the
   final public file, including any edition-label changes.
2. After **each explicit Reader QA approval**, the orchestrator updates the
   existing Site as part of the same pass, even between GitHub releases.
   Use the Sites skill to open the owned Hephaestion Site matching the URL
   above. Preserve its audience. Check the existing version first and skip
   publication when it already serves the approved bytes.
3. From this repository, run
   `node scripts/stage-reader-site.mjs <sha256-from-reader-qa> <site-checkout>`.
   Use the digest from QA's report. A mismatch requires QA to review the
   changed reader. Keep the current Site live while resolving any issue.
4. Publish the staged static output through Sites. The hosting manifest
   points to `dist/`, which must contain only `index.html`. Keep author
   tools, lore sources, demos, archives and credentials out of the Site.
5. Confirm deployment success and the intended audience. For public access,
   retrieve the homepage without credentials and compare its SHA-256 with
   QA's digest. Report the Site link, verified version or any deployment
   failure. Preserve the previous approved version for rollback.

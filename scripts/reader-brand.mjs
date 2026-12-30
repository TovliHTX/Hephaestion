// Both the historical reader shell and the shared author template predate
// the spelling correction. Keep their original browser preference keys.
export const readerFile = "Hephaestion.html";

export function brandReader(html) {
  return html
    .replace("<title>Hephastion</title>", "<title>Hephaestion</title>")
    .replace('<span class="brand">Hephastion</span>', '<span class="brand">Hephaestion</span>')
    .replace('"hephastion-" + slug : "hephastion-workspace"', '"hephaestion-" + slug : "hephaestion-workspace"');
}

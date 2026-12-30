import { existsSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { readerFile } from "../scripts/reader-brand.mjs";

export const readerURL = new URL(`../${readerFile}`, import.meta.url).href;
export const authorURL = new URL("../author.html", import.meta.url).href;
export const demoURL = new URL("../examples/map-demo.html", import.meta.url).href;

function browserPath() {
  for (const variable of ["HEPHAESTION_BROWSER", "HEPHASTION_BROWSER"]) {
    const custom = process.env[variable];
    if (!custom) continue;
    if (existsSync(custom)) return custom;
    throw new Error(`${variable} does not exist: ${custom}`);
  }

  const windowsRoots = [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA]
    .filter(Boolean);
  const defaults = {
    win32: windowsRoots.flatMap((root) => [
      join(root, "Google", "Chrome", "Application", "chrome.exe"),
      join(root, "Microsoft", "Edge", "Application", "msedge.exe"),
    ]),
    darwin: [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ],
    linux: ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"],
  };
  const executable = [...(defaults[process.platform] ?? []), chromium.executablePath()].find(existsSync);
  if (executable) return executable;
  throw new Error("Install Chrome, Edge, or Chromium, or set HEPHAESTION_BROWSER to an installed browser executable.");
}

export function openBrowser() {
  return chromium.launch({ executablePath: browserPath(), headless: true });
}

export function watchOffline(page) {
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) failures.push(`Unexpected request: ${request.url()}`);
  });
  return failures;
}

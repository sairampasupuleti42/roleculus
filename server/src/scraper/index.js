// Scraper entry point.
// Holds a single Playwright browser, picks the right portal adapter per URL,
// and falls back to a generic extractor for unknown sites.

import { chromium } from "playwright";
import linkedin from "./portals/linkedin.js";
import indeed from "./portals/indeed.js";
import naukri from "./portals/naukri.js";
import generic from "./portals/generic.js";
import { normalizeJob } from "./normalize.js";

const PORTALS = [linkedin, indeed, naukri];

let _browser = null;
async function getBrowser() {
  if (_browser && _browser.isConnected()) return _browser;
  _browser = await chromium.launch({ headless: true });
  return _browser;
}

function pickPortal(url) {
  return PORTALS.find((p) => p.matches(url)) || generic;
}

/**
 * Scrape a single job posting URL and return a normalized JobPosting.
 * Throws if the page can't be loaded.
 */
export async function scrapeJob(url) {
  if (!/^https?:\/\//i.test(url)) {
    throw new Error(`Invalid URL: ${url}`);
  }
  const browser = await getBrowser();
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    // Give SPAs a moment to render.
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    const portal = pickPortal(url);
    const raw = await portal.extract(page);
    return normalizeJob({ ...raw, url, source: portal.name });
  } finally {
    await context.close();
  }
}

// Best-effort cleanup; Node will tear down on exit anyway.
process.on("exit", () => {
  if (_browser) _browser.close().catch(() => {});
});

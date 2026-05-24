// Generic fallback adapter for unknown portals.
// Uses common semantic hints: <h1>, og:* meta, JSON-LD JobPosting, <main>/<article>.
import { firstText, metaContent } from "./_utils.js";

export default {
  name: "generic",
  matches: () => true,
  async extract(page) {
    // 1) Try JSON-LD JobPosting — many ATS sites (Greenhouse, Lever, Workday) include it.
    const jsonLd = await page
      .$$eval('script[type="application/ld+json"]', (nodes) =>
        nodes.map((n) => n.textContent).filter(Boolean)
      )
      .catch(() => []);
    for (const block of jsonLd) {
      try {
        const parsed = JSON.parse(block);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        const job = arr.find(
          (x) => x && (x["@type"] === "JobPosting" || x["@type"]?.includes?.("JobPosting"))
        );
        if (job) {
          return {
            title: job.title || "",
            company:
              job.hiringOrganization?.name ||
              job.hiringOrganization ||
              "",
            location:
              job.jobLocation?.address?.addressLocality ||
              job.jobLocation?.[0]?.address?.addressLocality ||
              "",
            description: stripHtml(job.description || ""),
          };
        }
      } catch {
        /* ignore malformed JSON-LD */
      }
    }

    // 2) DOM heuristics
    const title =
      (await firstText(page, ["h1"])) ||
      (await metaContent(page, ["og:title", "twitter:title"]));
    const company = await metaContent(page, ["og:site_name"]);
    const description =
      (await firstText(page, ["main", "article", "[role=main]"])) ||
      (await metaContent(page, ["og:description", "description"]));
    return { title, company, location: "", description };
  },
};

function stripHtml(s) {
  return String(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

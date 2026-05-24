// Naukri.com job posting adapter.
import { firstText } from "./_utils.js";

export default {
  name: "naukri",
  matches: (url) => /(^|\.)naukri\.com\//i.test(url),
  async extract(page) {
    const title = await firstText(page, [
      ".styles_jd-header-title__rZwM1",
      ".jd-header-title",
      "h1",
    ]);
    const company = await firstText(page, [
      ".styles_jd-header-comp-name__MvqAI a",
      ".jd-header-comp-name a",
      ".jd-header-comp-name",
    ]);
    const location = await firstText(page, [
      ".styles_jhc__location__W_pVs",
      ".location",
    ]);
    const experience = await firstText(page, [
      ".styles_jhc__exp__k_giM",
      ".exp",
    ]);
    const description = await firstText(page, [
      ".styles_JDC__dang-inner-html__h0K4t",
      ".job-desc",
      ".dang-inner-html",
    ]);
    // Naukri usually shows a key-skills chip list.
    let skills = [];
    try {
      skills = await page.$$eval(
        ".styles_key-skill__GIPn_ .styles_chip__7YCfG, .key-skill .chip",
        (els) => els.map((e) => e.textContent.trim()).filter(Boolean)
      );
    } catch {
      /* ignore */
    }
    return { title, company, location, experience, description, skills };
  },
};

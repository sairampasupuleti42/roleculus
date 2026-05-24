// LinkedIn job posting adapter.
// Works best on public /jobs/view/<id> URLs (no login required).
import { firstText } from "./_utils.js";

export default {
  name: "linkedin",
  matches: (url) => /(^|\.)linkedin\.com\//i.test(url),
  async extract(page) {
    const title = await firstText(page, [
      "h1.top-card-layout__title",
      "h1.topcard__title",
      "h1",
    ]);
    const company = await firstText(page, [
      "a.topcard__org-name-link",
      ".topcard__flavor a",
      ".top-card-layout__card .topcard__flavor",
    ]);
    const location = await firstText(page, [
      ".topcard__flavor--bullet",
      ".top-card-layout__second-subline .topcard__flavor--bullet",
    ]);
    const description = await firstText(page, [
      ".show-more-less-html__markup",
      ".description__text",
      "section.description",
    ]);
    return { title, company, location, description };
  },
};

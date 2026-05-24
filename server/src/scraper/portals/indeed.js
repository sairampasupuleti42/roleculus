// Indeed job posting adapter.
import { firstText } from "./_utils.js";

export default {
  name: "indeed",
  matches: (url) => /(^|\.)indeed\.[a-z.]+\//i.test(url),
  async extract(page) {
    const title = await firstText(page, [
      'h1[data-testid="jobsearch-JobInfoHeader-title"]',
      "h1.jobsearch-JobInfoHeader-title",
      "h1",
    ]);
    const company = await firstText(page, [
      '[data-testid="inlineHeader-companyName"] a',
      '[data-testid="inlineHeader-companyName"]',
      ".jobsearch-CompanyInfoContainer a",
    ]);
    const location = await firstText(page, [
      '[data-testid="inlineHeader-companyLocation"]',
      ".jobsearch-JobInfoHeader-subtitle div:nth-child(2)",
    ]);
    const description = await firstText(page, [
      "#jobDescriptionText",
      ".jobsearch-jobDescriptionText",
    ]);
    return { title, company, location, description };
  },
};

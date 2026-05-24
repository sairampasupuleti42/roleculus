// Helper used by every portal adapter: try selectors in order, return the
// first one that yields text. Keeps the adapter code declarative.
export async function firstText(page, selectors) {
  for (const sel of selectors) {
    try {
      const el = await page.$(sel);
      if (el) {
        const t = (await el.innerText()).trim();
        if (t) return t;
      }
    } catch {
      /* ignore */
    }
  }
  return "";
}

export async function metaContent(page, names) {
  for (const name of names) {
    const el = await page.$(`meta[name="${name}"], meta[property="${name}"]`);
    if (el) {
      const v = await el.getAttribute("content");
      if (v) return v.trim();
    }
  }
  return "";
}

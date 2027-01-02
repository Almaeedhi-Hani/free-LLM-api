import ur from "./gap-content/ur.json";
import hi from "./gap-content/hi.json";
import bn from "./gap-content/bn.json";

export type GapLang = "ur" | "hi" | "bn";
export const GAP_LANGS: GapLang[] = ["ur", "hi", "bn"];
export const gapContent = { ur, hi, bn } as const;

// Public path (after /<lang>) -> content page key. Mirrors existing
// Arabic/English/Chinese routes where an equivalent page exists.
export const gapRoutes: Record<string, string> = {
  "": "home",
  packages: "packages",
  "guides/company-formation-cost": "cost",
  "services/company-formation": "formation",
  "services/misa-license": "registration",
  "services/corporate-banking": "banking",
  "services/contract-drafting": "contracts",
  "guides/remote-company-setup": "remote",
  "guides/purchasing-power-saudi-arabia": "purchasing",
  "guides/investor-guide": "investor",
  "guides/corporate-bank-account": "bankguide",
  "guides/construction-company-setup-saudi-foreign-investor": "construction",
  "guides/logistics-company-setup-saudi-foreign-investor": "logistics",
  "guides/manufacturing-factory-setup-saudi-foreign-investor": "manufacturing",
  "guides/company-liquidation-closure-saudi-foreign-owner": "liquidation",
};
export const gapPaths = Object.keys(gapRoutes);
export const SITE = "https://free-llm-api-1-didl.onrender.com";
export function gapUrl(lang: GapLang, path: string) {
  return `${SITE}/${lang}${path ? "/" + path : ""}`;
}
// hreflang alternates: equivalent ar/en/zh pages where they exist,
// otherwise the same topic across the three gap languages.
const equivalents: Record<string, string> = {
  "": "/",
  packages: "/packages",
  "guides/company-formation-cost": "/guides/company-formation-cost",
  "services/company-formation": "/services/company-formation",
  "services/misa-license": "/services/misa-license",
  "services/corporate-banking": "/services/corporate-banking",
  "services/contract-drafting": "/services/contract-drafting",
  "guides/construction-company-setup-saudi-foreign-investor": "/guides/construction-company-setup-saudi-foreign-investor",
  "guides/logistics-company-setup-saudi-foreign-investor": "/guides/logistics-company-setup-saudi-foreign-investor",
  "guides/manufacturing-factory-setup-saudi-foreign-investor": "/guides/manufacturing-factory-setup-saudi-foreign-investor",
  "guides/company-liquidation-closure-saudi-foreign-owner": "/guides/company-liquidation-closure-saudi-foreign-owner",
};
export function gapAlternates(path: string): Record<string, string> {
  const langs: Record<string, string> = {};
  const eq = equivalents[path];
  if (eq) {
    langs.ar = SITE + eq;
    langs.en = SITE + "/en" + (eq === "/" ? "" : eq);
    langs["zh-Hans"] = SITE + "/zh" + (eq === "/" ? "" : eq);
  }
  for (const l of GAP_LANGS) langs[l] = gapUrl(l, path);
  langs["x-default"] = eq ? SITE + eq : gapUrl("ur", path);
  return langs;
}

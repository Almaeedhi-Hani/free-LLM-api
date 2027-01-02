import { MetadataRoute } from "next";
import { services } from "@/lib/service-catalog";
import { localizedPath } from "@/lib/site-language";
import { siteUrl } from "@/lib/site-seo";
import {getPublicReadContent as getContent} from "@/lib/content-store";
import {approvedEditorial} from "@/lib/editorial-workflow";
import {residencyContentReviewedAt} from "@/lib/premium-residency-content";
import {GAP_LANGS,gapPaths,gapUrl,gapAlternates} from "@/lib/gap-languages";
export const dynamic = "force-dynamic";
// The shared public HTML and localized knowledge copy were revised on this date.
const copyRevision='2026-12-05';
const radarRevisionPaths=new Set(['/packages','/guides/company-formation-cost','/guides/company-formation-timeline','/guides/jeddah-company-formation','/guides/remote-company-setup-non-residents','/guides/saudi-arabia-vs-uae-company-formation','/guides/chinese-investor-guide','/guides/construction-company-setup-saudi-foreign-investor','/guides/logistics-company-setup-saudi-foreign-investor','/guides/manufacturing-factory-setup-saudi-foreign-investor','/guides/company-liquidation-closure-saudi-foreign-owner',...services.map(s=>`/services/${s.slug}`)]);
// Verified production publication times for material, shared service revisions.
const serviceCopyRevisions: Record<string, string> = {
  "/services/misa-license": "2026-12-13T03:36:09.085Z", // #536: official registration checklist source
  "/services/company-formation": "2026-12-13T21:48:09.825Z", // #555: applicant-specific checklist across all three languages
  "/services/corporate-banking": "2026-12-13T07:04:41.677Z", // #541: scoped SAMA 300.2.2 answer
};
// Verified publication times for material revisions to a single localized guide.
const guideCopyRevisions: Partial<Record<string, string>> = {
  "/en/insights/misa-license-verification-guide": "2026-12-15T04:04:50.746Z", // #569: official registration-number verification instructions
};
function latest(values: (string | undefined)[]): string {
  let best: { value: string; epoch: number } | undefined;
  for (const value of values) {
    if (!value) continue;
    const epoch = Date.parse(value);
    if (Number.isFinite(epoch) && (!best || epoch > best.epoch)) best = { value, epoch };
  }
  if (!best) return copyRevision;
  // Next renders strings as-is. Normalize database timestamps to sitemap W3C form.
  return /^\d{4}-\d{2}-\d{2}$/.test(best.value)
    ? best.value
    : new Date(best.epoch).toISOString();
}
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await getContent();
  const paths = ["/", "/packages", "/faq", "/guides/company-formation-cost", "/guides/company-formation-timeline", "/guides/jeddah-company-formation", "/guides/chinese-investor-guide", "/cities/riyadh", "/cities/dammam", "/cities/khobar", "/cities/makkah", "/cities/madinah", "/cities/taif", "/guides/remote-company-setup-non-residents", "/guides/saudi-arabia-vs-uae-company-formation", "/guides/saudi-corporate-tax-vat-foreign-companies", "/guides/saudi-company-annual-compliance-calendar", "/guides/regional-headquarters-saudi-arabia-rhq", "/guides/general-manager-iqama-hiring-saudi-arabia", "/guides/llc-vs-branch-saudi-foreign-company", "/guides/trading-company-100-foreign-ownership-saudi", "/guides/saudi-special-economic-zones-foreign-investor", "/guides/ecommerce-company-saudi-arabia-foreign-investor", "/guides/it-company-setup-saudi-arabia-foreign-investor", "/guides/restaurant-company-setup-saudi-arabia-foreign-investor", "/guides/virtual-office-national-address-saudi", "/guides/accounting-e-invoicing-fatoora-saudi", "/guides/share-transfer-foreign-partner-saudi", "/guides/single-owner-foreign-company-saudi", "/guides/branch-vs-subsidiary-saudi", "/guides/premium-residency-investor-entrepreneur-saudi", "/guides/corporate-bank-account-saudi-arabia-foreign-company", "/guides/annual-running-costs-saudi-company-year-two", "/guides/saudization-nitaqat-foreign-company-hiring", "/guides/documents-attestation-apostille-saudi-company-formation", "/guides/misa-entrepreneur-licence-startup-saudi-arabia", "/guides/bahrain-vs-saudi-arabia-company-setup-cost", "/guides/china-odi-apostille-documents-saudi-company", "/guides/saudi-trade-name-trademark-chinese-brand", "/guides/saber-certification-import-saudi-company", "/guides/etimad-government-tenders-foreign-company-saudi", "/guides/saudi-profit-repatriation-china-tax-treaty", "/guides/saudi-corporate-bank-account-signatory-ubo", "/guides/official-ai-information", "/guides/construction-company-setup-saudi-foreign-investor","/guides/logistics-company-setup-saudi-foreign-investor","/guides/manufacturing-factory-setup-saudi-foreign-investor","/guides/company-liquidation-closure-saudi-foreign-owner", "/external-articles", ...services.map((s) => `/services/${s.slug}`)];
  const baseEntries = paths.flatMap((path) =>
    (["ar", "en", "zh"] as const).map((lang) => ({
      url: siteUrl + localizedPath(lang, path),
      lastModified: latest([radarRevisionPaths.has(path)?'2026-12-29':copyRevision,serviceCopyRevisions[path],path==='/'||path==='/faq'?content.updatedAt:undefined,path==='/services/premium-residency'?residencyContentReviewedAt:undefined,...approvedEditorial(content.editorialItems,lang).filter(e=>path==='/'?(e.kind==='home'||e.kind==='trust'):path==='/packages'?e.kind==='packages':path.startsWith('/services/')?e.kind==='service'&&e.target===path.slice(10):false).map(e=>e.updatedAt||e.reviewedAt)]),
      changeFrequency: "weekly" as const,
      priority: path === "/" ? 1 : 0.8,
      alternates: {
        languages: {
          ar: siteUrl + path,
          en: siteUrl + localizedPath("en", path),
          "zh-Hans": siteUrl + localizedPath("zh", path),
          ...(gapPaths.includes(path.replace(/^\//,""))?Object.fromEntries(GAP_LANGS.map(l=>[l,gapUrl(l,path.replace(/^\//,""))])):{}),
          "x-default": siteUrl + path,
        },
      },
    })),
  );
  const guideEntries = (["ar","en","zh"] as const).flatMap(lang=>{
    const entries=approvedEditorial(content.editorialItems,lang).filter(x=>(x.kind==="guide"||x.kind==="comparison")&&x.slug);
    return entries.map(e=>({url:siteUrl+localizedPath(lang,"/insights/"+e.slug),lastModified:latest([copyRevision,guideCopyRevisions[localizedPath(lang,"/insights/"+e.slug)],e.updatedAt||e.reviewedAt||content.updatedAt]),changeFrequency:"monthly" as const,priority:0.7,alternates:{languages:Object.fromEntries((["ar","en","zh"] as const).filter(l=>approvedEditorial(content.editorialItems,l).some(x=>(x.kind==='guide'||x.kind==='comparison')&&x.slug===e.slug)).map(l=>[l==='zh'?'zh-Hans':l,siteUrl+localizedPath(l,"/insights/"+e.slug)]))}}));
  });
  const hubLocales = (["ar","en","zh"] as const).filter(lang=>approvedEditorial(content.editorialItems,lang).some(e=>e.kind==="guide"||e.kind==="comparison"));
  const hubLanguages=Object.fromEntries(hubLocales.map(lang=>[lang==="zh"?"zh-Hans":lang,siteUrl+localizedPath(lang,"/insights")]));
  const hubEntries = hubLocales.map(lang=>({url:siteUrl+localizedPath(lang,"/insights"),lastModified:latest([content.updatedAt]),changeFrequency:"weekly" as const,priority:0.75,alternates:{languages:hubLanguages}}));
  const gapEntries=GAP_LANGS.flatMap(lang=>gapPaths.map(path=>({url:gapUrl(lang,path),lastModified:path==="guides/company-liquidation-closure-saudi-foreign-owner"?"2027-01-02":path==="guides/manufacturing-factory-setup-saudi-foreign-investor"?"2027-01-01":path==="guides/logistics-company-setup-saudi-foreign-investor"?"2026-12-31":path==="guides/construction-company-setup-saudi-foreign-investor"?"2026-12-30":"2026-12-29",changeFrequency:"weekly" as const,priority:path===""?0.95:0.8,alternates:{languages:gapAlternates(path)}})));
  return [...baseEntries,...hubEntries,...guideEntries,...gapEntries];
}

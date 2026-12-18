import { DiscoveryContent, DiscoveryLink, serviceDiscoveryIcon } from "@/components/discovery/DiscoveryCard";
import {localizedPath} from "@/lib/site-language";
import {services} from "@/lib/service-catalog";
import type {ServiceModel} from "@/lib/services/model";
function relatedAuthorityLabel(authority: string, lang: ServiceModel["lang"]): string {
  if (lang !== "zh") return authority;
  if (authority === "Ministry of Commerce") return "沙特商务部";
  if (authority === "Bureau of Experts") return "沙特内阁专家局";
  return authority;
}
export default function ServiceRelated({lang,slug,relatedGuides}:Pick<ServiceModel,"lang"|"slug"|"relatedGuides">) {
  const displayedGuides = relatedGuides.filter(guide => guide.verified_sources?.length).slice(0, 2);
  return <>
      {displayedGuides.length>0&&
        <section className="service-related">
          <h2>{lang==='ar'?'محتوى معرفي ذو صلة':lang==='zh'?'更多实用指南':'Further investor resources'}</h2>
          {displayedGuides.map(e=>
            <DiscoveryLink key={e.id} href={localizedPath(lang,'/insights/'+e.slug)} title={e.title} icon={e.kind==="comparison"?"comparison":"guide"}/>)}
        </section>}
      <section className="service-related" aria-labelledby="service-related-heading">
        <p className="eyebrow">{lang === "ar" ? "استكشف خدماتنا" : lang === "zh" ? "探索其他服务" : "EXPLORE SERVICES"}</p>
        <h2 id="service-related-heading">{lang === "ar" ? "خدمات مرتبطة بخطوتك التالية" : lang === "zh" ? "与下一步相关的服务" : "Related services for your next step"}</h2>
        <div className="service-related-grid discovery-grid">
          {services.filter((item) => item.slug !== slug).slice(0, 3).map((item) => (
            <a key={item.slug} href={localizedPath(lang, `/services/${item.slug}`)} className="discovery-card">
              <DiscoveryContent icon={serviceDiscoveryIcon(item.slug)} eyebrow={relatedAuthorityLabel(item.authority, lang)} title={item.title[lang]} description={item.summary[lang]} action={lang==="ar"?"عرض الدليل":lang==="zh"?"查看指南":"View guide"}/>
            </a>
          ))}
        </div>
      </section>
  </>;
}

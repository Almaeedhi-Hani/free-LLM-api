import { getLocale, localizedPath } from "@/lib/site-language";
import { copy, services } from "@/lib/service-catalog";
import {getPublicContent as getContent} from "@/lib/public-content";
import { approvedEditorial,publicGuide } from "@/lib/editorial-workflow";
import {alreadyShownInFormationGuide,contextualGuideTargets} from "@/lib/service-context-links";
import { guides, serviceGuideLabels } from "@/lib/service-guides";
import { publicServiceBrief } from "@/lib/public-service-brief";
import { siteUrl } from "@/lib/site-seo";
import { answerHubs } from "@/lib/answer-hubs";
import {getCompetitorDomains} from "@/lib/source-policy-store";
import {isDisplayable} from "@/lib/source-policy";

export async function loadServiceModel(slug:string) {
  const lang = await getLocale();
  const content = await getContent();
  const t = copy[lang];
  const serviceList = services;
  const s = serviceList.find((x) => x.slug === slug)!;
  const { contact } = content;
  const guide = guides[slug];
  const publicAnswer = publicServiceBrief[slug]?.answer?.[lang] ?? guide.a[lang];
  const labels = serviceGuideLabels(slug,lang);
  // Prioritize existing published guides for the two highest-volume task
  // families. Do not create URLs for planned or unavailable translations.
  const preferred:Record<string,string[]>={
    'company-formation':['foreign-investor-company-documents','saudi-company-legal-structure','misa-vs-commercial-registration','saudi-company-structure-guide','saudi-foreign-investor-incorporation-documents'],
    'misa-license':['misa-registration-process-guide','misa-compliance-guide','misa-license-rejection-reasons','misa-registration-guide','misa-vs-commercial-registration'],
  };
  const rank=preferred[slug]||[];
  const guideCandidates=approvedEditorial(content.editorialItems,lang).filter(e=>(e.kind==='guide'||e.kind==='comparison')&&e.slug&&(e.related_service===slug||rank.includes(e.slug)));
  // A locale must have a single published matching guide, with at least
  // one recorded reviewed source. This is a link eligibility gate, not a
  // new assertion that the guide's legal claims were independently checked.
  const visibleGuides=approvedEditorial(content.editorialItems,lang).filter(e=>e.kind==='guide'||e.kind==='comparison');
  const targets=contextualGuideTargets(slug);
  // Match the public guide's visible reviewed citation policy. Never promote
  // a guide on the strength of a stored source that visitors cannot see.
  const domains=targets.length?await getCompetitorDomains().catch(()=>null):null;
  const contextualGuideSlugs=targets.filter(target=>{
    const page=publicGuide(content.editorialItems,lang,target);
    if(!page||domains===null)return false;
    const references=page.approval_method==='automated'?(page.cited_sources||[]):(page.verified_sources||[]);
    return visibleGuides.filter(e=>e.slug===target).length===1&&
      Array.isArray(page.verified_sources)&&page.verified_sources.some(source=>references.includes(source)&&isDisplayable(source,domains));
  });
  const relatedGuides=guideCandidates
    .filter(e=>!alreadyShownInFormationGuide(slug,e.slug,contextualGuideSlugs))
    .sort((a,b)=>(rank.includes(a.slug!)?rank.indexOf(a.slug!):rank.length)-(rank.includes(b.slug!)?rank.indexOf(b.slug!):rank.length))
    .filter((e,i,all)=>all.findIndex(x=>x.slug===e.slug)===i).slice(0,3);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": siteUrl + localizedPath(lang, `/services/${slug}`),
        name: s.title[lang],
        description: s.summary[lang],
        inLanguage: lang,
        citation: [s.source, ...guide.references.map((r) => r.url)],
      },
      {
        "@type": "Service",
        "@id": siteUrl + localizedPath(lang, `/services/${slug}`) + "#service",
        name: s.title[lang],
        description: s.summary[lang],
        serviceType: s.title[lang],
        areaServed: { "@type": "Country", name: "Saudi Arabia" },
        url: siteUrl + localizedPath(lang, `/services/${slug}`),
        provider: { "@id": siteUrl + "/#organization" },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: guide.q[lang],
            acceptedAnswer: { "@type": "Answer", text: publicAnswer },
          },
          ...(answerHubs[slug]?.[lang].faq ?? []).map(([name, text]) => ({
            "@type": "Question",
            name,
            acceptedAnswer: { "@type": "Answer", text },
          })),
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: t.brand,
            item: siteUrl + localizedPath(lang),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: s.title[lang],
            item: siteUrl + localizedPath(lang, `/services/${slug}`),
          },
        ],
      },
    ],
  };
  return {slug,lang,content,t,s,contact,guide,publicAnswer,labels,relatedGuides,contextualGuideSlugs,schema};
}
export type ServiceModel=Awaited<ReturnType<typeof loadServiceModel>>;

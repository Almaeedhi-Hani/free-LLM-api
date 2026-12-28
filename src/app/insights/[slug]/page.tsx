import {conciseGuideSection,conciseInsightText,removeRepeatedFormationDocsSummary,consultationLabel,consultationPath} from '@/lib/concise-public-text';
import {whatsAppUrlForLanguage} from '@/lib/whatsapp-contacts';
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import ArrowUpRight from "@/components/ArrowUpRight";
import {DiscoveryLink} from "@/components/discovery/DiscoveryCard";
import {getLocale,localizedPath} from "@/lib/site-language";
import {getPublicContent as getContent} from "@/lib/public-content";
import {publicGuide,approvedEditorial} from "@/lib/editorial-workflow";
import {siteUrl} from "@/lib/site-seo";
import {guideRouteIdentity} from "@/lib/guide-route-identity";
import {getCompetitorDomains} from "@/lib/source-policy-store";
import {isDisplayable,isWhitelistedOfficial} from "@/lib/source-policy";
import {misaRegistrationCheck,misaStatusInquiry} from "@/lib/misa-status-inquiry";
import {topicRelatedLiveNodes,siteTopicPath} from "@/lib/content-tree";
const guideConsultations: Readonly<Record<string, Record<"ar"|"en"|"zh", readonly [string,string]> | undefined>> = {
  "misa-registration-process-guide": {
    "ar": [
      "يمكن لمستشارنا مراجعة نشاطك وهيكل الملكية وتحديد الموافقات التي قد تحتاجها قبل بدء التسجيل.",
      "ناقش مسار تسجيلك"
    ],
    "en": [
      "An adviser can review your activity and ownership structure and identify approvals you may need before starting registration.",
      "Discuss your registration route"
    ],
    "zh": [
      "在启动登记前，顾问可协助梳理您的经营活动、股权结构及可能涉及的审批。",
      "咨询投资登记路径"
    ]
  },
  "foreign-investor-company-documents": {
    "ar": [
      "يمكن لفريقنا مراجعة مستندات الشركة والشركاء وتحديد ما ينقص ملفك قبل التقديم.",
      "اطلب مراجعة مستنداتك"
    ],
    "en": [
      "Our team can review your company and shareholder documents and flag gaps in your file before you apply.",
      "Request a document review"
    ],
    "zh": [
      "我们的团队可在您提交申请前核对公司与股东材料，并指出缺项。",
      "预约材料审查"
    ]
  },
  "misa-license-verification-guide": {
    "ar": [
      "إذا كانت نتيجة التحقق غير واضحة أو لم تطابق بياناتك، نساعدك في فهمها وتحديد ما يحتاج متابعة.",
      "ناقش نتيجة التحقق"
    ],
    "en": [
      "If your verification result is unclear or does not match your records, we can help you interpret it and identify what needs follow-up.",
      "Discuss your verification result"
    ],
    "zh": [
      "如查验结果不清楚或与您的资料不符，我们可协助解读结果并梳理后续事项。",
      "咨询查验结果"
    ]
  }
};

export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params;
 const lang=await getLocale(),content=await getContent(),page=publicGuide(content.editorialItems,lang,slug);
 if(!page)return {robots:{index:false,follow:false}};
 const identity=guideRouteIdentity(lang,page.slug,page.title,siteUrl);
 if(!identity)return {robots:{index:false,follow:false}};
 const url=identity.url;
 const languageAlternates=Object.fromEntries((["ar","en","zh"] as const).filter(l=>Boolean(publicGuide(content.editorialItems,l,slug))).map(l=>[l==="zh"?"zh-Hans":l,siteUrl+localizedPath(l,"/insights/"+page.slug)]));
 return {title:page.title+" | جسور الاستثمار Jusur Investment",description:page.summary,alternates:{canonical:url,languages:languageAlternates,types:{'text/markdown':siteUrl+'/llms/'+lang+'/insights/'+page.slug+'.md'}},openGraph:{title:page.title,description:page.summary,url},robots:{index:true,follow:true}};
}
export default async function InsightDetail({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const lang=await getLocale(),content=await getContent(),page=publicGuide(content.editorialItems,lang,slug);
 if(!page)return notFound();
 const identity=guideRouteIdentity(lang,page.slug,page.title,siteUrl);
 if(!identity)return notFound();
 const url=identity.url;
 // Fail closed: if live competitor data is unavailable, no external references render.
 const loadedDomains=await getCompetitorDomains().catch(()=>null);
 const competitorDomains=loadedDomains||[];
 const registrationCheck=misaRegistrationCheck(lang,page.slug,loadedDomains);
 const statusInquiry=misaStatusInquiry(lang,page.slug,loadedDomains);
 const referenceCandidates=page.approval_method==='automated'?(page.cited_sources||[]):(page.verified_sources||[]);
 const visibleReferences=loadedDomains===null?[]:referenceCandidates.filter(source=>isDisplayable(source,competitorDomains));
 // Only cite reviewed sources actually displayed to visitors. Automated
 // guides can have different cited_sources and verified_sources lists.
 const visibleVerified=Array.from(new Set((page.verified_sources||[]).filter(source=>visibleReferences.includes(source))));
 const hasLiveHub=approvedEditorial(content.editorialItems,lang).some(e=>e.kind==="guide"||e.kind==="comparison");
 const safeLiveTopicRoute=(route:string|null)=>Boolean(route&&(route!=="/insights"||hasLiveHub));
 const lead=conciseInsightText(page.summary,page.title,'',lang);
 const article={"@type":"Article",headline:page.title,description:lead,inLanguage:lang==="zh"?"zh-Hans":lang,url,datePublished:page.reviewedAt,dateModified:page.updatedAt||page.reviewedAt,...(visibleVerified.length?{citation:visibleVerified}:{})};
 const breadcrumbs=identity.breadcrumbs;
 const schema={"@context":"https://schema.org","@graph":[article,breadcrumbs]};
 const preparedParagraphs=page.body.split(/\n\s*\n/).filter(Boolean).map(paragraph=>conciseInsightText(paragraph,page.title,'',lang));
 const preparedSections=(page.sections||[]).map(section=>conciseGuideSection(section,page.title,lang));
 const {paragraphs:paragraphList,sections}=removeRepeatedFormationDocsSummary(page.slug,lang,lead,preparedParagraphs,preparedSections);
 const detailCount=paragraphList.length+sections.reduce((count,section)=>count+1+(section.subsections?.length||0),0);
 const fullGuide=detailCount>2;
 const guideDetails=<>
   {paragraphList.map((paragraph,i)=><p key={i}>{paragraph}</p>)}
   {sections.map((section,i)=><section key={i}><h2>{section.h2}</h2>{section.body&&<p>{section.body}</p>}{section.subsections.map((sub,j)=><div key={j}><h3>{sub.h3}</h3>{sub.body&&<p>{sub.body}</p>}</div>)}</section>)}
 </>;
 const detailLabel={ar:'عرض تفاصيل الدليل',en:'Show guide details',zh:'查看指南详情'}[lang];
 const guideConsultation=typeof page.slug==='string'&&Object.prototype.hasOwnProperty.call(guideConsultations,page.slug)?guideConsultations[page.slug]?.[lang]:undefined;
 const faqLink={ar:'الأسئلة الشائعة للمستثمرين',en:'Investor FAQs',zh:'投资者常见问题'}[lang];
 return <article className="service-detail service-editorial section-wrap investor-article">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
  <a className="breadcrumb" href={localizedPath(lang,"/insights")}>{lang==="ar"?"الأدلة":lang==="zh"?"指南":"Guides"} <ArrowUpRight /></a>
  <p className="eyebrow">{page.kind==="comparison"?(lang==="ar"?"مقارنة عملية":lang==="zh"?"实用对比":"PRACTICAL COMPARISON"):(lang==="ar"?"دليل المستثمر":lang==="zh"?"投资者指南":"INVESTOR GUIDE")}</p>
  <h1>{page.title}</h1><p className="detail-lead" data-insight-brief>{lead}</p>
  {registrationCheck&&<section className="source-panel service-reference-panel" aria-labelledby="misa-registration-check">
   <h2 id="misa-registration-check">{registrationCheck.heading}</h2>
   <p>{registrationCheck.description}</p>
   <a href={registrationCheck.url}>{registrationCheck.label} <ArrowUpRight /></a>
  </section>}
  {statusInquiry&&<section className="source-panel service-reference-panel" aria-labelledby="misa-status-inquiry">
   <h2 id="misa-status-inquiry">{statusInquiry.heading}</h2>
   <p>{statusInquiry.description}</p>
   <a href={statusInquiry.url}>{statusInquiry.label} <ArrowUpRight /></a>
  </section>}
  {guideConsultation&&<p data-insight-consult-context>{guideConsultation[0]}</p>}
  <p><a className="action-primary" data-insight-consult href={whatsAppUrlForLanguage(content.contact,lang)||consultationPath[lang]}>{guideConsultation?.[1]??consultationLabel[lang]} <ArrowUpRight /></a></p>
  <div className="detail-columns"><section className="investor-guide-body">
   {fullGuide?<details data-insight-details><summary>{detailLabel}</summary><div>{guideDetails}</div></details>:guideDetails}
   {(page.internal_links?.length||page.topic_node_id)&&<nav aria-label={lang==="ar"?"مواضيع مرتبطة":lang==="zh"?"相关主题":"Related investor topics"}>
    <h2>{lang==="ar"?"مسارات مرتبطة":lang==="zh"?"相关服务":"Related investor services"}</h2>
    {(page.internal_links?.length
      ?page.internal_links.slice(0,5).filter(link=>safeLiveTopicRoute(siteTopicPath(link.node_id))).map(link=>({id:link.node_id,href:siteTopicPath(link.node_id)!,anchor:link.anchor}))
      :topicRelatedLiveNodes(page.topic_node_id||"").filter(node=>safeLiveTopicRoute(node.route)).slice(0,4).map(node=>({id:node.id,href:node.route!,anchor:node.primary_keyword[lang]}))
    ).map(link=><DiscoveryLink key={link.id} href={localizedPath(lang,link.href)} title={link.anchor}/>)}
   </nav>}
  </section><aside className="source-panel service-reference-panel">
   <h2>{page.approval_method==="automated"?(lang==="ar"?"المراجع":lang==="zh"?"参考资料":"References"):(lang==="ar"?"المراجع التي راجعها المحرر":lang==="zh"?"经编辑审阅的资料":"Editor-reviewed references")}</h2>
   {visibleReferences.map((source,i)=><a key={source} href={source} target="_blank" rel={isWhitelistedOfficial(source,competitorDomains)?"noopener noreferrer":"nofollow noopener noreferrer"}>{lang==="ar"?"المصدر":lang==="zh"?"来源":"Source"} {i+1} <ArrowUpRight /></a>)}
  </aside></div>
  <DiscoveryLink icon="comparison" href={localizedPath(lang,"/packages")+"?from="+encodeURIComponent(localizedPath(lang,"/insights/"+page.slug))} title={lang==="ar"?"قارن الباقات وأسعارها":lang==="zh"?"比较套餐价格":"Compare packages and prices"}/>
  <p><a href={localizedPath(lang,"/faq")}>{faqLink}</a></p>
 </article>;
}

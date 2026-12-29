import CostCalculator from "./CostCalculator";
import { localizedPath, type Locale } from "@/lib/site-language";
import { gapAlternatesFor } from "@/lib/site-seo";
import AnswerHub from "@/components/AnswerHub";
import type { AnswerHub as Hub } from "@/lib/answer-hubs";
import PackagePriceBlock from "@/components/PackagePriceBlock";
export type Section={h:string;p:string[]};
export default function GuidePage({lang,title,lead,sections,calc=false,hub}:{lang:Locale;title:string;lead:string;sections:Section[];calc?:boolean;hub?:Hub}){
 const links={ar:[["/guides/company-formation-cost","تكلفة التأسيس سنة أولى"],["/guides/jeddah-company-formation","تأسيس شركة في جدة"],["/packages","الباقات والأسعار"],["/services/company-formation","خطوات تأسيس الشركة"],["/services/corporate-banking","فتح حساب بنكي للشركات"],["/guides/saudi-arabia-vs-uae-company-formation","السعودية مقابل الإمارات"],["/guides/chinese-investor-guide","دليل المستثمر الصيني"],["/guides/construction-company-setup-saudi-foreign-investor","شركة مقاولات"],["/guides/logistics-company-setup-saudi-foreign-investor","شركة لوجستية"],["/faq","الأسئلة الشائعة"]],
 en:[["/guides/company-formation-cost","First-year formation cost"],["/guides/jeddah-company-formation","Setting up in Jeddah"],["/packages","Packages & prices"],["/services/company-formation","Company formation steps"],["/services/corporate-banking","Corporate bank account"],["/guides/saudi-arabia-vs-uae-company-formation","Saudi Arabia vs UAE"],["/guides/chinese-investor-guide","Chinese investor guide"],["/guides/construction-company-setup-saudi-foreign-investor","Construction company"],["/guides/logistics-company-setup-saudi-foreign-investor","Logistics company"],["/faq","FAQs"]],
 zh:[["/guides/chinese-investor-guide","中国投资者指南"],["/guides/company-formation-cost","第一年设立费用"],["/packages","套餐与价格"],["/services/company-formation","公司设立流程"],["/services/corporate-banking","企业银行开户"],["/guides/saudi-arabia-vs-uae-company-formation","沙特与阿联酋比较"],["/guides/construction-company-setup-saudi-foreign-investor","建筑承包公司"],["/guides/logistics-company-setup-saudi-foreign-investor","物流公司"],["/faq","常见问题"]]}[lang];
 const schema={"@context":"https://schema.org","@type":"Article",headline:title,description:lead,inLanguage:lang==="zh"?"zh-Hans":lang,author:{"@id":"https://free-llm-api-1-didl.onrender.com/#organization"}};
 return <article className="guide-page"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
 <h1>{title}</h1><p className="guide-lead">{lead}</p><PackagePriceBlock lang={lang}/>{hub&&<AnswerHub hub={hub}/> }
 {sections.map(s=><section key={s.h}><h2>{s.h}</h2>{s.p.map((x,i)=><p key={i}>{x}</p>)}</section>)}
 {calc&&<CostCalculator lang={lang}/>}
 <nav className="guide-links" aria-label="Related guides" data-nosnippet>{links.map(([href,label])=><a key={href} href={localizedPath(lang,href)}>{label}</a>)}</nav>
 </article>;
}
export function guideMeta(lang:Locale,path:string,title:string,description:string){
 const base="https://free-llm-api-1-didl.onrender.com";
 return {title,description,alternates:{canonical:base+localizedPath(lang,path),languages:{ar:base+path,en:base+"/en"+path,"zh-Hans":base+"/zh"+path,...gapAlternatesFor(path),"x-default":base+path}},
 openGraph:{title,description,url:base+localizedPath(lang,path),type:"article" as const,images:[{url:base+"/media/riyadh-monochrome.webp",width:1600,height:1067,alt:"Jusur Investment — Saudi Arabia"}]},twitter:{card:"summary_large_image" as const,title,description,images:[base+"/media/riyadh-monochrome.webp"]},robots:{index:true,follow:true,"max-snippet":-1}};
}

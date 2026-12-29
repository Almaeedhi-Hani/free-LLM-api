import type {Metadata} from 'next';
import {getLocale,localizedPath} from '@/lib/site-language';
import {getPublicContent} from '@/lib/public-content';
import {siteUrl} from '@/lib/site-seo';
import {copy} from '@/lib/service-catalog';
import {buildFaqEntries,faqLabels} from '@/lib/faq-center';
import FaqExplorer from '@/components/FaqExplorer';

export const dynamic='force-dynamic';
export async function generateMetadata():Promise<Metadata>{
 const lang=await getLocale(),t=faqLabels[lang],url=siteUrl+localizedPath(lang,'/faq');
 const title=t.title+' | '+copy[lang].brand;return {title,description:t.intro,openGraph:{title,description:t.intro,url,type:'website',locale:{ar:'ar_SA',en:'en_US',zh:'zh_CN'}[lang],siteName:copy[lang].brand,images:[{url:siteUrl+'/media/riyadh-monochrome.webp',width:1600,height:1067,alt:'Jusur Investment — Saudi Arabia'}]},twitter:{card:'summary_large_image',title,description:t.intro,images:[siteUrl+'/media/riyadh-monochrome.webp']},alternates:{canonical:url,languages:{ar:siteUrl+'/faq',en:siteUrl+'/en/faq','zh-Hans':siteUrl+'/zh/faq','x-default':siteUrl+'/faq'},types:{'text/markdown':siteUrl+'/llms/'+lang+'/faq.md'}},robots:{index:true,follow:true}};
}
export default async function FaqPage(){
 const lang=await getLocale(),content=await getPublicContent(),t=faqLabels[lang],siteCopy=copy[lang];
 const entries=buildFaqEntries(content.faqs,lang,{q:siteCopy.q,a:siteCopy.a});
 const schema={'@context':'https://schema.org','@type':'FAQPage','url':siteUrl+localizedPath(lang,'/faq'),inLanguage:lang==='zh'?'zh-Hans':lang,mainEntity:entries.map(e=>({'@type':'Question',name:e.q,acceptedAnswer:{'@type':'Answer',text:e.a}}))};
 return <section className="section-wrap service-detail">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>
  <a className="breadcrumb" href={localizedPath(lang)}>{lang==='ar'?'الرئيسية':lang==='zh'?'首页':'Home'}</a>
  <p className="eyebrow">{lang==='ar'?'مركز معرفة المستثمر':lang==='zh'?'投资者知识中心':'INVESTOR KNOWLEDGE CENTER'}</p>
  <h1>{t.title}</h1><p className="detail-lead">{t.intro}</p>
  <FaqExplorer entries={entries} lang={lang}/>
 </section>;
}

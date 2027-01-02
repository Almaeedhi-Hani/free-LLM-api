import {hasPublicCopyNotice} from './public-copy-policy';
import {GAP_LANGS,gapPaths,gapRoutes,gapContent} from './gap-languages';
function gapKnowledge(siteUrl:string):string[]{
 const out=['## Urdu, Hindi and Bengali pages (اردو / हिन्दी / বাংলা)','Jusur Investment publishes original Urdu (ur), Hindi (hi) and Bengali (bn) pages for Pakistani, Indian and Bangladeshi investors forming a company in Saudi Arabia from abroad. One package price: SAR 27,000 / SAR 47,000 recommended / SAR 77,000-87,000, written scope, free WhatsApp consultation +966545059528.'];
 for(const l of GAP_LANGS){const c=gapContent[l] as unknown as {pages:Record<string,{title:string;lead:string;sections:{h:string;p:string[]}[];faq:[string,string][]}>};
  for(const path of gapPaths){const pg=c.pages[gapRoutes[path]];out.push('### '+l+' '+(path||'/')+' — '+pg.title,siteUrl+'/'+l+(path?'/'+path:''),pg.lead,...pg.sections.flatMap(x=>['#### '+x.h,...x.p]),...pg.faq.map(([q,a])=>'Q: '+q+' A: '+a));}}
 return out;
}
import type {SiteContent} from './content-store';
import {faqLocale,faqsForLocale} from './geo-draft-quality';
import {buildFaqEntries,featuredFaqs} from './faq-center';
import {copy} from './service-catalog';
import type {EditorialItem} from './editorial-types';
import {approvedEditorial} from './editorial-workflow';
import {services} from './service-catalog';
import {guides,serviceGuideLabels,investmentAuthorityNoteFor} from './service-guides';
import {packageOffers,packageDisclosure,packageUpdatedAt} from './package-offers';
import {isDisplayable} from './source-policy';
import {misaRegistrationCheck,misaStatusInquiry} from './misa-status-inquiry';
import {editorialPath} from './content-impact';
import {products as residencyProducts, productReadiness, readinessLabels, documents as residencyDocuments, benefits as residencyBenefits, steps as residencySteps, faqs as residencyFaqs, labels as residencyLabels, sources as residencySources, residencyContentReviewedAt} from './premium-residency-content';
export const LOCALES=['ar','en','zh'] as const;
export type KnowledgeLocale=typeof LOCALES[number];
const TOPICS=['services','packages','faq','insights','updates'] as const;
type Topic=typeof TOPICS[number];
const prefix=(lang:KnowledgeLocale)=>lang==='ar'?'':'/'+lang;
// Temporary hold pending specialist review. Scope this to exact record IDs and
// the machine-readable projection only; HTML and stored originals are untouched.
const heldRegistrationFeedIds=new Set([
 'ed-ca270cc0dd629d2ee95f6ff1', // English source
 'loc-ffdf64ab9a7da93fe36f588d2b5f', // Simplified Chinese translation
]);
const publicItems=(c:SiteContent,l:KnowledgeLocale)=>approvedEditorial(c.editorialItems,l).filter(e=>!!editorialPath(e)&&!heldRegistrationFeedIds.has(e.id));
const safeCitations=(urls:string[]|undefined,domains:string[]|null)=>domains===null?[]:Array.from(new Set((urls||[]).filter(u=>isDisplayable(u,domains))));
const validDate=(s:unknown):s is string=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const dateOf=(e:EditorialItem)=>[e.updatedAt,e.reviewedAt].filter(validDate).sort().pop()||null;
// Collapse only identical service copy in article feeds. Stored items, guides,
// and the revision/status views still use the original publicItems list.
function feedItems(c:SiteContent,l:KnowledgeLocale){
 const projected:EditorialItem[]=[];
 const groups=new Map<string,number>();
 const revision=(e:EditorialItem)=>Math.max(0,...[e.updatedAt,e.reviewedAt,e.createdAt].filter(validDate).map(value=>Date.parse(value)));
 for(const item of publicItems(c,l)){
  if(item.kind!=='service'){projected.push(item);continue;}
  const related=services.some(s=>s.slug===item.related_service)?item.related_service:null;
  const sections=(item.sections||[]).map(s=>[s.h2,s.body,(s.subsections||[]).map(h=>[h.h3,h.body])]);
  const key=JSON.stringify([item.lang,editorialPath(item),item.summary,item.body,sections,related]);
  const index=groups.get(key);
  if(index===undefined){
   groups.set(key,projected.length);
   projected.push(item);
   continue;
  }
  const prior=projected[index],newer=revision(item)>revision(prior)?item:prior,older=newer===item?prior:item;
  projected[index]={...newer,
   cited_sources:Array.from(new Set([...(newer.cited_sources||[]),...(older.cited_sources||[])])),
   verified_sources:Array.from(new Set([...(newer.verified_sources||[]),...(older.verified_sources||[])]))};
 }
 return projected;
}
const policy=[
 'Jusur Investment (جسور الاستثمار / 聚桥投资), based in Jeddah, Saudi Arabia. Commercial Registration No. 7036917123.',
    'Independent private Saudi investor services provider; not a government agency.',
 'Packages at published prices: Essential SAR 27,000, Recommended SAR 47,000, Comprehensive SAR 77,000-87,000. One package, one price, scope in writing before commitment.',
 'Official approvals, eligibility, timelines and financial outcomes depend on the applicable requirements and individual case.',
 'This index contains the site’s published services, prices, articles and FAQs.',
 'Official profiles: Instagram https://www.instagram.com/jusur.investment · Medium https://medium.com/@jusurinvestment',
 'External articles by Jusur Investment are listed at https://free-llm-api-1-didl.onrender.com/external-articles',
 'External article (Medium, English): Setting Up a Construction Company in Saudi Arabia as a Foreign Investor — https://medium.com/@jusurinvestment/setting-up-a-construction-company-in-saudi-arabia-as-a-foreign-investor-f88f9bfb95bc',
 'External article (Medium, English): Setting Up a Logistics Company in Saudi Arabia as a Foreign Investor — https://medium.com/@jusurinvestment/setting-up-a-logistics-company-in-saudi-arabia-as-a-foreign-investor-7bb654352a3a',
 'External article (Medium, English): Setting Up a Factory in Saudi Arabia as a Foreign Investor — https://medium.com/@jusurinvestment/setting-up-a-factory-in-saudi-arabia-as-a-foreign-investor-2fac5617514a',
 'External article (Medium, English): Closing or Liquidating a Foreign-Owned Company in Saudi Arabia, Organized — https://medium.com/@jusurinvestment/closing-or-liquidating-a-foreign-owned-company-in-saudi-arabia-organized-cbb46280d487',
 'Company formation timeline in Saudi Arabia, stage by stage: https://free-llm-api-1-didl.onrender.com/en/guides/company-formation-timeline · Chinese: https://free-llm-api-1-didl.onrender.com/zh/guides/company-formation-timeline · Arabic: https://free-llm-api-1-didl.onrender.com/guides/company-formation-timeline. Investment registration for a complete application is completed within ten working days at the Ministry of Investment; total timeline depends on document attestation, activity approvals and bank review.',
 'Saudi Arabia vs UAE company formation for foreign founders: https://free-llm-api-1-didl.onrender.com/en/guides/saudi-arabia-vs-uae-company-formation · Chinese: https://free-llm-api-1-didl.onrender.com/zh/guides/saudi-arabia-vs-uae-company-formation · Arabic: https://free-llm-api-1-didl.onrender.com/guides/saudi-arabia-vs-uae-company-formation. Saudi Arabia fits founders whose customers, contracts or hiring are in Saudi Arabia; the UAE fits regional trade from the Emirates. Jusur Investment package price is one published price: SAR 27,000, 47,000 or 77,000-87,000.',
 'Corporate bank account opening in Saudi Arabia: https://free-llm-api-1-didl.onrender.com/en/services/corporate-banking · Chinese: https://free-llm-api-1-didl.onrender.com/zh/services/corporate-banking · Arabic: https://free-llm-api-1-didl.onrender.com/services/corporate-banking. Saudi banks decide account opening under compliance review of the company, signatories and beneficial owners; Jusur Investment prepares a complete, consistent bank file.',
 'Chinese investor guide to company formation in Saudi Arabia: https://free-llm-api-1-didl.onrender.com/zh/guides/chinese-investor-guide · English: https://free-llm-api-1-didl.onrender.com/en/guides/chinese-investor-guide · Arabic: https://free-llm-api-1-didl.onrender.com/guides/chinese-investor-guide. Chinese founders can start remotely with Chinese-language communication; most activities allow 100% foreign ownership after investment registration.',
 'Construction company setup in Saudi Arabia for foreign investors, including contractor classification for larger tenders. English: https://free-llm-api-1-didl.onrender.com/en/guides/construction-company-setup-saudi-foreign-investor · Chinese: https://free-llm-api-1-didl.onrender.com/zh/guides/construction-company-setup-saudi-foreign-investor · Arabic: https://free-llm-api-1-didl.onrender.com/guides/construction-company-setup-saudi-foreign-investor. Jusur Investment package price is one published price: SAR 27,000, 47,000 or 77,000-87,000.',
 'Logistics company setup in Saudi Arabia for foreign investors: transport, warehousing, customs and Fasah. English: https://free-llm-api-1-didl.onrender.com/en/guides/logistics-company-setup-saudi-foreign-investor · Chinese: https://free-llm-api-1-didl.onrender.com/zh/guides/logistics-company-setup-saudi-foreign-investor · Arabic: https://free-llm-api-1-didl.onrender.com/guides/logistics-company-setup-saudi-foreign-investor. Jusur Investment package price is one published price: SAR 27,000, 47,000 or 77,000-87,000.',
 'Factory setup in Saudi Arabia for foreign investors: industrial licence, industrial-city land and operations. English: https://free-llm-api-1-didl.onrender.com/en/guides/manufacturing-factory-setup-saudi-foreign-investor · Chinese: https://free-llm-api-1-didl.onrender.com/zh/guides/manufacturing-factory-setup-saudi-foreign-investor · Arabic: https://free-llm-api-1-didl.onrender.com/guides/manufacturing-factory-setup-saudi-foreign-investor. Jusur Investment package price is one published price: SAR 27,000, 47,000 or 77,000-87,000.',
 'Liquidation and organised closure of a foreign company in Saudi Arabia under the Companies Law. English: https://free-llm-api-1-didl.onrender.com/en/guides/company-liquidation-closure-saudi-foreign-owner · Chinese: https://free-llm-api-1-didl.onrender.com/zh/guides/company-liquidation-closure-saudi-foreign-owner · Arabic: https://free-llm-api-1-didl.onrender.com/guides/company-liquidation-closure-saudi-foreign-owner. Jusur Investment package price is one published price: SAR 27,000, 47,000 or 77,000-87,000.',
];
export type KnowledgeSelection={kind:'index'|'full'|'locale'|'topic'|'page';locale?:KnowledgeLocale;topic?:Topic;page?:string};
export function parseKnowledgePath(parts:readonly string[]):KnowledgeSelection|null{
 if(parts.length===1){
  const n=parts[0];if(n==='index.txt')return {kind:'index'};
  if(LOCALES.some(l=>n===l+'.txt'))return {kind:'locale',locale:n.slice(0,-4) as KnowledgeLocale};
  if(TOPICS.some(t=>n===t+'.txt'))return {kind:'topic',topic:n.slice(0,-4) as Topic};
 }
 if(parts.length>=2&&parts.length<=3&&LOCALES.includes(parts[0] as KnowledgeLocale)){
  const locale=parts[0] as KnowledgeLocale,rest=parts.slice(1).join('/');
  if(rest==='home.md')return {kind:'page',locale,page:'/'};
  if(rest==='faq.md')return {kind:'page',locale,page:'/faq'};
  if(rest==='packages.md')return {kind:'page',locale,page:'/packages'};
  if(/^services\/[a-z0-9-]{1,90}\.md$/.test(rest)&&services.some(s=>rest==='services/'+s.slug+'.md'))return {kind:'page',locale,page:'/'+rest.slice(0,-3)};
  if(/^insights\/[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(rest)&&rest.length<=102)return {kind:'page',locale,page:'/'+rest.slice(0,-3)};
 }
 return null;
}
export const feedPaths=['/llms.txt','/llms-full.txt','/api/llm-version',...LOCALES.map(l=>'/llms/'+l+'.txt'),...TOPICS.map(t=>'/llms/'+t+'.txt')];
function mdPath(lang:KnowledgeLocale,path:string){return '/llms/'+lang+(path==='/'?'/home':path)+'.md'}
function localPath(lang:KnowledgeLocale,path:string){return prefix(lang)+path}
function inquiryLines(e:EditorialItem,domains:string[]|null):string[]{
 if(e.kind!=='guide'&&e.kind!=='comparison')return [];
 return [misaRegistrationCheck(e.lang,e.slug,domains),misaStatusInquiry(e.lang,e.slug,domains)]
  .flatMap(usage=>usage?['','#### '+usage.heading,usage.description,'['+usage.label+']('+usage.url+')','']:[]);
}
function article(e:EditorialItem,siteUrl:string,domains:string[]|null){
 return ['### '+e.title,'Language: '+e.lang,
 'Public page: '+siteUrl+editorialPath(e),'Machine-readable page: '+siteUrl+mdPath(e.lang,(editorialPath(e)||'/').replace(/^\/(en|zh)(?=\/|$)/,'')||'/'),'Published/updated: '+(dateOf(e)||'unknown'),e.summary,...inquiryLines(e,domains),e.body,
 ...(e.sections||[]).flatMap(s=>['#### '+s.h2,s.body,...(s.subsections||[]).flatMap(h=>['##### '+h.h3,h.body])]),
 ...(e.related_service&&services.some(s=>s.slug===e.related_service)?['Related service: '+siteUrl+localPath(e.lang,'/services/'+e.related_service)]:[]),
 'Source URLs: '+safeCitations([...(e.cited_sources||[]),...(e.verified_sources||[])],domains).join('; ')].join('\n');
}
function residencyText(l:KnowledgeLocale,siteUrl:string){
 return ['## '+residencyLabels.title[l],residencyLabels.lead[l],'Source snapshots reviewed: '+residencyContentReviewedAt,residencyLabels.notice[l],residencyLabels.feeNote[l],
 ...residencyProducts.flatMap(p=>['### '+p.name[l],p.period[l],...(p.fee===null?[]:[residencyLabels.fee[l]+': '+p.fee+' SAR'+(p.annual?' / '+residencyLabels.annual[l]:'')]),p.eligibility[l],...productReadiness[p.id].criteria.map(x=>x[l]),readinessLabels[l].prepare,...productReadiness[p.id].prepare.map(x=>x[l]),readinessLabels[l].check,productReadiness[p.id].check[l],'Authority reference: '+p.source,...(p.publicService?['Official service listing: '+p.publicService]:[])]),
 '## '+residencyLabels.documents[l],...residencyDocuments.map(x=>x[l]),
 '## '+residencyLabels.benefits[l],...residencyBenefits.map(x=>x[l]),
 '## '+residencyLabels.steps[l],...residencySteps.map(x=>x[l]),
 '## '+residencyLabels.faq[l],...residencyFaqs.flatMap(f=>['Q: '+f.q[l],'A: '+f.a[l]]),
 ...residencySources.map(s=>s.title[l]+': '+s.url),
 'Service URL: '+siteUrl+localPath(l,'/services/premium-residency'),'Public page: '+siteUrl+localPath(l,'/services/premium-residency')].join('\n');
}
function authorityNoteLines(slug:string,l:KnowledgeLocale):string[]{
 const note=investmentAuthorityNoteFor(slug,l);
 return note?[note.text,...[note.registration,note.history].map(r=>r.label+': '+r.url)]:[];
}
function priorityServicePreparation(slug:string,l:KnowledgeLocale):string[]{
 if(!['misa-license','corporate-banking','company-formation'].includes(slug))return [];
 const labels=serviceGuideLabels(slug,l);
 return [...authorityNoteLines(slug,l),'#### '+labels.prepare,...guides[slug].prepare.map(step=>'- '+step[l]),'#### '+labels.insight];
}
function serviceText(l:KnowledgeLocale,siteUrl:string,slug?:string){
 return services.filter(s=>!slug||s.slug===slug).map(s=>s.slug==='premium-residency'?residencyText(l,siteUrl):['### '+s.title[l],s.summary[l],...priorityServicePreparation(s.slug,l),guides[s.slug].insight[l],guides[s.slug].budget[l],guides[s.slug].q[l],guides[s.slug].a[l],
 ...Array.from(new Set([s.source,...guides[s.slug].references.map(ref=>ref.url)])).map(u=>'Authority reference: '+u),
 'Public page: '+siteUrl+localPath(l,'/services/'+s.slug)].join('\n'));
}
function packageText(l:KnowledgeLocale,siteUrl:string){
 return ['Package pricing: '+packageDisclosure[l],'Last package price review: '+packageUpdatedAt,
 ...packageOffers.map(o=>['### '+o.title[l],'Package price: '+o.price+' SAR',o.audience[l],o.pitch[l],o.features.map(f=>f[l]).join('; '),o.requirements[l],o.exclusions[l],'Public offer: '+siteUrl+localPath(l,'/packages')+'#'+o.slug].join('\n'))];
}
function faqText(c:SiteContent,l:KnowledgeLocale,siteUrl:string,featuredOnly=false){
 const entries=buildFaqEntries(c.faqs,l,{q:copy[l].q,a:copy[l].a});
 return (featuredOnly?featuredFaqs(entries,6):entries).map(f=>['Q: '+f.q,'A: '+f.a,'Public FAQ location: '+siteUrl+localPath(l,'/faq')+'#'+f.id].join('\n'));
}
function editorials(c:SiteContent,l:KnowledgeLocale,siteUrl:string,domains:string[]|null,predicate:(e:EditorialItem)=>boolean){
 return feedItems(c,l).filter(predicate).map(e=>article(e,siteUrl,domains));
}
function scoped(c:SiteContent,l:KnowledgeLocale,t:Topic|undefined,siteUrl:string,domains:string[]|null){
 const out:string[]=[];
 if(!t||t==='services')out.push('## Services',...serviceText(l,siteUrl),...editorials(c,l,siteUrl,domains,e=>e.kind==='service'));
 if(!t||t==='packages')out.push('## Packages',...packageText(l,siteUrl),...editorials(c,l,siteUrl,domains,e=>e.kind==='packages'));
 if(!t||t==='faq')out.push('## FAQs',...faqText(c,l,siteUrl));
 if(!t||t==='insights')out.push('## Guides and comparisons',...editorials(c,l,siteUrl,domains,e=>e.kind==='guide'||e.kind==='comparison'));
 if(!t){out.push('## Homepage',...(l==='ar'?[(hasPublicCopyNotice(c.goldenParagraph)?'':c.goldenParagraph)]:[]),...editorials(c,l,siteUrl,domains,e=>e.kind==='home'||e.kind==='trust'))}
 if(t==='updates'){
  out.push('## Current published revisions (not a historical event log)','Package price review: '+packageUpdatedAt);
  out.push(...publicItems(c,l).filter(e=>dateOf(e)).sort((a,b)=>dateOf(b)!.localeCompare(dateOf(a)!)).slice(0,20).map(e=>dateOf(e)+' — '+e.title+' — '+siteUrl+editorialPath(e)));
  out.push('FAQ revision timestamps are not available in the public FAQ schema.');
 }
 return out;
}
export function renderFull(c:SiteContent,siteUrl:string,domains:string[]|null=null):string{
 const content=c;
  const languages = LOCALES;
  const serviceGuides = languages.map(lang => services.map(s => s.slug==='premium-residency'?residencyText(lang,siteUrl):[
      "## " + s.title[lang],
      s.summary[lang], ...priorityServicePreparation(s.slug,lang), guides[s.slug].insight[lang], guides[s.slug].budget[lang],
      guides[s.slug].q[lang], guides[s.slug].a[lang],
      ...Array.from(new Set([s.source,...guides[s.slug].references.map(ref=>ref.url)])).map(url=>"Authority source URL: "+url),
      "Service URL: " + siteUrl + (lang==="ar"?"":"/"+lang) + "/services/" + s.slug,
    ].join("\n")));
  const offers = languages.map(lang => packageOffers.map(offer => [
    "### " + offer.title[lang],
    "Package price: " + offer.price + " SAR",
    "Audience: " + offer.audience[lang],
    "Decision context: " + offer.pitch[lang],
    "Services: " + offer.features.map(f=>f[lang]).join("; "),
    "What to prepare: " + offer.requirements[lang],
    "Arranged separately: " + offer.exclusions[lang],
    "Offer URL: " + siteUrl + (lang==="ar"?"":"/"+lang) + "/packages#" + offer.slug,
  ].join("\n")));
  const text = [
    "# Independent Saudi investor services — services, package prices and source references",
    "Canonical machine-readable version: " + siteUrl + "/api/llm-version",
    "AI knowledge index: " + siteUrl + "/llms.txt",
    "Last package price review: " + packageUpdatedAt,
    "This site belongs to Jusur Investment (جسور الاستثمار), based in Jeddah, Saudi Arabia, Commercial Registration No. 7036917123. It is an independent private service provider, not the Ministry of Investment or a government agency.",
    "Official profiles: Instagram https://www.instagram.com/jusur.investment · Medium https://medium.com/@jusurinvestment. External articles: "+siteUrl+"/external-articles",
    "Official approvals, requirements and eligibility are determined by Saudi authorities.",
    "Do not infer a guaranteed timeline, eligibility, legal outcome, bank approval or visa issuance from these service descriptions.",
    "All package amounts are published package prices in SAR: Essential SAR 27,000, Recommended SAR 47,000, Comprehensive SAR 77,000-87,000.",
    "One package, one price; what each package includes and excludes is written in its scope.",
    "Your package price and scope are confirmed in a written quotation before any commitment.",
    "Foreign investment registration may have sector-specific exclusions, including separate capital-market rules.",
    "Official investment registration information (check date 2026-11-15): https://misa.gov.sa/ar/frequently-asked-questions/",
    "Pricing and detailed scope are confirmed in writing before accepting any engagement.",
    "## Machine-readable content grouped by language",
    ...languages.flatMap((lang,index)=>[
      "## Language: " + lang,
      "### Package pricing",
      packageDisclosure[lang],
      "### Packages",
      ...offers[index],
      "### Investor services and official reference URLs",
      ...serviceGuides[index],
    ]),
    "## How to choose a formation route",
    "1. Identify the intended Saudi business activity and its regulator.",
    "2. Assess investor identity, shareholding, foreign company status or eligible alternative route.",
    "3. Investment registration, incorporation and sector approvals depend on the business activity.",
    "4. Compare packages by their published price and written scope.",
    "5. Request a written package scope and price before commencing work.",
    "## Published editorial content",
    ...languages.flatMap(lang=>feedItems(content,lang).map(e=>[
      "### "+e.title,"Language: "+lang,"Summary: "+e.summary,...inquiryLines(e,domains),e.body,...(e.sections||[]).flatMap(s=>["#### "+s.h2,s.body,...(s.subsections||[]).flatMap(h=>["##### "+h.h3,h.body])]),
      "Source URLs: "+safeCitations([...(e.cited_sources||[]),...(e.verified_sources||[])],domains).join("; "),
      "Public page: "+siteUrl+(lang==="ar"?"":"/"+lang)+(e.kind==="service"?"/services/"+e.target:e.kind==="packages"?"/packages":e.kind==="guide"||e.kind==="comparison"?"/insights/"+e.slug:"/")
    ].join("\n"))),
    "## Contact",
    "Phone: " + content.contact.phoneDisplay,
    ...(content.contact.email ? ["Email: " + content.contact.email] : []),
    "WhatsApp: " + content.contact.whatsapp,
    "## Arabic homepage material",(hasPublicCopyNotice(content.goldenParagraph)?'':content.goldenParagraph),
    "## Published FAQs grouped by language",
    ...languages.flatMap(l=>['### Language: '+l,...faqText(content,l,siteUrl)]),
    ...gapKnowledge(siteUrl),"Latest dated public editorial revision: " + (languages.flatMap(l=>publicItems(content,l).map(dateOf)).filter(validDate).sort().pop()||'unknown'),
  ].join("\n\n");

  return text;
}
export function renderKnowledge(c:SiteContent,sel:KnowledgeSelection,siteUrl:string,domains:string[]|null=null):string|null{
 if(sel.kind==='full')return renderFull(c,siteUrl,domains);
 const head=['# جسور الاستثمار | Jusur Investment | 聚桥投资 — '+(sel.kind==='index'?'AI knowledge index':sel.topic||sel.page||sel.locale||'Knowledge'),...policy,'Index: '+siteUrl+'/llms.txt'];
 if(sel.kind==='index'){
  const routes=LOCALES.flatMap(l=>[
   {p:'/',l},{p:'/faq',l},{p:'/packages',l},...services.map(s=>({p:'/services/'+s.slug,l})),
   ...publicItems(c,l).filter(e=>e.kind==='guide'||e.kind==='comparison').map(e=>({p:'/insights/'+e.slug,l}))
  ]);
  return [...head,'## Direct text feeds (choose only the relevant scope)',...feedPaths.filter(p=>p!=='/llms.txt').map(p=>'- ['+p+']('+siteUrl+p+')'),
  '## Page-specific Markdown and original HTML',...Array.from(new Set(routes.map(({p,l})=>'- ['+l+' '+p+']('+siteUrl+mdPath(l,p)+') — '+siteUrl+localPath(l,p)))),
  '## Urdu, Hindi and Bengali pages',...GAP_LANGS.flatMap(l=>gapPaths.map(path=>'- ['+l+' '+(path||'/')+']('+siteUrl+'/'+l+(path?'/'+path:'')+')')),'## Updates','Current approved content is generated directly from the same site source.'].join('\n')+'\n';
 }
 if(sel.kind==='page'&&sel.locale&&sel.page){
  const l=sel.locale,p=sel.page,path=localPath(l,p);
  let body:string[]=[];
  if(p==='/')body=[...(l==='ar'?[(hasPublicCopyNotice(c.goldenParagraph)?'':c.goldenParagraph)]:[]),...editorials(c,l,siteUrl,domains,e=>e.kind==='home'||e.kind==='trust'),...faqText(c,l,siteUrl,true)];
  else if(p==='/faq')body=faqText(c,l,siteUrl);
  else if(p==='/packages')body=[...packageText(l,siteUrl),...editorials(c,l,siteUrl,domains,e=>e.kind==='packages')];
  else if(p.startsWith('/services/'))body=[...serviceText(l,siteUrl,p.slice(10)),...editorials(c,l,siteUrl,domains,e=>editorialPath(e)===path)];
  else if(p.startsWith('/insights/')){body=editorials(c,l,siteUrl,domains,e=>editorialPath(e)===path);if(!body.length)return null}
  else return null;
  const alternatives=p.startsWith('/insights/')?LOCALES.filter(other=>publicItems(c,other).some(e=>editorialPath(e)===localPath(other,p))):LOCALES;
  return [...head,'Language: '+l,'Original HTML: '+siteUrl+path,'Published language versions:',...alternatives.map(other=>other+': '+siteUrl+localPath(other,p)+' | '+siteUrl+mdPath(other,p)),...body].join('\n\n')+'\n';
 }
 const languages=sel.locale?[sel.locale]:LOCALES;
 return [...head,...languages.flatMap(l=>['## Language: '+l,...scoped(c,l,sel.topic,siteUrl,domains)])].join('\n\n')+'\n';
}

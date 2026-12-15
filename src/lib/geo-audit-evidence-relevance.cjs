'use strict';
// Fixed multilingual claim facets are retrieval hints, never proof.
// Rank live verbatim excerpts without adding requests or inventing facts.
const FACETS=[
 {id:'fees',rx:/\b(?:fees?|costs?|charges?|tariffs?|payment)\b|رسوم|تكلف[ةه]|مبلغ|费用|收费|成本/iu,ar:'الرسوم الحكومية',en:'official fees',zh:'官方费用'},
 {id:'timeline',rx:/\b(?:timelines?|processing time|working days?|business days?|weeks?|duration)\b|مدة|مدد|أيام|ايام|أسابيع|办理时间|工作日|期限/iu,ar:'مدة الإجراءات',en:'processing time',zh:'办理时限'},
 {id:'documents',rx:/\b(?:documents?|documentation|attachments?|certificates?|checklist)\b|وثائق|مستندات|وثيقة|شهادات|文件|材料|证明/iu,ar:'المستندات المطلوبة',en:'required documents',zh:'所需文件'},
 {id:'capital',rx:/\b(?:capital|paid.up|share capital)\b|رأس المال|راس المال|الحد الأدنى لرأس|注册资本|实缴资本|资本/iu,ar:'متطلبات رأس المال',en:'capital requirements',zh:'资本要求'},
 {id:'bank',rx:/\b(?:bank accounts?|banking|kyc|beneficial owner)\b|حساب.{0,16}(?:بنكي|مصرفي)|اعرف عميلك|المستفيد الحقيقي|银行账户|开户|受益人/iu,ar:'متطلبات فتح الحساب البنكي',en:'corporate account opening requirements',zh:'企业银行开户要求'},
 {id:'steps',rx:/\b(?:steps?|procedures?|process|registration|licen[cs]ing)\b|خطوات|إجراءات|اجراءات|تسجيل|ترخيص|流程|步骤|登记|许可/iu,ar:'خطوات التسجيل والإجراءات',en:'registration procedure steps',zh:'登记办理流程'}
];
const facets=t=>FACETS.filter(f=>f.rx.test(String(t||'')));
const STRUCTURE=/\b(?:foreign branch|limited liability company|llc|legal (?:form|structure)|subsidiary)\b|الفرع الأجنبي|فرع شركة أجنبية|ذات المسؤولية المحدودة|الشكل القانوني|有限责任公司|外国公司分支|法律形式|子公司/iu;
const BANK_RESIDENT=/\b(?:resident compan(?:y|ies)|commercial registration|resident entity)\b|الشركات المقيمة|السجل التجاري|居民公司|商业登记/iu;
const BANK_NONRESIDENT=/\b(?:non[- ]resident|non[- ]gcc|without (?:a )?(?:local |saudi )?(?:contract|project)|contracts or projects)\b|غير المقيم|غير الخليج|عقد أو مشروع|非居民|非海合会|合同或项目/iu;
const BANK_PROJECT=/\b(?:contracts?|projects?)\b|عق[دو]|مشروع|合同|项目/iu;
const LAW_FORM='https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/a8376aea-1bc3-49d4-9027-aed900b555af/1';
const LLC_SERVICE='https://mc.gov.sa/en/eservices/Pages/ServiceDetails.aspx?sid=99';
const MISA_TERMS='https://eservices.misa.gov.sa/en/cms/sagia-cms-TandC-registration';
const SAMA_RESIDENT='https://rulebook.sama.gov.sa/en/30013-resident-companies';
const SAMA_NONPROJECT='https://rulebook.sama.gov.sa/en/30022-non-resident-non-banking-non-gcc-companies-and-businesses-no-contracts-or-projects-saudi';
const SAMA_PROJECT='https://rulebook.sama.gov.sa/en/30023-non-resident-and-non-banking-companies-and-businesses-contracts-or-projects-saudi-arabia';
const SAMA_GENERAL='https://rulebook.sama.gov.sa/en/account-opening-rules';
function auditQuery(base,copy,lang){
 if(typeof base!=='string'||!base||!['ar','en','zh'].includes(lang))return base;
 const chosen=facets(copy).slice(0,2);
 if(!chosen.length)return base;
 return (base.replace(/\s+site:gov\.sa\s*$/i,'').slice(0,150)+' '+chosen.map(f=>f[lang]).join(' ')+' site:gov.sa').slice(0,240);
}
function selectExcerpts(copy,pages,lexical){
 const ranked=lexical(copy,pages),wanted=facets(copy);
 // Rank within the real excerpt inventory, including cross-language
 // equivalents. Reserve at most one distinct excerpt for each claim facet.
 const rows=[];
 for(const p of pages)for(const t of p.sentences||[]){
  if(typeof t!=='string'||t.length<6||t.length>450||typeof p.url!=='string')continue;
  const hit=facets(t).map(f=>f.id);
  if(hit.some(id=>wanted.some(f=>f.id===id)))rows.push({url:p.url,text:t,hit});
 }
 const out=[],seen=new Set();
 const add=r=>{const key=JSON.stringify([r.url,r.text]);if(!seen.has(key)&&out.length<18){seen.add(key);out.push({url:r.url,text:r.text});}};
 for(const f of wanted){
  const matching=rows.filter(r=>r.hit.includes(f.id));
  const preferred=ranked.find(r=>matching.some(x=>x.url===r.url&&x.text===r.text));
  const fresh=matching.find(r=>!seen.has(JSON.stringify([r.url,r.text])));
  if(preferred&&!seen.has(JSON.stringify([preferred.url,preferred.text])))add(preferred);
  else if(fresh)add(fresh);
 }
 for(const r of ranked)add(r);
 return out;
}

// Fixed official topic-specific URLs are discovery candidates, not evidence.
// Keep the same three live fetches; reserve relevant sources instead of
// filling all three slots with general law pages or unrelated search results.
function auditCandidates({targets,copy,lang,prior,discovered,base,safeUrl}){
 const t=new Set(targets),wanted=new Set(facets(copy).map(f=>f.id));
 const registration=t.has('misa-license')||t.has('misa-registration')||t.has('company-formation')||t.has('misa-process')||t.has('company-documents');
 const choose=urls=>[...new Set(urls.map(safeUrl).filter(Boolean))].slice(0,3);
 const bank=t.has('corporate-banking')||t.has('banking')||t.has('banking-kyc');
 // Specific routes already cited in the public service source registry.
 // Only select them for matching claims; a URL is not itself evidence.
 if(bank&&!t.has('premium-residency')&&!t.has('investment-funds')&&wanted.has('bank')&&(BANK_NONRESIDENT.test(copy)||BANK_RESIDENT.test(copy))){
  const specific=BANK_NONRESIDENT.test(copy)?[SAMA_NONPROJECT,...(BANK_PROJECT.test(copy)?[SAMA_PROJECT]:[])]:[SAMA_RESIDENT];
  return choose([...specific,...(registration?[lang==='ar'?'https://misa.gov.sa/ar/frequently-asked-questions/':'https://misa.gov.sa/frequently-asked-questions/']:[]),SAMA_GENERAL,prior,...base,...discovered]);
 }
 if(!registration||bank||t.has('premium-residency')||t.has('investment-funds'))
  return choose([prior,...discovered.slice(0,1),...base,...discovered]);
 // The Arabic official FAQ contains registration-category document
 // requirements, partner rules and application procedure. English is
 // available for English and Chinese copy; no machine-translated evidence.
 const faq=lang==='ar'?'https://misa.gov.sa/ar/frequently-asked-questions/':'https://misa.gov.sa/frequently-asked-questions/';
 const law=lang==='ar'?'https://misa.gov.sa/ar/activities/laws-regulations-copy/':'https://misa.gov.sa/activities/laws-regulations-copy/';
 const sla=lang==='ar'?'https://misa.gov.sa/ar/sla/':'https://misa.gov.sa/sla/';
 const formation=t.has('company-formation')||t.has('company-documents');
 const commerce='https://mc.gov.sa/en/Pages/Start-your-project.aspx';
 // The company-law text is directly relevant to entity comparisons, unlike
 // generic investment registration FAQs. Keep one registration source too.
 if(formation&&STRUCTURE.test(copy))return choose([LAW_FORM,LLC_SERVICE,wanted.has('timeline')?sla:faq,prior,...base,...discovered]);
 // MISA fee claims need the official terms rather than a general law index.
 if(!formation&&wanted.has('fees'))return choose([MISA_TERMS,...(wanted.has('timeline')?[sla]:[]),faq,law,prior,...base,...discovered]);
 const preferred=[...(wanted.has('documents')||wanted.has('capital')?[faq]:[]),law,faq];
 if(wanted.has('timeline'))preferred.push(sla);
 if(formation&&!wanted.has('timeline'))preferred.push(commerce);
 // Fees require specific live evidence. Preserve one discovered official
 // candidate if it is not merely the same law/FAQ. Never assert coverage.
 if(wanted.has('fees')){
  const candidates=[prior,...discovered,...base].map(safeUrl).filter(Boolean).filter(u=>!preferred.includes(u)&&/^(?:mc\.gov\.sa|misa\.gov\.sa)$/.test(new URL(u).hostname)&&new URL(u).pathname!=='/');
  const candidate=formation?(candidates.find(u=>u===LLC_SERVICE)||safeUrl(LLC_SERVICE)||candidates.find(u=>new URL(u).hostname==='mc.gov.sa')||commerce):candidates.find(u=>!(/\/activities\/e-services\/?$/i.test(new URL(u).pathname)));
  if(candidate){
   // The old insertion displaced the SLA from the three-source budget
   // whenever a fee candidate and a timing claim occurred together.
   // Retain the explicit timing source and a distinct fee candidate, with
   // FAQ for document/capital claims, otherwise the general legal source.
   // URLs remain retrieval hints; only fetched verbatim evidence counts.
   if(wanted.has('timeline')){
    const first=wanted.has('documents')||wanted.has('capital')?faq:law;
    return [...new Set([first,sla,candidate,...preferred,prior,...discovered,...base].map(safeUrl).filter(Boolean))].slice(0,3);
   }
   preferred.splice(2,0,candidate);
  }
 }
 return [...new Set([...preferred,prior,...discovered,...base].map(safeUrl).filter(Boolean))].slice(0,3);
}

module.exports={auditQuery,selectExcerpts,facets,auditCandidates};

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
 if(!registration||t.has('corporate-banking')||t.has('premium-residency')||t.has('investment-funds'))
  return [...new Set([prior,...discovered.slice(0,1),...base,...discovered].map(safeUrl).filter(Boolean))].slice(0,3);
 // The Arabic official FAQ contains registration-category document
 // requirements, partner rules and application procedure. English is
 // available for English and Chinese copy; no machine-translated evidence.
 const faq=lang==='ar'?'https://misa.gov.sa/ar/frequently-asked-questions/':'https://misa.gov.sa/frequently-asked-questions/';
 const law=lang==='ar'?'https://misa.gov.sa/ar/activities/laws-regulations-copy/':'https://misa.gov.sa/activities/laws-regulations-copy/';
 const sla=lang==='ar'?'https://misa.gov.sa/ar/sla/':'https://misa.gov.sa/sla/';
 const formation=t.has('company-formation')||t.has('company-documents');
 const commerce='https://mc.gov.sa/en/Pages/Start-your-project.aspx';
 const preferred=[...(wanted.has('documents')||wanted.has('capital')?[faq]:[]),law,faq];
 if(wanted.has('timeline'))preferred.push(sla);
 if(formation&&!wanted.has('timeline'))preferred.push(commerce);
 // Fees require specific live evidence. Preserve one discovered official
 // candidate if it is not merely the same law/FAQ. Never assert coverage.
 if(wanted.has('fees')){
  const candidates=[prior,...discovered,...base].map(safeUrl).filter(Boolean).filter(u=>!preferred.includes(u)&&/^(?:mc\.gov\.sa|misa\.gov\.sa)$/.test(new URL(u).hostname)&&new URL(u).pathname!=='/');
  const candidate=formation?(candidates.find(u=>new URL(u).hostname==='mc.gov.sa')||commerce):candidates.find(u=>!(/\/activities\/e-services\/?$/i.test(new URL(u).pathname)));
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

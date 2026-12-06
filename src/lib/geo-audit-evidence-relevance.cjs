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
module.exports={auditQuery,selectExcerpts,facets};

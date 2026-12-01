import {createHash} from 'node:crypto';
import {getContent,setContent,type SiteContent,type ContentDraft,type ContentFAQ} from './content-store';
import {approvedEditorial,editorialPublicationIssues,validateEditorialItem} from './editorial-workflow';
import type {EditorialItem,EditorialLocale} from './editorial-types';
import {faqLocale,assessGeoDraftCopy,detectGeoDraftLocale} from './geo-draft-quality';
import {auditBody} from './source-policy';
import {getCompetitorDomains} from './source-policy-store';

const langs=['ar','en','zh'] as const;
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
type SourceRef={key:string;locale:EditorialLocale;digest:string};
type LinkedEditorial=EditorialItem&{translation_source?:SourceRef};
type LinkedDraft=ContentDraft&{translation_source?:SourceRef};
type Source={key:string;locale:EditorialLocale;fields:string[];editorial?:LinkedEditorial;faq?:ContentFAQ;draft?:LinkedDraft};
type Job={source:Source;locale:EditorialLocale;digest:string;id:string;lane:'guide'|'page'|'faq'};
type State={tick:string;attempted:Record<string,string>;last:{missing:number;selected:number;created:number;requests:number;status:string;legacySameRoute:number}};
type TranslationContent=SiteContent&{geoTranslationProgress?:State};
const isGuide=(e:EditorialItem)=>e.kind==='guide'||e.kind==='comparison';
const guideKey=(e:EditorialItem)=>'guide:'+e.slug;
const sourceKey=(e:LinkedEditorial)=>isGuide(e)?guideKey(e):'editorial:'+e.id;
function editorialFields(e:EditorialItem){
 return [e.title,e.summary,e.body,...(e.sections||[]).flatMap(s=>[s.h2,s.body,...(s.subsections||[]).flatMap(h=>[h.h3,h.body])]),...(e.internal_links||[]).map(l=>l.anchor)];
}
const digits=(s:string)=>s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=1776?1776:1632))).match(/\d+(?:[.,]\d+)*/g)||[];
const numericParity=(a:string,b:string)=>JSON.stringify(digits(a).sort())===JSON.stringify(digits(b).sort());
function localeFits(s:string,lang:EditorialLocale){
 const ar=(s.match(/[\u0600-\u06ff]/g)||[]).length,zh=(s.match(/[\u3400-\u9fff]/g)||[]).length,en=(s.match(/[A-Za-z]/g)||[]).length;
 const total=ar+zh+en;
 if(total<3)return true; // numbers and proper nouns may be shared verbatim
 return lang==='ar'?ar/total>=.60:lang==='zh'?zh/total>=.45:en/total>=.85;
}
function proposalFields(job:Job,p:unknown):string[]|null{
 if(!p||typeof p!=='object')return null;
 const f=(p as {fields?:unknown}).fields;
 if(!Array.isArray(f)||f.length!==job.source.fields.length)return null;
 if(!f.every((v,i)=>typeof v==='string'&&v.trim()&&v.length<=12000&&!/[<>]/.test(v)&&numericParity(job.source.fields[i],v)))return null;
 // Each full paragraph and heading must be localized; don't accept a
 // language label on untranslated copy. Allow short proper-name headings.
 if(!f.every((v,i)=>job.source.fields[i].length<20||localeFits(v,job.locale)))return null;
 return f as string[];
}
function pendingEditorial(job:Job,f:string[],now:string):LinkedEditorial|null{
 const src=job.source.editorial!;
 let i=3;
 const sections=src.sections?.map(s=>({...s,h2:f[i++],body:f[i++],subsections:s.subsections?.map(h=>({...h,h3:f[i++],body:f[i++]}))}));
 const internal_links=src.internal_links?.map(l=>({...l,anchor:f[i++]}));
 const item:LinkedEditorial={...src,id:job.id,lang:job.locale,title:f[0],summary:f[1],body:f[2],sections,internal_links,
  primary_keyword:undefined,secondary_keywords:undefined,h1_suggestion:undefined,
  status:'pending',createdAt:now,reviewedAt:undefined,updatedAt:undefined,approval_method:undefined,auto_published:undefined,auto_published_at:undefined,
  review_preflight:undefined,claim_evidence:undefined,verified_sources:undefined,cited_sources:undefined,source_verification:undefined,
  translation_source:{key:job.source.key,locale:job.source.locale,digest:job.digest}};
 try{return !editorialPublicationIssues(item).length&&validateEditorialItem(item)?item:null}catch{return null}
}
function plan(c:TranslationContent):{jobs:Job[];legacySameRoute:number}{
 const all=c.editorialItems as LinkedEditorial[],drafts=c.drafts as LinkedDraft[];
 const publicItems=langs.flatMap(l=>approvedEditorial(all,l)).filter(e=>!editorialPublicationIssues(e).length) as LinkedEditorial[];
 const sources=new Map<string,Source>();
 let legacySameRoute=0;
 // A single original guide owns a shared slug; never overwrite a separately
 // published historical variant just because its route matches.
 for(const e of publicItems.filter(x=>!x.translation_source).sort((a,b)=>(a.reviewedAt||a.createdAt).localeCompare(b.reviewedAt||b.createdAt))){
  if(isGuide(e)&&!e.slug)continue;
  const key=sourceKey(e);
  if(sources.has(key)){if(isGuide(e))legacySameRoute++;continue}
  sources.set(key,{key,locale:e.lang,fields:editorialFields(e),editorial:e});
 }
 for(const faq of c.faqs){
  const l=faqLocale(faq);
  if(!l||!assessGeoDraftCopy(faq.q,faq.a).publishable)continue;
  const draft=drafts.find(d=>d.status==='approved'&&d.q===faq.q&&d.a===faq.a);
  if(draft?.translation_source)continue;
  const key='faq:'+hash(faq.q);
  sources.set(key,{key,locale:l,fields:[faq.q,faq.a],faq,draft});
 }
 const jobs:Job[]=[];
 for(const source of Array.from(sources.values()))for(const locale of langs){
  if(locale===source.locale)continue;
  const digest=hash([source.locale,source.fields]);
  const id='loc-'+hash([source.key,locale]).slice(0,28);
  if(source.editorial){
   if(all.some(e=>e.lang===locale&&(e.id===id||e.translation_source?.key===source.key||(isGuide(source.editorial!)&&isGuide(e)&&e.slug===source.editorial!.slug))))continue;
  }else if(drafts.some(d=>d.lang===locale&&d.translation_source?.key===source.key))continue;
  jobs.push({source,locale,digest,id,lane:source.faq?'faq':isGuide(source.editorial!)?'guide':'page'});
 }
 return {jobs,legacySameRoute};
}

export async function runGeoTranslations(now:string){
 const c=await getContent() as TranslationContent;
 const tick=String(Math.floor(Date.parse(now)/10800000));
 const prior=c.geoTranslationProgress;
 if(prior?.tick===tick)return {...prior.last,status:'already_checked'};
 const {jobs,legacySameRoute}=plan(c);
 const report={missing:jobs.length,selected:0,created:0,requests:0,status:'nothing_due',legacySameRoute};
 if(!jobs.length)return report;
 const attempted=prior?.attempted||{};
 // Oldest attempted work first; prioritize guides on two slots out of four,
 // then page blocks and FAQs. No starvation of older languages on failure.
 const order=['guide','guide','page','faq'];
 const preferred=order[Number(tick)%order.length];
 const ranked=jobs.slice().sort((a,b)=>(attempted[a.id]||'').localeCompare(attempted[b.id]||'')||Number(b.lane===preferred)-Number(a.lane===preferred)||a.id.localeCompare(b.id));
 const first=ranked[0];
 const selected=[first,...ranked.filter(j=>j.id!==first.id&&j.source.key===first.source.key).slice(0,1)];
 // Reuse the current free-only inference gateway and OpenCode skills.
 const gateway=require('./geo-repair-model-provider.cjs');
 const entries=selected.map((j,slot)=>({slot,kind:j.source.faq?'faq':'editorial',sourceLocale:j.source.locale,locale:j.locale,fields:j.source.fields}));
 report.selected=selected.length;
 const domains=await getCompetitorDomains().catch(()=>null);
 if(domains===null)return {...report,status:'source_policy_unavailable'};
 let trial=await gateway.runRepairs({entries,mode:'translation',deadlineMs:30000,maxRequests:2}).catch(()=>({requests:0,proposals:[],reason:'provider_unavailable'}));
 // An oversized two-language prompt can be retried as a single translation
 // without spending inference quota, never truncate the source copy.
 if(!trial.requests&&trial.reason==='repair_skill_or_prompt_unavailable'&&selected.length===2){
  selected.pop();report.selected=1;
  trial=await gateway.runRepairs({entries:entries.slice(0,1),mode:'translation',deadlineMs:30000,maxRequests:2}).catch(()=>({requests:0,proposals:[],reason:'provider_unavailable'}));
 }
 report.requests=Number(trial.requests)||0;
 const editorialItems:LinkedEditorial[]=[],drafts:LinkedDraft[]=[];
 for(const p of trial.proposals||[]){
  const job=selected[p.slot];
  if(!job)continue;
  const f=proposalFields(job,p);
  if(!f||auditBody(f.join('\n'),domains).length)continue;
  if(job.source.editorial){
   const item=pendingEditorial(job,f,now);
   if(item)editorialItems.push(item);
  }else{
   const [q,a]=f;
   const d:LinkedDraft={q,a,lang:job.locale,status:'pending',createdAt:now,risk_level:job.source.draft?.risk_level||'high',evidence_ids:job.source.draft?.evidence_ids||[],evidence_refs:job.source.draft?.evidence_refs||[],
    translation_source:{key:job.source.key,locale:job.source.locale,digest:job.digest}};
   if(q.length<=450&&faqLocale(d)===job.locale&&detectGeoDraftLocale(q)===job.locale&&assessGeoDraftCopy(q,a).publishable&&!c.faqs.some(x=>x.q===q)&&!c.drafts.some(x=>x.q===q)&&!drafts.some(x=>x.q===q))drafts.push(d);
  }
 }
 // Version-bound save. Never overwrite a newer publication or source revision.
 const latest=await getContent() as TranslationContent;
 if(latest.updatedAt!==c.updatedAt)return {...report,status:'save_conflict'};
 const nextAttempts=Object.fromEntries(Object.entries({...attempted,...Object.fromEntries(selected.map(j=>[j.id,now]))}).filter(([id])=>jobs.some(j=>j.id===id)));
 const intended=editorialItems.length+drafts.length;
 const last={...report,created:intended,status:intended?'drafts_prepared':String(trial.reason||'no_valid_translations').slice(0,100)};
 try{
  await setContent({editorialItems:[...latest.editorialItems,...editorialItems],drafts:[...latest.drafts,...drafts],geoTranslationProgress:{tick,attempted:nextAttempts,last}} as Partial<TranslationContent>,{replaceArrays:true,expectedUpdatedAt:latest.updatedAt});
  const saved=await getContent() as TranslationContent;
  if(saved.geoTranslationProgress?.tick!==tick||!editorialItems.every(e=>saved.editorialItems.some(x=>x.id===e.id&&x.lang===e.lang&&x.body===e.body))||!drafts.every(d=>saved.drafts.some(x=>x.q===d.q&&x.a===d.a&&x.lang===d.lang)))return {...report,status:'save_unconfirmed'};
  return last;
 }catch{return {...report,status:'save_conflict_or_unavailable'}}
}

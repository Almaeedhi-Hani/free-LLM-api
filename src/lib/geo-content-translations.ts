import {createHash} from 'node:crypto';
import {getContent,setContent,type SiteContent,type ContentDraft,type ContentFAQ} from './content-store';
import {approvedEditorial,editorialPublicationIssues,validateEditorialItem,editorialTranslationBounds} from './editorial-workflow';
import type {EditorialItem,EditorialLocale} from './editorial-types';
import {faqLocale,assessGeoDraftCopy,detectGeoDraftLocale} from './geo-draft-quality';
import {auditBody} from './source-policy';
import {getCompetitorDomains} from './source-policy-store';

const {hasServiceTranslationTitleCollision,serviceTranslationCopyIssue}=require('./geo-translation-routing.cjs') as {hasServiceTranslationTitleCollision:(rows:EditorialItem[],candidate:EditorialItem)=>boolean;serviceTranslationCopyIssue:(rows:EditorialItem[],candidate:EditorialItem)=>string|null};

function serviceTranslationIssue(rows:EditorialItem[],candidate:EditorialItem){
 const copyIssue=serviceTranslationCopyIssue(rows,candidate);
 if(copyIssue==='translation_service_copy_source_review')return copyIssue;
 return hasServiceTranslationTitleCollision(rows,candidate)?'translation_duplicate_service_title':copyIssue;
}

const langs=['ar','en','zh'] as const;
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
type SourceRef={key:string;locale:EditorialLocale;digest:string;targetDigest?:string};
type LinkedEditorial=EditorialItem&{translation_source?:SourceRef};
type LinkedDraft=ContentDraft&{translation_source?:SourceRef};
type Source={key:string;locale:EditorialLocale;fields:string[];editorial?:LinkedEditorial;faq?:ContentFAQ;draft?:LinkedDraft};
type Job={source:Source;locale:EditorialLocale;digest:string;id:string;lane:'guide'|'page'|'faq';existingEditorial?:LinkedEditorial;existingDraft?:LinkedDraft;existingFaq?:ContentFAQ};
type Revision={key:string;at:string;before:unknown;after:unknown};
type State={tick:string;attempted:Record<string,string>;scheduled?:Record<string,{digest:string;at:string}>;revisions?:Revision[];last:{missing:number;selected:number;created:number;updated:number;pending:number;divergent:number;requests:number;status:string;legacySameRoute:number;providerAttempts?:{provider:string;result:string}[];remainingMissing?:number;pendingAfter?:number;remainingDivergent?:number;rejected?:Record<string,number>;accepted?:number}};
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
function translationFieldsIssue(job:Job,p:unknown):string|null{
 if(!p||typeof p!=='object')return 'translation_fields_invalid';
 const f=(p as {fields?:unknown}).fields;
 if(!Array.isArray(f)||f.length!==job.source.fields.length)return 'translation_fields_invalid';
 if(!f.every(v=>typeof v==='string'&&v.trim()&&v.length<=12000&&!/[<>]/.test(v)))return 'translation_fields_invalid';
 if(!f.every((v,i)=>numericParity(job.source.fields[i],v)))return 'translation_numeric_mismatch';
 if(!f.every((v,i)=>job.source.fields[i].length<20||localeFits(v,job.locale)))return 'translation_locale_mismatch';
 return null;
}
function proposalFields(job:Job,p:unknown):string[]|null{
 return translationFieldsIssue(job,p)?null:(p as {fields:string[]}).fields;
}
function editorialFieldIssue(job:Job,f:string[]):string|null{
 const bounds=editorialTranslationBounds(job.source.editorial!,job.locale);
 if(bounds.length!==f.length)return 'translation_fields_invalid';
 for(let i=0;i<f.length;i++){
  if(f[i].trim().length<bounds[i][0])return 'translation_editorial_field_short';
  if(f[i].length>bounds[i][1])return 'translation_editorial_field_long';
 }
 return null;
}
function pendingEditorial(job:Job,f:string[],now:string,onIssue?:(reason:string)=>void):LinkedEditorial|null{
 const src=job.source.editorial!;
 let i=3;
 const sections=src.sections?.map(s=>({...s,h2:f[i++],body:f[i++],subsections:s.subsections?.map(h=>({...h,h3:f[i++],body:f[i++]}))}));
 const internal_links=src.internal_links?.map(l=>({...l,anchor:f[i++]}));
 const item:LinkedEditorial={...src,id:job.id,lang:job.locale,title:f[0],summary:f[1],body:f[2],sections,internal_links,
  primary_keyword:undefined,secondary_keywords:undefined,h1_suggestion:undefined,
  status:'pending',createdAt:now,reviewedAt:undefined,updatedAt:undefined,approval_method:undefined,auto_published:undefined,auto_published_at:undefined,
  review_preflight:undefined,claim_evidence:undefined,verified_sources:undefined,cited_sources:undefined,source_verification:undefined,
  translation_source:{key:job.source.key,locale:job.source.locale,digest:job.digest,targetDigest:hash(f)}};
 try{
  if(editorialPublicationIssues(item).length){onIssue?.('translation_public_copy');return null;}
  return validateEditorialItem(item)?item:null;
 }catch{onIssue?.('translation_editorial_schema');return null;}
}
function plan(c:TranslationContent):{jobs:Job[];legacySameRoute:number;pending:number;divergent:number}{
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
 let pending=0,divergent=0;
 for(const source of Array.from(sources.values()))for(const locale of langs){
  if(locale===source.locale)continue;
  const digest=hash([source.locale,source.fields]);
  const id='loc-'+hash([source.key,locale]).slice(0,28);
  const lane=source.faq?'faq':isGuide(source.editorial!)?'guide':'page';
  if(source.editorial){
   const existing=all.find(e=>e.lang===locale&&(e.id===id||e.translation_source?.key===source.key||(isGuide(source.editorial!)&&isGuide(e)&&e.slug===source.editorial!.slug)));
   if(existing){
    if(existing.status==='rejected')continue;
    if(existing.status==='pending')pending++;
    const link=existing.translation_source;
    if(!link||link.key!==source.key||link.locale!==source.locale){if(existing.status==='pending')divergent++;continue;}
    const targetChanged=!!link.targetDigest&&link.targetDigest!==hash(editorialFields(existing));
    if(link.digest===digest&&!targetChanged)continue;
    if(!link.targetDigest||targetChanged||(existing.status==='approved'&&existing.auto_published!==true)){
     divergent++;
     // Only unapproved, explicitly linked drafts may be regenerated. Keep the
     // existing snapshot in revisions; never use this path to overwrite live copy.
     if(existing.status==='pending'&&link.targetDigest)jobs.push({source,locale,digest,id,lane,existingEditorial:existing});
     continue;
    }
    jobs.push({source,locale,digest,id,lane,existingEditorial:existing});continue;
   }
  }else{
   const existing=drafts.find(d=>d.lang===locale&&d.translation_source?.key===source.key);
   if(existing){
    if(existing.status==='rejected')continue;
    if(existing.status==='pending')pending++;
    const link=existing.translation_source!;
    const targetChanged=!!link.targetDigest&&link.targetDigest!==hash([existing.q,existing.a]);
    if(link.locale===source.locale&&link.digest===digest&&!targetChanged)continue;
    const live=existing.status==='approved'?c.faqs.find(f=>f.q===existing.q&&f.a===existing.a):undefined;
    if(link.locale!==source.locale||!link.targetDigest||targetChanged||(existing.status==='approved'&&!live)){
     divergent++;
     if(existing.status==='pending'&&link.locale===source.locale&&link.targetDigest)jobs.push({source,locale,digest,id,lane,existingDraft:existing});
     continue;
    }
    jobs.push({source,locale,digest,id,lane,existingDraft:existing,existingFaq:live});continue;
   }
  }
  jobs.push({source,locale,digest,id,lane});
 }
 return {jobs,legacySameRoute,pending,divergent};
}

export async function runGeoTranslations(now:string,historicalPerformance?:Record<string,{attempted:number;accepted:number;latencyMs:number}>,allocation?:{active:boolean;translation_cap:number;translation_selection:number;review_reallocated:number}){
 const c=await getContent() as TranslationContent;
 const tick=String(Math.floor(Date.parse(now)/10800000));
 const prior=c.geoTranslationProgress;
 if(prior?.tick===tick)return {...prior.last,status:'already_checked'};
 const {jobs,legacySameRoute,pending,divergent}=plan(c);
 const report={missing:jobs.filter(j=>!j.existingEditorial&&!j.existingDraft).length,selected:0,created:0,updated:0,pending,divergent,requests:0,status:'nothing_due',legacySameRoute};
 if(!jobs.length)return {...report,remainingMissing:0,remainingDivergent:divergent,pendingAfter:pending,storageConfirmed:true};
 const attempted=prior?.attempted||{};
 const scheduled=prior?.scheduled||{};
 const queuePolicy=require('./geo-task-contract.cjs') as {translationQueueAge:(j:Job,s:typeof scheduled,a:typeof attempted,nowMs:number)=>string;nextTranslationSelections:(jobs:Job[],selected:Job[],s:typeof scheduled,now:string)=>typeof scheduled};
 // Complete missing guide routes first, then rotate among page blocks and
 // FAQs. Prefer siblings of the same source, while ageing failed jobs.
 const order=['guide','page','faq'];
 const preferred=order[Number(tick)%order.length];
 const ranked=jobs.slice().sort((a,b)=>queuePolicy.translationQueueAge(a,scheduled,attempted,Date.parse(now)).localeCompare(queuePolicy.translationQueueAge(b,scheduled,attempted,Date.parse(now)))||Number(b.lane===preferred)-Number(a.lane===preferred)||a.id.localeCompare(b.id));
 // Reserve the first pair for guides; fill remaining pairs across FAQ and
 // page copy. Prefer the two missing languages of the same original. Within
 // each lane, oldest attempted work wins (no infinite retry priority).
 const transferred=allocation?.active===true&&allocation.review_reallocated===3&&allocation.translation_cap===7?3:0;
 const selectionCap=allocation?.active===true?(transferred?12:9):6;
 const selected:Job[]=[];
 const addFamily=(first:Job|undefined,cap:number)=>{
  if(!first||selected.length>=cap)return;
  for(const j of [first,...ranked.filter(x=>x.source.key===first.source.key)]){
   if(selected.length>=cap)return;
   if(!selected.includes(j))selected.push(j);
  }
 };
 addFamily(ranked.find(j=>j.lane==='guide'),2);
 const otherLanes=preferred==='faq'?['faq','page']:['page','faq'];
 for(const lane of otherLanes)addFamily(ranked.find(j=>j.lane===lane&&!selected.includes(j)),Math.min(selectionCap,selected.length+2));
 for(const j of ranked){if(selected.length>=selectionCap)break;if(!selected.includes(j))addFamily(j,selectionCap)}
 const gateway=require('./geo-repair-model-provider.cjs');
 const entries=selected.map((j,slot)=>({slot,kind:j.source.faq?'faq':'editorial',sourceLocale:j.source.locale,locale:j.locale,fields:j.source.fields,field_lengths:j.source.editorial?editorialTranslationBounds(j.source.editorial,j.locale):[[15,450],[90,12000]]}));
 report.selected=selected.length;
 const domains=await getCompetitorDomains().catch(()=>null);
 if(domains===null)return {...report,status:'source_policy_unavailable'};
 // Apply the same storage-level checks before a model result can consume a
 // completed slot. Rejected slots can use the remaining existing call budget.
 const validateTranslation=(entry:{slot:number},p:unknown):string|null=>{
  const job=selected[entry.slot];
  if(!job)return 'translation_fields_invalid';
  const reason=translationFieldsIssue(job,p);if(reason)return reason;
  const f=proposalFields(job,p)!;
  if(auditBody(f.join('\n'),domains).length)return 'translation_source_policy';
  if(job.source.editorial){
   const boundsIssue=editorialFieldIssue(job,f);if(boundsIssue)return boundsIssue;
   let issue='translation_editorial_schema';
   const item=pendingEditorial(job,f,now,code=>{issue=code;});
   if(!item)return issue;
   const previous=job.existingEditorial;
   const peers=previous?c.editorialItems.filter(e=>e.id!==previous.id):c.editorialItems;
   return serviceTranslationIssue(peers,item);
  }
  const q=job.existingDraft?.q||f[0],a=f[1];
  if(!numericParity(job.source.fields[0],q)||!localeFits(q,job.locale))return 'translation_question_revision';
  if(q.length>450||faqLocale({q,a,lang:job.locale})!==job.locale||detectGeoDraftLocale(q)!==job.locale||!assessGeoDraftCopy(q,a).publishable)return 'translation_faq_quality';
  if(!job.existingDraft&&(c.faqs.some(x=>x.q===q)||c.drafts.some(x=>x.q===q)))return 'translation_duplicate';
  return null;
 };
 const trial=await gateway.runBatches({entries,mode:'translation',batchSize:3,historicalPerformance,deadlineMs:85000,maxRequests:4+transferred,reallocatedIdleReview:transferred,allowAgent:allocation?.active!==true,providerOrder:['groq','gemini','openrouter'],validateTranslation}).catch(()=>({requests:0,proposals:[],attempts:[],rejected:[],reason:'provider_unavailable'}));
 report.requests=Number(trial.requests)||0;
 const attempts=Array.isArray(trial.attempts)?trial.attempts:[];
 const editorialItems:LinkedEditorial[]=[],drafts:LinkedDraft[]=[];
 const nextEditorial=[...c.editorialItems] as LinkedEditorial[],nextDrafts=[...c.drafts] as LinkedDraft[],nextFaqs=[...c.faqs];
 const revisions:Revision[]=[];
 let created=0,updated=0;
 const batchServiceIssues:Record<string,number>={};
 for(const p of trial.proposals||[]){
  const job=selected[p.slot];
  if(!job)continue;
  const f=proposalFields(job,p);
  if(!f||auditBody(f.join('\n'),domains).length)continue;
  if(job.source.editorial){
   const item=pendingEditorial(job,f,now);
   if(!item)continue;
   const previous=job.existingEditorial;
   const peers=previous?nextEditorial.filter(e=>e.id!==previous.id):nextEditorial;
   const issue=serviceTranslationIssue(peers,item);
   if(issue){batchServiceIssues[issue]=(batchServiceIssues[issue]||0)+1;continue;}
   if(previous){
    const next:LinkedEditorial={...item,id:previous.id,createdAt:previous.createdAt,status:previous.status,reviewedAt:previous.reviewedAt,updatedAt:now,auto_published:previous.auto_published,auto_published_at:previous.auto_published_at,approval_method:previous.approval_method,verified_sources:previous.status==='approved'?[]:undefined,cited_sources:previous.status==='approved'?[]:undefined,source_verification:previous.status==='approved'?'not_independently_checked':undefined};
    try{validateEditorialItem(next)}catch{continue}
    const index=nextEditorial.findIndex(e=>e.id===previous.id);if(index<0)continue;
    nextEditorial[index]=next;editorialItems.push(next);updated++;
    revisions.push({key:job.id,at:now,before:previous,after:next});
   }else{nextEditorial.push(item);editorialItems.push(item);created++;}
  }else{
   const q=job.existingDraft?.q||f[0],a=f[1];
   const d:LinkedDraft={q,a,lang:job.locale,status:'pending',createdAt:now,risk_level:job.source.draft?.risk_level||'high',evidence_ids:job.source.draft?.evidence_ids||[],evidence_refs:job.source.draft?.evidence_refs||[],
    translation_source:{key:job.source.key,locale:job.source.locale,digest:job.digest,targetDigest:hash([q,a])}};
   if(q.length>450||faqLocale(d)!==job.locale||detectGeoDraftLocale(q)!==job.locale||!assessGeoDraftCopy(q,a).publishable)continue;
   if(job.existingDraft){
    const previous=job.existingDraft,index=nextDrafts.findIndex(x=>x.q===previous.q&&x.a===previous.a&&x.translation_source?.key===job.source.key);if(index<0)continue;
    const next={...previous,...d,createdAt:previous.createdAt,status:previous.status,review_preflight:undefined,claim_evidence:undefined,source_verification:'not_independently_checked' as const};
    if(job.existingFaq){
     const fi=nextFaqs.findIndex(x=>x.q===job.existingFaq!.q&&x.a===job.existingFaq!.a);if(fi<0)continue;
     const publicFaq={...job.existingFaq,a,lang:job.locale,source_verification:'not_independently_checked' as const};nextFaqs[fi]=publicFaq;
     revisions.push({key:job.id,at:now,before:{draft:previous,faq:job.existingFaq},after:{draft:next,faq:publicFaq}});
    }else revisions.push({key:job.id,at:now,before:previous,after:next});
    nextDrafts[index]=next;drafts.push(next);updated++;
   }else if(!nextFaqs.some(x=>x.q===q)&&!nextDrafts.some(x=>x.q===q)){nextDrafts.push(d);drafts.push(d);created++;}
  }
 }
 // Version-bound save. Never overwrite a newer publication or source revision.
 const latest=await getContent() as TranslationContent;
 if(latest.updatedAt!==c.updatedAt)return {...report,status:'save_conflict'};
 const triedSlots=new Set<number>(attempts.flatMap((a:{slots?:number[];batch_inference_requests?:number})=>Number(a.batch_inference_requests)>0?a.slots||[]:[]));
 const nextAttempts=Object.fromEntries(Object.entries({...attempted,...Object.fromEntries(selected.filter((j,i)=>triedSlots.has(i)||trial.proposals.some((p:{slot:number})=>p.slot===i)).map(j=>[j.id,now]))}).filter(([id])=>jobs.some(j=>j.id===id)));
 const nextScheduled=queuePolicy.nextTranslationSelections(jobs,selected,scheduled,now);
 const intended=created+updated;
 const rejected:Record<string,number>={...batchServiceIssues};
 // Distinguish model acceptance from actual persistence (including conflicts
 // within the same batch, e.g. two sources producing an identical FAQ). 
 const batchServiceRejected=Object.values(batchServiceIssues).reduce((total,n)=>total+n,0);
 const skippedAfterValidation=Math.max(0,trial.proposals.length-intended-batchServiceRejected);
 if(skippedAfterValidation)rejected.translation_not_saved=skippedAfterValidation;
 for(const x of (Array.isArray(trial.rejected)?trial.rejected:[])){
  if(typeof x.reason==='string')rejected[x.reason]=(rejected[x.reason]||0)+1;
 }
 const after=plan({...c,editorialItems:nextEditorial,drafts:nextDrafts,faqs:nextFaqs});
 const last={...report,request_budget:4+transferred,drain_selection_cap:selectionCap,prompt_revision:'localization-bounds-v3',retry_revision:'compact-partial-retry-v1',transport_revision:allocation?.active===true?'drain-direct-with-skills-v1':'normal-agent-fallback-v1',routing_revision:process.env.GEO_ADAPTIVE_PROVIDER_ROUTING_ENABLED==='true'?'validated-yield-v1':'fixed-provider-order',strategy_revision:require('./geo-strategy-learning.cjs').REVISION as string,created,updated,accepted:intended,selectedWithInference:triedSlots.size,selectedWithoutInference:selected.length-triedSlots.size,rejected,remainingMissing:after.jobs.filter(j=>!j.existingEditorial&&!j.existingDraft).length,pendingAfter:after.pending,remainingDivergent:after.divergent,providerAttempts:attempts.map((a:{provider:string;result:string;engine?:string;skill_calls?:number;skill_refs?:{name:string;sha256:string}[];inference_requests?:number;elapsed_ms?:number;model?:string;offered_slots?:number;validated_slots?:number;useful_slots?:number;raw_goal_count?:number;returned_slots?:number;rejection_codes?:string[]})=>({provider:a.provider,result:a.result,engine:a.engine,skill_calls:a.skill_calls,skill_refs:a.skill_refs,inference_requests:a.inference_requests,elapsed_ms:a.elapsed_ms,model:a.model,offered_slots:a.offered_slots,validated_slots:a.validated_slots,useful_slots:a.useful_slots,raw_goal_count:a.raw_goal_count,returned_slots:a.returned_slots,rejection_codes:a.rejection_codes})),status:intended?'translations_saved':String(trial.reason||'no_valid_translations').slice(0,100)};
 try{
  await setContent({editorialItems:nextEditorial,drafts:nextDrafts,faqs:nextFaqs,geoTranslationProgress:{tick,attempted:nextAttempts,scheduled:nextScheduled,last,revisions:[...(prior?.revisions||[]),...revisions]}} as Partial<TranslationContent>,{replaceArrays:true,expectedUpdatedAt:latest.updatedAt});
  const saved=await getContent() as TranslationContent;
  if(saved.geoTranslationProgress?.tick!==tick||!editorialItems.every(e=>saved.editorialItems.some(x=>x.id===e.id&&x.lang===e.lang&&x.body===e.body))||!drafts.every(d=>saved.drafts.some(x=>x.q===d.q&&x.a===d.a&&x.lang===d.lang))||!revisions.every(v=>saved.geoTranslationProgress?.revisions?.some(x=>x.key===v.key&&x.at===v.at))||!drafts.filter(d=>d.status==='approved').every(d=>saved.faqs.some(f=>f.q===d.q&&f.a===d.a&&f.lang===d.lang)))return {...report,status:'save_unconfirmed'};
  return {...last,storageConfirmed:true};
 }catch{return {...report,status:'save_conflict_or_unavailable'}}
}

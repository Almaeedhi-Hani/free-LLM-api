import {createHash} from 'node:crypto';
import {getContent,setContent,type ContentDraft,type SiteContent} from './content-store';
import type {EditorialItem,EditorialClaimEvidence,EditorialRef,ReviewPreflight,SemanticShadowReceipt,EvidenceLane} from './editorial-types';
import {assessGeoDraftCopy,detectGeoDraftLocale,splitGeoDraftReviewText,faqLocale} from './geo-draft-quality';
import {editorialPublicationIssues,validateEditorialItem} from './editorial-workflow';
import {getCompetitorDomains} from './source-policy-store';
import {auditBody,isDisplayable} from './source-policy';
import {officialSourceQueries,officialResultsFromRss} from './editorial-official-source-search';
import {getSupabaseCredentials} from './storage-mode';
import {getGeoFeedbackIndex,excludesEditorial,excludesFaq} from './geo-agent-feedback';
import {editorialPath} from './content-impact';
import {catalogProofPage,isCatalogProofUrl,catalogFeeFaqAnswer} from './geo-publication-catalog';
const lanes=require('./geo-evidence-lanes.cjs') as {classify:(kind:Kind,item:ContentDraft|EditorialItem,fields:string[],planning?:boolean)=>EvidenceLane;VERSION:string};
export type PublicationReceipt={urls:string[];proofs:Array<EditorialClaimEvidence&{checked_at:string;verified_by:'live_official_exact_quote'|'first_party_catalog_exact'}>};
type Kind='faq'|'editorial';
type Candidate={kind:'faq';item:ContentDraft}|{kind:'editorial';item:EditorialItem};
type SemanticPacket={packetDigest:string;versionDigest:string;claims:unknown[]};
const semantic=require('./geo-semantic-review.cjs') as {prepare:(input:{kind:Kind;locale:string;versionDigest:string;context:string;fields:string[];pages:{url:string;sentences:string[]}[]})=>SemanticPacket|null};
const shadow=require('./geo-openrouter-review.cjs') as {reviewCandidate:(packet:SemanticPacket)=>Promise<{status:'openrouter_shadow_pass'|'blocked';reason:string;reviewedClaims?:number;requests:number;reviewers:Array<{model:string;provider:string;cost:0}>}>};
type Result={total:number;matched:number;proofs:EditorialClaimEvidence[];complete:boolean};
type RepairProposal={slot:number;q?:unknown;a?:unknown;title?:unknown;summary?:unknown;body?:unknown;fields?:unknown;verdict?:unknown;reason?:unknown;provider?:string};
const repair=require('./geo-backlog-repair.cjs') as {VERSION:string;snippets:(text:string,pages:SourcePage[])=>{url:string;text:string}[];prompt:(entries:unknown[])=>string;proposals:(results:unknown[],n:number)=>RepairProposal[];selectBacklogBatch:(items:Candidate[],select:(items:Candidate[],limit?:number)=>Candidate[],canRepair:(x:Candidate)=>boolean,priority:(x:Candidate)=>boolean)=>Candidate[];repairDue:(meta:ReviewPreflight|undefined)=>boolean;sourceReadySlots:<T extends {entry:{kind:Kind;excerpts:unknown[]}}>(inputs:(T|null)[],limit?:number)=>T[];repairInputStatus:(inputs:unknown[],configured:boolean)=>string};
const REPAIR_VERSION=repair.VERSION;
const auditRelevance=require('./geo-audit-evidence-relevance.cjs') as {auditQuery:(base:string,copy:string,lang:string)=>string;auditCandidates:(options:{targets:string[];copy:string;lang:string;prior?:string;discovered:string[];base:string[];safeUrl:(value:unknown)=>string|null})=>string[];selectExcerpts:(copy:string,pages:SourcePage[],lexical:typeof repair.snippets)=>{url:string;text:string}[]};
type RepairGatewayResult={requests:number;status:string;reason:string;proposals:RepairProposal[];reviewed:boolean;configured:string[];eligible:string[];attempts:{provider:string;result:string}[];rejected?:{slot:number;reason:string}[]};
const repairProvider=require('./geo-repair-model-provider.cjs') as {configuration:()=>{configured:string[];eligible:string[];unconfirmed:string[]};runRepairs:(x:{entries:unknown[];deadlineMs:number})=>Promise<RepairGatewayResult>;runBatches:(x:{entries:unknown[];deadlineMs:number;maxRequests:number;batchSize?:number;mode?:string;providerOrder?:string[];historicalPerformance?:Record<string,{attempted:number;accepted:number;latencyMs:number}>;validateAudit?:(entry:{slot:number},proposal:RepairProposal)=>string|null;loadSkill?:(name:string)=>string;allowAgent?:boolean})=>Promise<RepairGatewayResult>};
const safeRepairText=(s:unknown,max:number):s is string=>typeof s==='string'&&!!s.trim()&&s.length<=max&&!/<[^>]+>|https?:\/\//i.test(s);
function localeFor(x:Candidate){return x.kind==='faq'?(x.item.lang||detectGeoDraftLocale(x.item.q)):x.item.lang}
function replaceCopy(x:Candidate,p:RepairProposal):Candidate|null{
 if(x.kind==='faq'){
  if(!safeRepairText(p.q,1000)||!safeRepairText(p.a,5000))return null;
  const q=detectGeoDraftLocale(x.item.q)===localeFor(x)?x.item.q:p.q;
  const next={...x.item,q,a:p.a,lang:localeFor(x),review_preflight:undefined,claim_evidence:undefined};
  return faqLocale(next)&&assessGeoDraftCopy(next.q,next.a).publishable?{kind:'faq',item:next}:null;
 }
 if(!safeRepairText(p.title,170)||!safeRepairText(p.summary,360)||!safeRepairText(p.body,10000))return null;
 const next={...x.item,title:p.title,summary:p.summary,body:p.body,sections:undefined,h1_suggestion:undefined,internal_links:undefined,review_preflight:undefined,claim_evidence:undefined};
 try{return detectGeoDraftLocale(next.title)===next.lang&&assessGeoDraftCopy(next.title,next.body).publishable&&validateEditorialItem(next)&&!editorialPublicationIssues(next).length?{kind:'editorial',item:next}:null}catch{return null}
}
const evidence=require('./telegram-ops-advanced-evidence.cjs') as {
 digest:(kind:Kind,fields:string[])=>string;safeUrl:(s:unknown)=>string|null;topicUrls:(target:string)=>string[];
 readBounded:(r:Response,limit:number,mime:RegExp)=>Promise<string|null>;
 page:(url:string,request?:typeof fetch)=>Promise<string[]>;
 cyclePageReader:()=>{read:(url:string)=>Promise<string[]>;stats:()=>{fetched:number;reused:number}};
 liveProofReceipt:(fields:string[],claims:EditorialClaimEvidence[],refs:EditorialRef[],request?:typeof fetch)=>Promise<PublicationReceipt|null>;
 match:(fields:string[],pages:{url:string;sentences:string[]}[])=>Result;
 matchPublication:(fields:string[],pages:{url:string;sentences:string[]}[],lane:EvidenceLane,catalog:{url:string;sentences:string[]})=>Result;
 livePublicationReceipt:(fields:string[],claims:EditorialClaimEvidence[],refs:EditorialRef[],lane:EvidenceLane,catalog:{url:string;sentences:string[]},request?:typeof fetch)=>Promise<PublicationReceipt|null>;
 eligible:(meta:ReviewPreflight|undefined,kind:Kind,fields:string[])=>boolean;
 due:(meta:ReviewPreflight|undefined,kind:Kind,fields:string[])=>boolean;
 editorialIdentityFields:(item:EditorialItem,copyFields:string[])=>string[];
 selectReviewBatch:(items:Candidate[],limit?:number)=>Candidate[];
 discoveryRepairDue:(x:Candidate)=>boolean;
 SOURCE_DISCOVERY_VERSION:string;
 assessPublicationRisk:(kind:Kind,item:ContentDraft|EditorialItem,copyFields:string[],result:Result)=>'low'|'high';
 faqTopicTargets:(title:string)=>string[];
 selectOfficialCandidates:(targets:string[],saved:string[],discovered:string[])=>string[];
};
function fields(x:Candidate):string[]{
 if(x.kind==='faq')return [x.item.a.trim()];
 const i=x.item;
 return [i.title,i.summary,i.body,...(i.h1_suggestion?[i.h1_suggestion]:[]),...(i.sections||[]).flatMap(s=>[s.h2,s.body,...(s.subsections||[]).flatMap(h=>[h.h3,h.body])]),...(i.internal_links||[]).map(l=>l.anchor)];
}
export function evidenceLane(x:Candidate):EvidenceLane{
 try{return lanes.classify(x.kind,x.item,fields(x),x.kind==='editorial'&&editorialPublicationIssues(x.item).length>0)}catch{return 'unknown'}
}
// Bind the question, editorial identity, risk and visitor copy, not only the answer.
function identityFields(x:Candidate):string[]{
 return x.kind==='faq'?['review-v2',x.item.q,x.item.risk_level||'',...fields(x)]:evidence.editorialIdentityFields(x.item,fields(x));
}
export function reviewCopyQuality(x:Candidate):boolean{
 if(x.kind==='faq')return faqLocale(x.item)!==null&&!splitGeoDraftReviewText(x.item.a).note&&assessGeoDraftCopy(x.item.q,x.item.a).publishable&&!editorialPublicationIssues({kind:'guide',title:x.item.q,body:x.item.a}).length;
 try{return !editorialPublicationIssues(x.item).length&&!!editorialPath(x.item)&&!!validateEditorialItem(x.item)}catch{return false}
}
// Unlike draft repair, a post-publication repair must not discard the live
// heading structure, navigation links or substantive subsections.
function replaceAuditCopy(x:Candidate,p:RepairProposal):Candidate|null{
 if(x.kind==='faq')return replaceCopy(x,p);
 const f=p.fields;
 if(!Array.isArray(f)||f.length!==fields(x).length||!f.every(v=>safeRepairText(v,12000)))return null;
 let i=3;
 const h1_suggestion=x.item.h1_suggestion?f[i++]:undefined;
 const sections=x.item.sections?.map(s=>({...s,h2:f[i++],body:f[i++],subsections:s.subsections?.map(h=>({...h,h3:f[i++],body:f[i++]}))}));
 const internal_links=x.item.internal_links?.map(l=>({...l,anchor:f[i++]}));
 const item={...x.item,title:f[0],summary:f[1],body:f[2],h1_suggestion,sections,internal_links,review_preflight:undefined,claim_evidence:undefined};
 const candidate:Candidate={kind:'editorial',item};
 try{return detectGeoDraftLocale(item.title)===item.lang&&assessGeoDraftCopy(item.title,item.body).publishable&&reviewCopyQuality(candidate)?candidate:null}catch{return null}
}
function catalogFor(x:Candidate){return catalogProofPage(localeFor(x))}
function riskFor(x:Candidate,result:Result):'low'|'medium'|'high'{
 const lane=evidenceLane(x);
 if(lane==='regulatory'||lane==='mixed'||lane==='implementation')return 'high';
 if(!result.complete||result.matched!==result.total)return 'high';
 if(lane==='commercial')return 'medium';
 return evidence.assessPublicationRisk(x.kind,x.item,fields(x),result);
}
export function readyForHuman(x:Candidate){
 return reviewCopyQuality(x)&&evidence.eligible(x.item.review_preflight,x.kind,identityFields(x))&&Boolean(x.item.claim_evidence?.length);
}
export async function reviewContentPolicy(x:Candidate){
 const [domains,feedback]=await Promise.all([getCompetitorDomains(),getGeoFeedbackIndex()]);
 return domains!==null&&!auditBody([...(x.kind==='faq'?[x.item.q]:[]),...fields(x)].join('\n'),domains).length&&
  (x.kind==='faq'?!excludesFaq(feedback,x.item.q):!excludesEditorial(feedback,x.item,editorialPath(x.item)||undefined));
}
type OfficialSearchContext={audit?:boolean;remaining:number;requests:number;providers:Set<string>;configured:string[];attempted:Set<string>;queue:Promise<void>};
const providerSearch=require('./provider-search.cjs') as {
 configured:()=>string[];ORDER:string[];
 search:(input:{queries:{query:string;language:string}[];maxCalls:number;maxResults:number;timeoutMs:number;providers:string[];officialUrl:(url:unknown)=>string|null})=>Promise<{results:{url:string;source:string}[];request_count:number;diagnostics:{provider:string;status:string}[]}>;
};
function officialSearchContext(now:string,audit=false):OfficialSearchContext{
 const configured=providerSearch.configured();
 return {audit,remaining:3,requests:0,providers:new Set(),configured,attempted:new Set(),queue:Promise.resolve()};
}
async function discover(x:Candidate,context?:OfficialSearchContext){
 const title=x.kind==='faq'?x.item.q:x.item.title;
 const lang=localeFor(x);
 const targets=x.kind==='editorial'?Array.from(new Set([x.item.related_service||x.item.target,...evidence.faqTopicTargets([title,x.item.primary_keyword||''].join(' '))])):evidence.faqTopicTargets(title);
 const baseQuery=officialSourceQueries({title,lang,target:targets[0],...(x.kind==='editorial'?{primary_keyword:x.item.primary_keyword}:{})})[0];
 const query=context?.audit?auditRelevance.auditQuery(baseQuery,[title,...fields(x)].join('\n'),lang):baseQuery;
 const saved=(x.item.evidence_refs||[]).map(r=>evidence.safeUrl(r.url)).filter((u):u is string=>!!u);
 const reviewed=x.kind==='editorial'&&x.item.status==='approved'?(x.item.verified_sources||[]).map(evidence.safeUrl).filter((u):u is string=>!!u):[];
 let discovered:string[]=[];
 if(query&&context){
  // Serialize requests from the four parallel candidates: one bounded shared
  // search budget per audit, no duplicate provider attempts in this cycle.
  const task=context.queue.then(async()=>{
   const pool=context.configured.filter(p=>!context.attempted.has(p));
   if(!pool.length||context.remaining<=0)return;
   const rotation=Math.floor(Date.now()/(3*3600000))%pool.length;
   const providers=pool.slice(rotation).concat(pool.slice(0,rotation));
   const limit=Math.min(context.audit?1:2,context.remaining);
   try{
    const result=await providerSearch.search({queries:[{query,language:lang}],maxCalls:limit,maxResults:5,timeoutMs:5000,providers,officialUrl:evidence.safeUrl});
    context.requests+=result.request_count;
    for(const d of result.diagnostics){context.attempted.add(d.provider);context.providers.add(d.provider+':'+d.status);}
    context.remaining=Math.max(0,context.remaining-Math.max(result.request_count,result.diagnostics.length));
    discovered=result.results.map(r=>evidence.safeUrl(r.url)).filter((u):u is string=>!!u);
   }catch{context.remaining=Math.max(0,context.remaining-limit);}
  });
  context.queue=task.catch(()=>{});
  await task;
 }
 if(query&&!discovered.length)try{
  const r=await fetch('https://www.bing.com/search?format=rss&q='+encodeURIComponent(query),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(7000),headers:{Accept:'application/rss+xml'}});
  const xml=await evidence.readBounded(r,250000,/(?:rss|xml)/i);
  if(xml)discovered=officialResultsFromRss(xml,5).map(r=>evidence.safeUrl(r.url)).filter((u):u is string=>!!u);
  context?.providers.add('bing:'+(discovered.length?'ok':'empty'));
 }catch{context?.providers.add('bing:unavailable');}
 // Search snippets never become evidence: every candidate is fetched from
 // its allowlisted official origin and only live excerpts go to the skills.
 const base=evidence.selectOfficialCandidates(targets,[...reviewed,...saved],discovered);
 // A prior specific official reference is a candidate only; fetch it live
 // under the same three-URL cap, leaving room for fresh discovery.
 const priorSpecific=reviewed.find(u=>new URL(u).pathname!=='/'||new URL(u).search.length>0);
 if(context?.audit)return auditRelevance.auditCandidates({targets,copy:[title,...fields(x)].join('\n'),lang,prior:priorSpecific,discovered,base,safeUrl:evidence.safeUrl});
 return Array.from(new Set([...(priorSpecific?[priorSpecific]:[]),...(context&&discovered.length?[discovered[0]]:[]),...base,...discovered])).slice(0,3);
}
type SourcePage={url:string;sentences:string[]};
async function check(x:Candidate,collectPacket?:(packet:SemanticPacket)=>void,collectPages?:(pages:SourcePage[])=>void,providedPages?:SourcePage[],allowCatalogRepair=true):Promise<Candidate>{
 // Only a trailing procedural note may be removed, and only if remaining
 // copy passes all checks and has live exact coverage. No legal paraphrase.
 if(allowCatalogRepair&&x.kind==='faq'){
  const answer=catalogFeeFaqAnswer(x.item.q,localeFor(x));
  if(answer&&answer!==x.item.a&&await reviewContentPolicy(x).catch(()=>false)){
   const next={kind:'faq' as const,item:{...x.item,a:answer,lang:localeFor(x),review_preflight:undefined,claim_evidence:undefined}};
   const verified=await check(next,undefined,undefined,[],false);
   if(readyForHuman(verified)&&autoPublicationBlockReason(verified,true)===null){
    verified.item.review_preflight!.repair_version=REPAIR_VERSION;
    verified.item.review_preflight!.repair_attempted_at=new Date().toISOString();
    return verified;
   }
  }
 }
 const candidate:Candidate=x.kind==='faq'?{kind:'faq',item:{...x.item,a:splitGeoDraftReviewText(x.item.a).answer}}:x;
 const allowed=await reviewContentPolicy(candidate).catch(()=>false);
 const lane=evidenceLane(candidate);
 // Technical proposals never become visitor copy. Approved commercial
 // scope is checked against the deployed catalog, not a government website.
 if(lane==='implementation'){
  const prior=x.item.review_preflight;
  const meta:ReviewPreflight={status:'blocked',digest:evidence.digest(x.kind,identityFields(x)),checked_at:new Date().toISOString(),matched:0,total:0,reason:'implementation_handoff',attempts:(prior?.attempts||0)+1,archived:false,...(prior?.repair_version===REPAIR_VERSION?{repair_version:prior.repair_version,repair_attempted_at:prior.repair_attempted_at}:{}),source_discovery_version:evidence.SOURCE_DISCOVERY_VERSION,evidence_lane:lane,evidence_lane_version:lanes.VERSION};
  return {...x,item:{...x.item,review_preflight:meta}} as Candidate;
 }
 const catalog=catalogFor(candidate);
 const catalogComplete=allowed&&evidence.matchPublication(fields(candidate),[],lane,catalog).complete;
 const urls=allowed&&lane!=='commercial'&&!catalogComplete?(providedPages?providedPages.map(p=>p.url):await discover(candidate)):[];
 const pages=providedPages||await Promise.all(urls.map(async url=>({url,sentences:await evidence.page(url)})));
 collectPages?.(pages);
 const result=evidence.matchPublication(fields(candidate),pages,lane,catalogFor(candidate));
 const ready=allowed&&result.complete&&reviewCopyQuality(candidate);
 const reviewed=ready?candidate:x;
 const classified=riskFor(reviewed,result);
 const original={...reviewed,item:{...reviewed.item,risk_level:classified}} as Candidate;
 const prior=x.item.review_preflight;
 const same=prior?.digest===evidence.digest(x.kind,identityFields(x));
 const attempts=(same?(prior?.attempts||0):0)+1;
 // Do not exhaust a draft merely because the repair provider was offline.
 const exhausted=allowed&&pages.some(p=>p.sentences.length)&&(!result.complete||!reviewCopyQuality(candidate))&&attempts>=3&&same&&prior?.repair_version===REPAIR_VERSION;
 const meta:ReviewPreflight={evidence_lane:lane,evidence_lane_version:lanes.VERSION,status:ready?'ready':'blocked',source_discovery_version:evidence.SOURCE_DISCOVERY_VERSION,attempts,archived:!ready&&exhausted,digest:evidence.digest(x.kind,identityFields(original)),checked_at:new Date().toISOString(),matched:result.matched,total:result.total,reason:!allowed?'policy_unavailable_or_excluded':!result.complete?(lane==='commercial'?'first_party_scope_not_fully_verified':!urls.length?'no_official_candidates':!pages.some(p=>p.sentences.length)?'official_sources_unavailable':'exact_claim_coverage_incomplete'):!reviewCopyQuality(candidate)?'copy_quality_failed':'ready'};
 // Preserve only version-bound shadow diagnostics; they are never exact proof.
 if(prior?.semantic_shadow?.version_digest===meta.digest)meta.semantic_shadow=prior.semantic_shadow;
 if(prior?.repair_version===REPAIR_VERSION&&prior?.digest===meta.digest){meta.repair_version=prior.repair_version;meta.repair_attempted_at=prior.repair_attempted_at;}
 if(collectPacket&&!ready&&allowed&&reviewCopyQuality(original)&&!meta.archived&&!meta.semantic_shadow){
  const title=original.kind==='faq'?original.item.q:original.item.title;
  const locale=original.kind==='faq'?detectGeoDraftLocale(title):original.item.lang;
  const packet=semantic.prepare({kind:original.kind,locale,versionDigest:meta.digest,context:title,fields:fields(original),pages:pages.filter(p=>p.sentences.length)});
  if(packet)collectPacket(packet);
 }
 if(!ready)return {...original,item:{...original.item,review_preflight:meta}} as Candidate;
 const refs:EditorialRef[]=Array.from(new Set(result.proofs.map(p=>p.url))).map(url=>({id:'official_'+createHash('sha256').update(url).digest('hex').slice(0,24),label:new URL(url).hostname,source:isCatalogProofUrl(url)?'approved_package_catalog':'official_live_html',kind:isCatalogProofUrl(url)?'first_party_catalog':'official_candidate',url,observed_at:meta.checked_at}));
 const existing=(original.item.evidence_refs||[]).filter(r=>!refs.some(n=>n.id===r.id||n.url===r.url));
 const evidence_refs=[...refs,...existing].slice(0,12);
 return {...original,item:{...original.item,evidence_refs,evidence_ids:evidence_refs.map(r=>r.id),claim_evidence:result.proofs,review_preflight:meta}} as Candidate;
}
// A ready badge is not authorization. Re-read exactly the saved source pages
// and policy at confirmation, before the existing versioned admin mutation.
export async function liveReadyForHuman(x:Candidate):Promise<boolean>{
 if(!readyForHuman(x)||!await reviewContentPolicy(x).catch(()=>false))return false;
 const receipt=await evidence.livePublicationReceipt(fields(x),x.item.claim_evidence||[],x.item.evidence_refs||[],evidenceLane(x),catalogFor(x));
 return !!receipt;
}
// Risk is metadata, not a blanket publication ban. Sensitive content requires
// the owner policy plus the same fresh, version-bound evidence as other copy.
export function autoPublicationBlockReason(x:Candidate,allowHighRisk=false):string|null{
 try{
  if(x.item.status!=='pending')return 'not_pending';
  const lane=evidenceLane(x);
  if(lane==='implementation')return 'implementation_handoff';
  if(!['low','medium','high'].includes(x.item.risk_level||''))return 'risk_unclassified';
  if(x.item.risk_level!=='low'&&!allowHighRisk)return 'sensitive_publication_disabled';
  if(x.item.review_preflight?.archived===true)return 'review_archived';
  if(x.kind==='faq'&&!faqLocale(x.item))return 'faq_translation_required';
  if(!reviewCopyQuality(x))return 'requires_finished_visitor_copy';
  const meta=x.item.review_preflight;
  if(!meta||meta.evidence_lane_version!==lanes.VERSION)return 'review_not_checked';
  if(meta.status!=='ready')return 'review_blocked';
  if(meta.evidence_lane!==lane)return 'review_lane_changed';
  if(!evidence.eligible(meta,x.kind,identityFields(x)))return 'review_version_or_freshness_invalid';
  if(!x.item.claim_evidence?.length)return 'claim_evidence_missing';
  if(riskFor(x,{complete:true,total:meta.total,matched:meta.matched,proofs:x.item.claim_evidence||[]})!==x.item.risk_level)return 'independent_risk_check_failed';
  if(x.kind==='editorial'&&(detectGeoDraftLocale(x.item.title)!==x.item.lang||!assessGeoDraftCopy(x.item.title,x.item.body).publishable))return 'editorial_locale_or_copy_invalid';
  return null;
 }catch{return 'invalid_candidate'}
}
export function canProbeAutoPublication(x:Candidate,allowHighRisk=false):boolean{return autoPublicationBlockReason(x,allowHighRisk)===null;}
export async function liveAutoPublicationReceipt(x:Candidate,request:typeof fetch=fetch,allowHighRisk=false):Promise<PublicationReceipt|null>{
 if(!canProbeAutoPublication(x,allowHighRisk)||!await reviewContentPolicy(x).catch(()=>false))return null;
 const domains=await getCompetitorDomains().catch(()=>null);
 if(domains===null||!(x.item.claim_evidence||[]).every(p=>isDisplayable(p.url,domains)))return null;
 const receipt=await evidence.livePublicationReceipt(fields(x),x.item.claim_evidence||[],x.item.evidence_refs||[],evidenceLane(x),catalogFor(x),request);
 if(!receipt||receipt.proofs.length!==x.item.review_preflight?.matched||receipt.proofs.length!==x.item.review_preflight?.total)return null;
 return receipt;
}
// Existing signed tick only, at most twelve candidates and 3 source URLs each.
// One version-checked save; conflicts are not retried blindly.
function shadowIdentity(receipt:SemanticShadowReceipt|undefined){
 if(!receipt)return null;
 return JSON.stringify([receipt.version_digest,receipt.packet_digest,receipt.checked_at,receipt.status,receipt.reason,receipt.reviewed_claims,receipt.requests,receipt.reviewers.map(r=>[r.model,r.provider,r.cost]),receipt.publication_authorized,receipt.independent_gateway_verified]);
}
// An existing auto-published guide owns its locale + route. Pending variants
// are improvement suggestions, not new URLs; preserve them for traceability.
function routeImprovementTarget(item:EditorialItem,items:EditorialItem[]){
 if(item.status!=='pending'||!['guide','comparison'].includes(item.kind)||!item.slug||item.target!==item.slug)return undefined;
 return items.find(x=>x.status==='approved'&&x.auto_published===true&&x.id!==item.id&&x.lang===item.lang&&['guide','comparison'].includes(x.kind)&&x.target===item.target&&x.slug===item.slug);
}
// Owner-approved, one-time consolidation of previously reviewed duplicates.
// Official pages must still support the fixed replacement copy at execution.
// This is an existing-route maintenance action, not a new publication.
export async function runDrainGuideConsolidation(now:string){
 const drain=require('./geo-drain-editorial.cjs');
 type Saved={version:string;checked_at:string;revised:number;retired:number;sources:string[];receipt:Array<{id:string;before:EditorialItem;after:EditorialItem;action:string}>};
 type DrainContent=SiteContent&{geoDrainGuideConsolidation?:Saved};
 const c=await getContent() as DrainContent;
 const prior=c.geoDrainGuideConsolidation;
 if(prior&&prior.version===drain.VERSION)return {status:'previously_saved',revised:0,retired:0,previously_revised:prior.revised,previously_retired:prior.retired};
 if(!drain.inventory(c.editorialItems))return {status:'revision_mismatch_or_absent',revised:0,retired:0};
 const urls=[drain.LAW,drain.FAQ] as string[];
 const reader=evidence.cyclePageReader();
 const pages=Object.fromEntries(await Promise.all(urls.map(async url=>[url,await reader.read(url)])));
 const plan=drain.plan(c.editorialItems,pages,now) as {version:string;items:EditorialItem[];receipt:Saved['receipt'];revised:number;retired:number;sources:string[]}|null;
 if(!plan)return {status:'official_evidence_unavailable',revised:0,retired:0,source_diagnostics:drain.sourceDiagnostics(pages)};
 const revisions=plan.receipt.filter(x=>x.action==='canonical_revised');
 if(revisions.length!==3||plan.retired!==8)return {status:'invalid_plan',revised:0,retired:0};
 for(const row of revisions){
  const x:Candidate={kind:'editorial',item:row.after};
  if(!reviewCopyQuality(x)||!await reviewContentPolicy(x).catch(()=>false))return {status:'validation_blocked',revised:0,retired:0};
 }
 const receipt:Saved={version:plan.version,checked_at:now,revised:plan.revised,retired:plan.retired,sources:plan.sources,receipt:plan.receipt};
 try{
  await setContent({editorialItems:plan.items,geoDrainGuideConsolidation:receipt} as Partial<DrainContent>,{replaceArrays:true,expectedUpdatedAt:c.updatedAt});
  const saved=await getContent() as DrainContent;
  if(!saved.geoDrainGuideConsolidation||drain.hash(saved.geoDrainGuideConsolidation)!==drain.hash(receipt)||!receipt.receipt.every(r=>saved.editorialItems.some(i=>i.id===r.id&&drain.hash(i)===drain.hash(r.after))))return {status:'save_unconfirmed',revised:0,retired:0};
  return {status:'saved_verified',revised:plan.revised,retired:plan.retired,source_fetches:reader.stats().fetched,added_inference_requests:0,independently_verified:false};
 }catch{return {status:'save_conflict_or_unavailable',revised:0,retired:0};}
}

export async function runReviewEvidenceBatch(historicalPerformance?:Record<string,{attempted:number;accepted:number;latencyMs:number}>){
 if(!getSupabaseCredentials())return {status:'storage_unavailable',processed:0,ready:0};
 const c=await getContent();
 const items:Candidate[]=[...c.drafts.filter(i=>i.status==='pending').map(item=>({kind:'faq' as const,item})),...c.editorialItems.filter(i=>i.status==='pending').map(item=>({kind:'editorial' as const,item}))];
 const technical=items.filter(x=>x.kind==='editorial'&&['technical_seo','internal_link'].includes(x.item.kind));
 const routeImprovements=items.filter(x=>x.kind==='editorial'&&!!routeImprovementTarget(x.item,c.editorialItems));
 const visitorItems=items.filter(x=>!technical.includes(x)&&!routeImprovements.includes(x));
 const laneCounts:Record<string,number>={};
 for(const item of items){const lane=evidenceLane(item);laneCounts[lane]=(laneCounts[lane]||0)+1;}
 const repairable=(x:Candidate)=>repair.repairDue(x.item.review_preflight);
 const eligibleItems=visitorItems.filter(x=>{
  const lane=evidenceLane(x),meta=x.item.review_preflight;
  if(meta?.evidence_lane_version!==lanes.VERSION)return true;
  if(repairable(x))return true;
  if(lane==='implementation'&&meta?.digest===evidence.digest(x.kind,identityFields(x))&&meta.repair_version===REPAIR_VERSION)return false;
  return repairable(x)||evidence.discoveryRepairDue(x)||evidence.due(x.item.review_preflight,x.kind,identityFields(x));
 });
 const selected=repair.selectBacklogBatch(eligibleItems,evidence.selectReviewBatch,repairable,x=>x.kind==='faq'&&!!catalogFeeFaqAnswer(x.item.q,localeFor(x)));
 if(!selected.length)return {status:'idle',processed:0,ready:0,technical_tasks:technical.length,route_improvements:routeImprovements.length,evidence_lanes:laneCounts};
 const packets=new Map<number,SemanticPacket>();
 const sourcePages=new Map<number,SourcePage[]>();
 const checked:Candidate[]=[];
 // Bounded source I/O in groups of four, three official URLs per item.
 for(let offset=0;offset<selected.length;offset+=4){
  const group=await Promise.all(selected.slice(offset,offset+4).map((x,i)=>check(x,p=>packets.set(offset+i,p),p=>sourcePages.set(offset+i,p))));
  checked.push(...group);
 }
 // Reuse the existing free two-model review budget rather than add model calls.
 const repairDue=checked.map((x,i)=>({x,i})).filter(({x,i})=>x.item.review_preflight?.status==='blocked'&&(repairable(selected[i])||(!x.item.review_preflight.archived&&selected[i].item.review_preflight?.repair_version!==REPAIR_VERSION))&&x.item.review_preflight.reason!=='policy_unavailable_or_excluded');
 // Gather from all already checked records (at most twelve), then allocate
 // at most four model slots to source-backed candidates. No extra source reads
 // for ordinary checked records; implementation plans use their existing cap.
 const repairSearch=officialSearchContext(new Date().toISOString());
 const repairPages=evidence.cyclePageReader();
 const prepareRepairInput=async ({i}:{i:number})=>{
  const original=selected[i];
  if(!await reviewContentPolicy(original).catch(()=>false))return null;
  let pages=sourcePages.get(i)||[];
  if(!pages.some(p=>p.sentences.length)){
   pages=await Promise.all((await discover(original,repairSearch)).map(async url=>({url,sentences:await repairPages.read(url)})));
  }
  const text=original.kind==='faq'?original.item.q+' '+original.item.a:[original.item.title,original.item.summary,original.item.body].join(' ');
  const own=original.kind==='editorial'&&original.item.kind==='packages'||['commercial','mixed'].includes(evidenceLane(original));
  const excerpts=repair.snippets(text,[...pages,...(own?[catalogFor(original)]:[])]);
  if(!excerpts.length)return null;
  return {i,original,pages,entry:{kind:original.kind,locale:localeFor(original),original:text.slice(0,2500),excerpts}};
 };
 const repairInputs:Awaited<ReturnType<typeof prepareRepairInput>>[]=[];
 for(let offset=0;offset<repairDue.length;offset+=4){
  repairInputs.push(...await Promise.all(repairDue.slice(offset,offset+4).map(prepareRepairInput)));
 }
 const inputs=repair.sourceReadySlots(repairInputs,4);
 const repairConfig=repairProvider.configuration();
 const repairConfigured=repairConfig.configured.length>0;
 let repairAttempts:{provider:string;result:string}[]=[];
 let repairRequests=0,repaired=checked.filter((x,i)=>x.kind==='faq'&&selected[i].kind==='faq'&&x.item.a!==(selected[i].item as ContentDraft).a&&readyForHuman(x)).length,repairStatus=repaired&&!inputs.length?'catalog_exact_repair':repair.repairInputStatus(inputs,repairConfigured);
 if(inputs.length&&repairConfigured){
  const trial=await repairProvider.runBatches({entries:inputs.map((x,slot)=>({...x.entry,slot})),deadlineMs:65000,maxRequests:3,batchSize:2,historicalPerformance})
   .catch(()=>({requests:0,status:'blocked',reason:'provider_unavailable',proposals:[],reviewed:false,configured:repairConfig.configured,eligible:repairConfig.eligible,attempts:[]} as RepairGatewayResult));
  const proposals=trial.proposals;
  repairRequests=trial.requests;repairStatus=trial.status+':'+trial.reason;repairAttempts=trial.attempts;
  // Authentication, quota, timeout and malformed responses are not exhausted
  // repairs. Only a verified proposal response spends this version's attempt.
  if(trial.reviewed)for(let slot=0;slot<inputs.length;slot++){
   const input=inputs[slot];
   if(proposals.length&&!proposals.some(p=>p.slot===slot))continue;
   const meta=checked[input.i].item.review_preflight!;
   meta.repair_version=REPAIR_VERSION;meta.repair_attempted_at=new Date().toISOString();
   meta.archived=false;
  }
  const used=new Set<number>();
  for(const proposal of proposals){
   if(used.has(proposal.slot))continue;
   const input=inputs[proposal.slot],next=replaceCopy(input.original,proposal);
   if(!next)continue;
   if(next.kind==='faq'&&(c.faqs.some(f=>f.q===next.item.q)||c.drafts.some(f=>f!==input.original.item&&f.q===next.item.q)||checked.some((f,j)=>j!==input.i&&f.kind==='faq'&&f.item.q===next.item.q)))continue;
   if(evidenceLane(next)==='implementation')continue;
   const verified=await check(next,undefined,undefined,input.pages);
   if(!reviewCopyQuality(verified)||!await reviewContentPolicy(verified).catch(()=>false))continue;
   verified.item.review_preflight!.archived=false;
   verified.item.review_preflight!.repair_version=REPAIR_VERSION;
   verified.item.review_preflight!.repair_attempted_at=new Date().toISOString();
   checked[input.i]=verified;used.add(proposal.slot);repaired++;
  }
 }
 // At most one real candidate per existing tick, with live verified zero-cost
 // OpenRouter quota. No credentials means no inference; no new scheduler.
 // Shadow diagnostics cannot unlock either human or automated publication.
 let shadowStatus='not_attempted';
 const index=checked.findIndex((x,i)=>packets.has(i)&&!!x.item.review_preflight);
 if(index>=0&&process.env.OPENROUTER_API_KEY&&repairRequests===0&&!inputs.length){
  const packet=packets.get(index)!;
  const r=await shadow.reviewCandidate(packet).catch(()=>({status:'blocked' as const,reason:'shadow_review_unavailable',reviewedClaims:0,requests:0,reviewers:[]}));
  const meta=checked[index].item.review_preflight!;
  // Do not consume a candidate's one review attempt if no inference occurred.
  if(r.requests>0)meta.semantic_shadow={version_digest:meta.digest,packet_digest:packet.packetDigest,checked_at:new Date().toISOString(),status:r.status,reason:r.reason,reviewed_claims:r.reviewedClaims||0,requests:r.requests,reviewers:r.reviewers,publication_authorized:false,independent_gateway_verified:false};
  shadowStatus=r.status+':'+r.reason;
 }else if(index>=0)shadowStatus=inputs.length?'repair_owns_model_budget':'credential_unavailable';
 const faq=new Map<ContentDraft,ContentDraft>(),editorial=new Map<EditorialItem,EditorialItem>();
 for(let i=0;i<selected.length;i++){
  const before=selected[i],after=checked[i];
  if(before.kind==='faq'&&after.kind==='faq')faq.set(before.item,after.item);
  if(before.kind==='editorial'&&after.kind==='editorial')editorial.set(before.item,after.item);
 }
 const patch:Partial<SiteContent>={...(faq.size?{drafts:c.drafts.map(i=>faq.get(i)||i)}:{}),...(editorial.size?{editorialItems:c.editorialItems.map(i=>editorial.get(i)||i)}:{})};
 await setContent(patch,{replaceArrays:true,expectedUpdatedAt:c.updatedAt});
 const saved=await getContent();
 const verified=checked.every(x=>{
  const records=x.kind==='faq'?saved.drafts.filter(i=>i.q===(x.item as ContentDraft).q):saved.editorialItems.filter(i=>i.id===(x.item as EditorialItem).id);
  return records.some(i=>i.review_preflight?.digest===x.item.review_preflight?.digest&&i.review_preflight?.checked_at===x.item.review_preflight?.checked_at&&i.review_preflight?.source_discovery_version===evidence.SOURCE_DISCOVERY_VERSION&&i.review_preflight?.evidence_lane===x.item.review_preflight?.evidence_lane&&i.review_preflight?.evidence_lane_version===lanes.VERSION&&i.review_preflight?.repair_version===x.item.review_preflight?.repair_version&&shadowIdentity(i.review_preflight?.semantic_shadow)===shadowIdentity(x.item.review_preflight?.semantic_shadow)&&i.status==='pending');
 });
 if(!verified)throw Error('review_evidence_readback_unverified');
 return {status:'saved_verified',processed:checked.length,archived_selected:selected.filter(x=>x.item.review_preflight?.archived).length,repaired,repair_status:repairStatus,repair_requests:repairRequests,repair_candidates:repairDue.length,repair_source_ready:repairInputs.filter(Boolean).length,repair_selected:inputs.length,repair_providers_configured:repairConfig.configured,repair_providers_eligible:repairConfig.eligible,repair_provider_attempts:repairAttempts,repair_search_requests:repairSearch.requests,repair_search_providers:Array.from(repairSearch.providers),ready:checked.filter(readyForHuman).length,technical_tasks:technical.length,route_improvements:routeImprovements.length,semantic_shadow:shadowStatus,evidence_lanes:laneCounts};
}


/** Post-publication skill audit: inspect current auto-published copies, not
 * stale publication snapshots. No approval gate and no new schedule/table.
 * Keep the before/after copies in the existing optimistic-lock content store.
 */
type PostAuditRecord={key:string;digest:string;checked_at:string;status:'no_issue_found'|'repaired'|'uncertain'|'source_unavailable';reason:string;provider?:string;urls:string[];visibility_before?:'found'|'not_found'|'unavailable';route_improvement_ids?:string[];before?:unknown;after?:unknown};
type PostAuditState={tick:string;records:PostAuditRecord[]};
type PostAuditContent=SiteContent&{geoPostPublicationAudit?:PostAuditState};
async function auditPublicCopy(x:Candidate):Promise<'found'|'not_found'|'unavailable'>{
 const raw=x.kind==='editorial'?editorialPath(x.item):(localeFor(x)==='ar'?'':'/'+localeFor(x))+'/faq';
 if(!raw||!/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*\/?$/.test(raw))return 'unavailable';
 const route=raw==='/'?raw:raw.replace(/\/$/,'');
 const normalize=(s:string)=>s.normalize('NFKC').replace(/\s+/g,' ').trim();
 try{
  const res=await fetch('https://free-llm-api-1-didl.onrender.com'+route,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000),headers:{Accept:'text/html'}});
  const html=await evidence.readBounded(res,2000000,/^text\/html(?:;|$)/i);
  if(!html)return 'unavailable';
  const clean=normalize(html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|head|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&apos;|&#39;/gi,"'"));
  const sample=normalize(x.kind==='faq'?x.item.q:x.item.body).slice(0,90);
  return sample.length>=8&&clean.includes(sample)?'found':'not_found';
 }catch{return 'unavailable'}
}
export async function runPostPublicationAudit(now:string,historicalPerformance?:Record<string,{attempted:number;accepted:number;latencyMs:number}>,requestBudget=4,selectionLimit=4,overlay?:{sha256:string;loadSkill:(name:string)=>string}){
 const empty={status:'not_attempted',selected:0,reviewed:0,repaired:0,uncertain:0,remaining:0,requests:0,visible:0,notFound:0,visibilityUnavailable:0,searchRequests:0,searchProviders:[] as string[],searchConfigured:[] as string[],providerAttempts:[] as {provider:string;result:string}[]};
 const c=await getContent() as PostAuditContent;
 const tick=String(Math.floor(Date.parse(now)/(3*3600000)));
 const prior=c.geoPostPublicationAudit;
 if(prior?.tick===tick)return {...empty,status:'already_checked'};
 const records=Array.isArray(prior?.records)?prior.records:[];
 const all:Array<{key:string;candidate:Candidate;live:unknown}>=[];
 for(const item of c.editorialItems)if(item.status==='approved'&&item.auto_published===true)all.push({key:'editorial:'+item.id,candidate:{kind:'editorial',item},live:item});
 for(const faq of c.faqs)if(faq.approval_method==='automated'){
  const draft=c.drafts.find(x=>x.status==='approved'&&x.q===faq.q);
  if(draft)all.push({key:'faq:'+faq.q,candidate:{kind:'faq',item:{...draft,q:faq.q,a:faq.a,lang:faq.lang||draft.lang||detectGeoDraftLocale(faq.q)}},live:faq});
 }
 const improvements=new Map<string,EditorialItem[]>();
 for(const item of c.editorialItems){const target=routeImprovementTarget(item,c.editorialItems);if(target){const key='editorial:'+target.id;improvements.set(key,[...(improvements.get(key)||[]),item]);}}
 const digestOf=(x:typeof all[number])=>createHash('sha256').update(JSON.stringify([localeFor(x.candidate),identityFields(x.candidate),...(improvements.get(x.key)||[]).map(i=>[i.id,i.title,i.summary,i.body])])).digest('hex');
 const queue=require('./geo-audit-queue.cjs').planAuditQueue(all.map(x=>({key:x.key,digest:digestOf(x),hasImprovement:improvements.has(x.key)})),records,Date.parse(now),selectionLimit===6?6:4) as {selected:Array<{key:string}>;outstanding:number;ready:number;cooling:number;freshSelected:number;retrySelected:number};
 const byKey=new Map(all.map(x=>[x.key,x]));
 const selected=queue.selected.map(x=>byKey.get(x.key)!);
 const queueMetrics={...(overlay?{effective_skill_sha256:overlay.sha256}:{}),selection_cap:selectionLimit===6?6:4,evidence_revision:'claim-topic-source-v3',readyRemaining:queue.ready,cooldownRemaining:queue.cooling,freshSelected:queue.freshSelected,retrySelected:queue.retrySelected,sourceReady:0,officialPageFetches:0,officialPageReuses:0};
 if(!selected.length)return {...empty,...queueMetrics,status:'nothing_due',remaining:queue.outstanding};
 const out={...empty,...queueMetrics,status:'partial',selected:selected.length,remaining:queue.outstanding};
 const searchContext=officialSearchContext(now,true);
 const sourcePages=evidence.cyclePageReader();
 const visibility=Promise.all(selected.map(entry=>auditPublicCopy(entry.candidate)));
 const packets=await Promise.all(selected.map(async (entry,slot)=>{
  const x=entry.candidate;
  if(!await reviewContentPolicy(x).catch(()=>false))return null;
  const lane=evidenceLane(x);
  if(lane==='implementation')return null;
  const urls=(await discover(x,searchContext)).slice(0,3);
  const pages=await Promise.all(urls.map(async url=>({url,sentences:await sourcePages.read(url)})));
  if(lane==='commercial'||lane==='mixed')pages.push(catalogFor(x));
  const text=x.kind==='faq'?x.item.q+' '+x.item.a:fields(x).join('\n');
  const excerpts=auditRelevance.selectExcerpts(text,pages,repair.snippets);
  if(!excerpts.length||text.length>12000)return null;
  return {slot,kind:x.kind,locale:localeFor(x),lane,copy_quality:reviewCopyQuality(x),text,...(x.kind==='editorial'?{copy_fields:fields(x)}:{}),excerpts,route_improvements:(improvements.get(entry.key)||[]).slice(0,2).map(i=>({id:i.id,topic:i.title,proposal:i.summary.slice(0,300)}))};
 }));
 out.searchRequests=searchContext.requests;out.searchProviders=Array.from(searchContext.providers);out.searchConfigured=searchContext.configured;
 const ready=packets.filter((p):p is NonNullable<typeof p>=>p!==null);
 out.sourceReady=ready.length;
 const sourceStats=sourcePages.stats();
 out.officialPageFetches=sourceStats.fetched;out.officialPageReuses=sourceStats.reused;
 const audits:PostAuditRecord[]=[];
 // Local outcome receipts are emitted only after the exact optimistic write is read back.
 const outcomeRows:Array<{record:PostAuditRecord;locale:string;verdict:unknown}>=[];
 for(let i=0;i<selected.length;i++)if(!packets[i]){
  const record:PostAuditRecord={key:selected[i].key,digest:digestOf(selected[i]),checked_at:now,status:'source_unavailable',reason:'source_or_policy_unavailable',urls:[]};
  audits.push(record);outcomeRows.push({record,locale:localeFor(selected[i].candidate),verdict:null});
 }
 const faqs=[...c.faqs],drafts=[...c.drafts],editorialItems=[...c.editorialItems];
 if(ready.length){
  const validateAudit=(entry:{slot:number},p:RepairProposal):string|null=>{
   const packet=packets[entry.slot],x=selected[entry.slot]?.candidate;
   if(!packet||!x)return 'audit_slot_invalid';
   if(p.verdict==='no_issue_found'&&!packet.copy_quality)return 'audit_copy_quality_requires_rewrite';
   if(p.verdict!=='rewrite')return null;
   if(packet.lane==='commercial'||packet.lane==='mixed')return 'audit_commercial_rewrite_not_supported';
   const next=replaceAuditCopy(x,p);
   if(!next||!reviewCopyQuality(next)||evidenceLane(next)==='implementation')return 'audit_rewrite_invalid';
   if(JSON.stringify(identityFields(next))===JSON.stringify(identityFields(x)))return 'audit_rewrite_unchanged';
   return null;
  };
  const result=await repairProvider.runBatches({entries:ready,mode:'audit',batchSize:3,historicalPerformance,maxRequests:Math.max(0,Math.min(4,Number.isSafeInteger(requestBudget)?requestBudget:0)),deadlineMs:75000,providerOrder:['groq','gemini','openrouter'],validateAudit,...(overlay?{loadSkill:overlay.loadSkill,allowAgent:false}:{})}).catch(()=>({requests:0,proposals:[],reason:'provider_unavailable',attempts:[],rejected:[]}));
  out.requests=result.requests;
  out.providerAttempts=result.attempts;
  const failure=result.reason;
  const answers=result.proposals as Array<RepairProposal&{verdict?:unknown;reason?:unknown;provider?:string}>;
  for(const packet of ready){
   const entry=selected[packet.slot],x=entry.candidate,p=answers.find(z=>z.slot===packet.slot);
   const audit:PostAuditRecord={key:entry.key,digest:digestOf(entry),checked_at:now,status:'uncertain',reason:typeof p?.reason==='string'?p.reason.slice(0,400):(result.rejected?.filter(r=>r.slot===packet.slot).at(-1)?.reason||failure||'missing_model_verdict'),provider:p?.provider,urls:Array.from(new Set(packet.excerpts.map(e=>e.url))),route_improvement_ids:packet.route_improvements.map(i=>i.id)};
   if(p&&['no_issue_found','rewrite','uncertain'].includes(String(p.verdict)))out.reviewed++;
   if(p?.verdict==='no_issue_found'&&packet.copy_quality)audit.status='no_issue_found';
   if(p?.verdict==='rewrite'){
    const next=replaceAuditCopy(x,p);
    // Commercial scope and price claims are not rewritten by this audit.
    // Any unsupported commercial copy remains flagged instead of changing prices.
    if(next&&packet.lane!=='commercial'&&packet.lane!=='mixed'&&evidenceLane(next)!=='implementation'&&reviewCopyQuality(next)&&await reviewContentPolicy(next).catch(()=>false)){
     if(next.kind==='editorial'&&x.kind==='editorial'){
      const i=editorialItems.findIndex(z=>z.id===x.item.id);
      if(i>=0&&JSON.stringify(fields(next))!==JSON.stringify(fields(x))){
       const updated={...next.item,updatedAt:now,verified_sources:[],cited_sources:[],source_verification:'not_independently_checked' as const};
       audit.before=editorialItems[i];editorialItems[i]=updated;audit.after=updated;
       audit.digest=digestOf({...entry,candidate:{kind:'editorial',item:updated}});audit.status='repaired';
      }
     }else if(next.kind==='faq'&&x.kind==='faq'){
      const i=faqs.findIndex(z=>z.q===x.item.q),j=drafts.findIndex(z=>z.q===x.item.q&&z.status==='approved');
      if(i>=0&&j>=0&&(next.item.q!==x.item.q||next.item.a!==x.item.a)&&!faqs.some((z,k)=>k!==i&&z.q===next.item.q)&&!drafts.some((z,k)=>k!==j&&z.q===next.item.q)){
       const f={...faqs[i],q:next.item.q,a:next.item.a,lang:localeFor(next),source_verification:'not_independently_checked' as const};
       audit.before={faq:faqs[i],draft:drafts[j]};faqs[i]=f;drafts[j]=next.item;audit.after={faq:f,draft:next.item};
       audit.key='faq:'+f.q;audit.digest=digestOf({...entry,candidate:next});audit.status='repaired';
      }
     }
    }
   }
   audits.push(audit);outcomeRows.push({record:audit,locale:localeFor(x),verdict:p?.verdict??null});
  }
 }
 const rendered=await visibility;
 for(const a of audits){const i=selected.findIndex(x=>x.key===a.key||(a.before&&x.candidate.kind==='faq'&&(a.before as {faq?:{q?:string}}).faq?.q===x.candidate.item.q));if(i>=0)a.visibility_before=rendered[i];}
 out.visible=rendered.filter(v=>v==='found').length;
 out.notFound=rendered.filter(v=>v==='not_found').length;
 out.visibilityUnavailable=rendered.filter(v=>v==='unavailable').length;
 const nextState:PostAuditState={tick,records:[...records,...audits]};
 // JSONB does not preserve object key order. Compare normalized JSON rather
 // than insertion order, while retaining array order and null/absence semantics.
 const canonical=(value:unknown)=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const same=(a:unknown,b:unknown)=>canonical(a)===canonical(b);
 // Only replace the specific repaired records when their original versions
 // are unchanged. Unrelated GEO ingestion, admin edits and publication
 // commits must not cause an audit to overwrite newer inventory.
 const buildPatch=(latest:PostAuditContent)=>{
  if(!same(latest.geoPostPublicationAudit,prior))return null;
  const nextFaqs=[...latest.faqs],nextDrafts=[...latest.drafts],nextEditorial=[...latest.editorialItems];
  for(const entry of selected){
   if(entry.candidate.kind==='editorial'){
    const id=entry.candidate.item.id;
    const index=nextEditorial.findIndex(i=>i.id===id),original=c.editorialItems.find(i=>i.id===id),replacement=editorialItems.find(i=>i.id===id);
    if(index<0||!original||!replacement||!same(nextEditorial[index],original))return null;
    nextEditorial[index]=replacement;
    const latestVariants=latest.editorialItems.filter(i=>routeImprovementTarget(i,latest.editorialItems)?.id===id);
    if(!same(latestVariants,improvements.get(entry.key)||[]))return null;
   }else{
    const q=entry.candidate.item.q;
    const i=nextFaqs.findIndex(f=>f.q===q),j=nextDrafts.findIndex(d=>d.q===q&&d.status==='approved');
    const oi=c.faqs.findIndex(f=>f.q===q),oj=c.drafts.findIndex(d=>d.q===q&&d.status==='approved');
    if(i<0||j<0||oi<0||oj<0||!same(nextFaqs[i],c.faqs[oi])||!same(nextDrafts[j],c.drafts[oj]))return null;
    const f=faqs[oi],d=drafts[oj];
    if(!f||!d||nextFaqs.some((z,k)=>k!==i&&z.q===f.q)||nextDrafts.some((z,k)=>k!==j&&z.q===d.q))return null;
    nextFaqs[i]=f;nextDrafts[j]=d;
   }
  }
  return {faqs:nextFaqs,drafts:nextDrafts,editorialItems:nextEditorial,geoPostPublicationAudit:nextState};
 };
 const confirmed=(latest:PostAuditContent)=>{
  if(!same(latest.geoPostPublicationAudit,nextState))return false;
  return audits.filter(a=>a.status==='repaired').every(a=>{
   if(a.key.startsWith('editorial:'))return latest.editorialItems.some(i=>i.id===a.key.slice(10)&&same(i,a.after));
   const after=a.after as {faq?:unknown;draft?:unknown}|undefined;
   return !!after&&latest.faqs.some(i=>same(i,after.faq))&&latest.drafts.some(i=>same(i,after.draft));
  });
 };
 try{
  let latest=await getContent() as PostAuditContent;
  if(latest.geoPostPublicationAudit?.tick===tick)return {...out,status:'already_checked'};
  let patch=buildPatch(latest);
  if(!patch)return {...out,status:'save_conflict_or_unavailable'};
  try{await setContent(patch,{replaceArrays:true,expectedUpdatedAt:latest.updatedAt});}
  catch{
   // Read back before retrying an ambiguous response. One safe rebase only.
   latest=await getContent() as PostAuditContent;
   if(!confirmed(latest)){
    if(latest.geoPostPublicationAudit?.tick===tick)return {...out,status:'already_checked'};
    patch=buildPatch(latest);
    if(!patch)return {...out,status:'save_conflict_or_unavailable'};
    await setContent(patch,{replaceArrays:true,expectedUpdatedAt:latest.updatedAt});
   }
  }
  const readback=await getContent() as PostAuditContent;
  if(!confirmed(readback))return {...out,status:'save_unconfirmed'};
 }catch{return {...out,status:'save_conflict_or_unavailable'};}
 out.repaired=audits.filter(a=>a.status==='repaired').length;
 out.uncertain=audits.filter(a=>a.status==='uncertain'||a.status==='source_unavailable').length;
 out.readyRemaining=Math.max(0,queue.ready-selected.length);
 out.cooldownRemaining=queue.cooling+out.uncertain;
 out.remaining=out.readyRemaining+out.cooldownRemaining;
 const audit_quality=require('./geo-audit-outcomes.cjs').summarizeAudit({records:outcomeRows.map(x=>({status:x.record.status,verdict:x.verdict,locale:x.locale})),selected:out.selected,reviewed:out.reviewed,requests:out.requests,searchRequests:out.searchRequests,confirmed:true});
 return {...out,audit_quality,status:out.reviewed===0?'saved_partial_audit':out.uncertain?'saved_partial_audit':'saved_skill_audit'};
}

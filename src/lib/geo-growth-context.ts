import {getContent} from './content-store';
import {knowledgeMetrics} from './llm-knowledge-metrics';
import {getSupabaseCredentials} from './storage-mode';
import {getGeoFeedbackIndex,excludesOpportunity,containsRejectedKeyword,isExcluded,excludesEditorial,excludesFaq,inferFeedbackLanguage} from './geo-agent-feedback';
import type {FeedbackIndex} from './geo-agent-feedback';
import {prioritizeGoals} from './market/scoring';
import type {AgentGoal,Opportunity} from './market/types';
import {summarizePageImpact} from './content-impact-metrics';
import type {GscPageRecord} from './content-impact-metrics';
import {summarizeGscPerformance} from './gsc-measured-performance';
import {canonicalImpactOrigin,summarizeConfirmedLeads} from './impact-attribution';
import type {ConfirmedLeadEvent} from './impact-attribution';
import {compareRevisionImpact,rankObservedRevisions} from './geo-impact-experiments';
import type {PublicationRevision} from './geo-impact-experiments';
import {approvedEditorial} from './editorial-workflow';
import {editorialPath} from './content-impact';
import {createHash} from 'node:crypto';
import {logAudit} from './geo-store';

export type GrowthEvidence={id:string;type:string;source:string;name:string;language:'ar'|'en'|'zh'|'multi';snippet:string;observed_at?:string};
export type GrowthContext={status:'available'|'partial';items:GrowthEvidence[];sources:Record<string,string>;backlog_pending?:number;backlog_pressure?:{version:number;slot:string;active:boolean;basis?:'complete_window'|'confirmed_inventory';translation_change:number|null;audit_change:number|null;translation_remaining:number;audit_remaining:number;divergent_remaining?:number}|null};
type QueryRow=GscPageRecord;
type DayOutcome={metric_date:string;status:string};
type AIObservation={provider:string;page_path:string;result:string;verification_status:string;observed_at:string};
type PortfolioSummary={reviewed:number;measurable:number;actionable:number;awaiting_publication:number;legacy_linked:number;duplicate_candidates:number;needs_scope:number;metric_candidates:number;excluded:number;existing_route_review:number;shared_route_review:number};
type PortfolioPlan={totals:PortfolioSummary;rows:Array<{id:string;state:string;target?:string;canonical_id?:string;linked_pending?:number;linked_published?:number;lane?:string;scope_proposal?:{version:number;state:string;metric:string;criterion:string;target:string|null;requires_human:boolean;can_close:boolean}}>;upgrades:Array<{id:string;target:string}>;lanes:Record<string,number>;reviewQueue:unknown[];preparedScopes:unknown[];workPackageSummary:{packages:number;mapped_goals:number;selected_packages:number}|null;scopeReceiptStatus:string;routeReviewGroups:Array<{target:string;canonical_id:string;goal_ids:string[]}>};
const {focusMeasuredGoals,learningSnapshot,reviewGoalPortfolio,legacyLane,processingHistory}=require('./geo-learning-context.cjs') as {processingHistory:(rows:unknown[]|null,nowMs:number)=>{cycles:number;translation:number[]|null;audit:number[]|null;attempts:number[];unknown:number[];zeroOutcome:number[];queue:number[]|null;topRejections:Array<[string,number]>}|null;legacyLane:(g:AgentGoal)=>string;focusMeasuredGoals:(rows:AgentGoal[],pending:EditorialItemLike[],nowMs:number,limit:number,signals:Record<string,{coverageDays:number;observedDays:number;impressions:number;clicks:number}>|null)=>AgentGoal[];reviewGoalPortfolio:(goals:AgentGoal[],progress:Map<string,GoalProgress>,liveRoutes:string[],canonical:(p:unknown)=>string|null,limit?:number,scopeReceipts?:unknown[]|null,nowMs?:number,workPackageReceipts?:unknown[]|null)=>PortfolioPlan;learningSnapshot:(content:unknown,context:{nowMs:number;goals:AgentGoal[];opportunities:Opportunity[];live:number;pending:number;completedPublicationGoals?:number|null})=>Record<string,unknown>};
type EditorialItemLike={evidence_ids?:string[]};
const LANGS=['ar','en','zh'] as const;
const day=86400000;
const date=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();
const short=(v:unknown,n=150)=>typeof v==='string'?v.replace(/[\r\n\t]+/g,' ').slice(0,n):'';
const clean=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&!/[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[\s().-]*){8,}/.test(v);
const hash=(v:string)=>createHash('sha256').update(v).digest('hex').slice(0,20);
const pathLanguage=(p:string):'ar'|'en'|'zh'=>p.startsWith('/en/')||p==='/en'?'en':p.startsWith('/zh/')||p==='/zh'?'zh':'ar';
// A locale summary must count the full observed route inventory, not the
// two selected prompt examples. Page-grain sums are not site-wide totals.
export function summarizeGrowthVisibility(lang:'ar'|'en'|'zh',pages:ReturnType<typeof summarizePageImpact>['pages']|null,coverageDays:number|null,ai:AIObservation[]|null,nowMs:number){
 const rows=pages===null?null:Object.entries(pages).filter(([p])=>canonicalImpactOrigin(p)&&pathLanguage(p)===lang).map(([,v])=>v);
 const samples=ai===null?null:ai.filter(e=>{
  const at=Date.parse(e.observed_at);
  return Number.isFinite(at)&&at<=nowMs&&at>=nowMs-28*day&&canonicalImpactOrigin(e.page_path)&&pathLanguage(e.page_path)===lang&&e.verification_status==='manual_documented'&&['cited','mentioned','not_observed'].includes(e.result);
 });
 return {gsc_days:coverageDays,gsc_paths:rows?.length??null,gsc_page_impressions:rows?.length?rows.reduce((n,v)=>n+v.impressions,0):null,gsc_page_clicks:rows?.length?rows.reduce((n,v)=>n+v.clicks,0):null,ai_manual_samples:samples?.length??null,ai_cited:samples?.length?samples.filter(e=>e.result==='cited').length:null};
}
const safeDate=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))?v:undefined;
const activeGoal=(g:AgentGoal)=>['open','in_progress'].includes(g.status);
const activeOpp=(o:Opportunity)=>['new','triaged','planned'].includes(o.status);
const goalEvidenceId=(id:string)=>'goal_'+id;
const validGoalId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
export const publicationMetric='publish_linked_content';
type GoalEvent=PublicationRevision&{rolled_back_at?:string|null;after_item?:{id:string;lang:string;status:string;evidence_ids?:string[]}};
type GoalProgress={linked_pending:number;linked_published:number;publication_events:number;paths:string[];measurable:boolean;completion_event:GoalEvent|null};
const {linkedMilestones}=require('./geo-goal-progress.cjs') as {linkedMilestones:(goal:AgentGoal,items:unknown[],events:readonly GoalEvent[])=>GoalProgress};
function eligibleGoalItems(content:Awaited<ReturnType<typeof getContent>>,memory?:FeedbackIndex){
 const live=LANGS.flatMap(l=>approvedEditorial(content.editorialItems,l));
 return [...live,...content.editorialItems.filter(e=>e.status==='pending')].filter(e=>!memory||!excludesEditorial(memory,e,editorialPath(e)||undefined)).map(e=>({...e,path:editorialPath(e)})).filter(e=>e.path);
}
async function readGoalEvents(){
 return readRows<GoalEvent>('geo_publication_events',{select:'id,item_id,target_path,language,status,published_at,rolled_back_at,after_item',status:'eq.published',rolled_back_at:'is.null',order:'published_at.desc'});
}
export async function loadGoalProgress(goals:AgentGoal[]){
 const [content,events,memory]=await Promise.all([getContent(),readGoalEvents(),getGeoFeedbackIndex()]);
 const items=eligibleGoalItems(content,memory);
 return Object.fromEntries(goals.map(g=>{const {completion_event,...progress}=linkedMilestones(g,items,events);return [g.id,progress]}));
}

/** Only existing stored aggregates/operational records. No contact details,
 * raw private event IDs, customer messages, or external calls to models. */
async function readRows<T>(table:string,query:Record<string,string>,limit=1000):Promise<T[]>{
 const cfg=getSupabaseCredentials();if(!cfg)throw Error('storage_unavailable');
 const params=new URLSearchParams({...query,limit:String(limit)});
 const r=await fetch(cfg.url+'/rest/v1/'+table+'?'+params,{
  headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key},cache:'no-store',signal:AbortSignal.timeout(8000)
 });
 if(!r.ok)throw Error('read_unavailable');
 const rows:unknown=await r.json();
 if(!Array.isArray(rows)||rows.length>=limit)throw Error('truncated_or_invalid_rows');
 return rows as T[];
}
export async function loadGrowthContext(keywords:readonly {term?:string;keyword?:string;language?:string}[],now=new Date()):Promise<GrowthContext>{
 const end=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())-3*day;
 const start=date(end-55*day),until=date(end);
 const property=process.env.GSC_PROPERTY_URL||'https://free-llm-api-1-didl.onrender.com/';
 const sources:Record<string,string>={},items:GrowthEvidence[]=[];
 const read=async<T>(name:string,fn:()=>Promise<T>):Promise<T|null>=>{
  try{const v=await fn();sources[name]='available';return v}catch{sources[name]='unavailable';return null}
 };
 const [goals,opps,gsc,coverage,leads,revisions,ai,content,memory,completed,workerHistory]=await Promise.all([
  read('goals',()=>readRows<AgentGoal>('agent_goals',{select:'id,title,description,priority,status,confidence,success_metrics,related_opportunity_id,created_at,updated_at',status:'in.(open,in_progress)',order:'created_at.asc'})),
  read('opportunities',()=>readRows<Opportunity>('opportunities',{select:'id,title,type,priority,score,status,languages,confidence,related_keywords',status:'in.(new,triaged,planned)',order:'score.desc'})),
  read('gsc',()=>readRows<QueryRow>('gsc_daily_metrics',{select:'property,metric_date,dimension,dimension_value,clicks,impressions,position,captured_at',property:'eq.'+property,dimension:'in.(page,query)',and:'(metric_date.gte.'+start+',metric_date.lte.'+until+')',order:'metric_date.desc'})),
  read('gsc_coverage',()=>readRows<DayOutcome>('gsc_sync_day_outcomes',{select:'metric_date,status',property:'eq.'+property,and:'(metric_date.gte.'+start+',metric_date.lte.'+until+')'})),
  read('leads',()=>readRows<ConfirmedLeadEvent>('impact_lead_events',{select:'source_path,attribution,occurred_at,locale',occurred_at:'gte.'+new Date(now.getTime()-28*day).toISOString()})),
  read('revisions',()=>readRows<PublicationRevision>('geo_publication_events',{select:'id,item_id,target_path,language,status,published_at',published_at:'gte.'+start+'T00:00:00Z',order:'published_at.desc'})),
  read('ai',()=>readRows<AIObservation>('impact_ai_observations',{select:'provider,page_path,result,verification_status,observed_at',observed_at:'gte.'+new Date(now.getTime()-28*day).toISOString()})),
  read('content',()=>getContent()),
  read('feedback',()=>getGeoFeedbackIndex()),
  read('completed_goals',()=>readRows<AgentGoal>('agent_goals',{select:'id,title,success_metrics,status,completed_at',status:'eq.done',completed_at:'gte.'+new Date(now.getTime()-28*day).toISOString()})),
  read('worker_history',()=>readRows<{created_at:string;entity_id:string;metadata:unknown}>('audit_logs',{select:'created_at,entity_id,metadata',action:'eq.geo_external_worker_summary',created_at:'gte.'+new Date(now.getTime()-day).toISOString(),order:'created_at.asc'},32))
 ]);
 // If reviewer memory is unavailable, no potentially rejected text is sent.
 if(!memory)return {status:'partial',items:[],sources};
 const push=(e:GrowthEvidence)=>{if(clean(e.name))items.push(e)};
 const eligibleOpps=(opps||[]).filter(o=>activeOpp(o)&&clean(o.title)&&!excludesOpportunity(memory,o));
 const oppById=new Map(eligibleOpps.map(o=>[o.id,o]));
 const allowedGoals=prioritizeGoals((goals||[]).filter(g=>activeGoal(g)&&validGoalId(g.id)&&clean(g.title)&&!isExcluded(memory,'opportunity',g.title,inferFeedbackLanguage(g.title))&&!containsRejectedKeyword(memory,[g.title,g.description||''])&&(!g.related_opportunity_id||oppById.has(g.related_opportunity_id))));
 const published=(['ar','en','zh'] as const).flatMap(l=>approvedEditorial(content?.editorialItems,l)).filter(e=>!excludesEditorial(memory,e,editorialPath(e)||undefined));
 const pending=(content?.editorialItems||[]).filter(e=>e.status==='pending'&&!excludesEditorial(memory,e,editorialPath(e)||undefined));
 const gscRows=gsc||[];
 const currentFrom=date(end-27*day);
 const recent=gscRows.filter(r=>r.metric_date>=currentFrom&&r.metric_date<=until);
 const currentCoverage=new Set((coverage||[]).filter(r=>r.metric_date>=currentFrom&&r.metric_date<=until&&['success_with_data','success_no_data'].includes(r.status)).map(r=>r.metric_date)).size;
 const pageSummary=summarizePageImpact(recent,28,property);
 const previous=summarizePageImpact(gscRows.filter(r=>r.metric_date<currentFrom),28,property);
 const oldCoverage=new Set((coverage||[]).filter(r=>r.metric_date>=start&&r.metric_date<currentFrom&&['success_with_data','success_no_data'].includes(r.status)).map(r=>r.metric_date)).size;
 let leadTotals:ReturnType<typeof summarizeConfirmedLeads>|null=null;
 if(leads)try{leadTotals=summarizeConfirmedLeads(leads)}catch{sources.leads='invalid'};
 const activeRevisions=(revisions||[]).filter(r=>r.status==='published'&&published.some(e=>e.id===r.item_id&&editorialPath(e)===r.target_path));
 const effects=rankObservedRevisions(activeRevisions.map(r=>compareRevisionImpact(r,gscRows,7,property,now,{dayOutcomes:coverage||undefined,revisions:revisions||undefined})));
 const feedStats=knowledgeMetrics();
 const history=processingHistory(workerHistory,now.getTime());
 const measuredSignals=gsc&&coverage?Object.fromEntries(Object.entries(pageSummary.pages).map(([path,p])=>[path,{coverageDays:currentCoverage,observedDays:p.observedDays,impressions:p.impressions,clicks:p.clicks}])):null;
 const knownKeywords=new Set(keywords.filter(k=>clean(k.term||k.keyword)).map(k=>norm((k.term||k.keyword)!)));
 for(const lang of LANGS){
  const localeGoals=allowedGoals.filter(g=>inferFeedbackLanguage(g.title)===lang);
  const localeOpps=eligibleOpps.filter(o=>o.languages?.includes(lang)||inferFeedbackLanguage(o.title)===lang);
  for(const g of focusMeasuredGoals(localeGoals,pending,now.getTime(),3,measuredSignals)){
   const linked=oppById.get(g.related_opportunity_id||'');
   const criteria=Array.isArray(g.success_metrics)?g.success_metrics.length:0;
   const target=g.success_metrics?.find(m=>m.metric===publicationMetric&&m.target==='1')?.measurement;
   const measuredPath=canonicalImpactOrigin(target);
   const observed=measuredPath?pageSummary.pages[measuredPath]:undefined;
   const targetSignal=measuredPath?'target='+measuredPath+'; '+(observed?'gsc_observed_days='+observed.observedDays+'; impressions='+observed.impressions+'; clicks='+observed.clicks+'; ':'gsc_page_rows=unknown; '):'';
   const linkedItems=pending.filter(e=>e.evidence_ids?.includes(goalEvidenceId(g.id))).length;
   const linkedPublished=published.filter(e=>e.evidence_ids?.includes(goalEvidenceId(g.id))).length;
   push({id:goalEvidenceId(g.id),type:'goal',source:'agent_goals',language:lang,name:short(g.title,145),snippet:short('goal_state='+(measuredPath?'actionable':'legacy_needs_scope')+'; '+(!measuredPath?'review_lane='+legacyLane(g)+'; ':'')+targetSignal+'status='+g.status+'; priority='+g.priority+'; measurable_criteria='+criteria+'; linked_pending='+linkedItems+'; linked_published='+linkedPublished+'; '+(linked?'opportunity='+short(linked.title,80)+'; ':'')+(clean(g.description)?short(g.description,100):''),280),observed_at:safeDate(g.updated_at)});
  }
  for(const o of localeOpps.slice(0,2))
   push({id:'opp_'+o.id,type:'opportunity',source:'opportunities',language:lang,name:short(o.title,145),snippet:'priority='+o.priority+'; heuristic_score='+o.score+'; confidence='+o.confidence+'; status='+o.status});
  const pages=Object.entries(pageSummary.pages).filter(([p])=>canonicalImpactOrigin(p)&&pathLanguage(p)===lang)
   .sort((a,b)=>b[1].impressions-a[1].impressions).slice(0,2);
  for(const [p,m] of pages){
   const old=previous.pages[p];
   const full=currentCoverage===28&&oldCoverage===28&&m.observedDays===28&&old?.observedDays===28;
   push({id:'gsc_'+hash(p),type:'gsc',source:'gsc_daily_metrics',language:lang,name:p,snippet:short(JSON.stringify({from:currentFrom,to:until,observed_days:m.observedDays,coverage_days:currentCoverage,impressions:m.impressions,clicks:m.clicks,ctr:m.ctr,position:m.position,delta_clicks:full?m.clicks-old.clicks:null,delta_impressions:full?m.impressions-old.impressions:null}),285),observed_at:safeDate(m.capturedAt)});
  }
  // Search queries must exactly match a stored, non-excluded keyword; no raw
  // unrecognized search terms or potential personal information leave storage.
  const queryGroups=new Map<string,QueryRow[]>();
  for(const q of recent.filter(r=>r.dimension==='query'&&clean(r.dimension_value)&&knownKeywords.has(norm(r.dimension_value))&&inferFeedbackLanguage(r.dimension_value)===lang&&!isExcluded(memory,'keyword',r.dimension_value,lang))){
   const list=queryGroups.get(q.dimension_value)||[];list.push(q);queryGroups.set(q.dimension_value,list);
  }
  const queryMetrics=Array.from(queryGroups.entries()).flatMap(([term,rows])=>{
   try{return [{term,stats:summarizeGscPerformance(rows.map(r=>({keys:[term],clicks:r.clicks,impressions:r.impressions,position:r.position})),['query']),days:new Set(rows.map(r=>r.metric_date)).size}]}catch{return []}
  }).sort((a,b)=>b.stats.impressions-a.stats.impressions).slice(0,1);
  for(const q of queryMetrics)push({id:'gscq_'+hash(q.term),type:'gsc',source:'gsc_daily_metrics',language:lang,name:short(q.term),snippet:short(JSON.stringify({grain:'query',from:currentFrom,to:until,observed_days:q.days,coverage_days:currentCoverage,impressions:q.stats.impressions,clicks:q.stats.clicks,ctr:q.stats.ctr,position:q.stats.average_position}),280)});
  if(content&&goals&&opps){
   const learning=learningSnapshot(content,{nowMs:now.getTime(),goals:localeGoals,opportunities:localeOpps,live:published.filter(e=>e.lang===lang).length,pending:pending.filter(e=>e.lang===lang).length,completedPublicationGoals:completed?completed.filter(g=>inferFeedbackLanguage(g.title)===lang&&g.success_metrics?.length===1&&g.success_metrics[0].metric===publicationMetric&&g.success_metrics[0].target==='1'&&canonicalImpactOrigin(g.success_metrics[0].measurement)).length:null});
   // A last-tick snapshot is NOT a 24-hour translation total. Prefer the
   // saved worker receipts; preserve unknown when coverage is unavailable.
   delete learning.site_translation_24h;
   delete learning.site_audit_24h;
   const snippet=JSON.stringify({...learning,site_worker_history_24h:history?.cycles??null});
   if(snippet.length<=290)push({id:'learning_'+lang,type:'learning',source:'stored_processing_outcomes',language:lang,name:'Historical processing outcomes; not factual verification or traffic',snippet,observed_at:now.toISOString()});
  }
  // The model sees bounded numeric process outcomes, never reviewer text,
  // customer data, provider prompts or invented causal conclusions.
  if(history){
   push({id:'processing_'+lang,type:'learning',source:'geo_external_worker_summary',language:lang,name:'Sitewide 24h: saved outcomes; all reported attempts',snippet:JSON.stringify({cycles:history.cycles,t:history.translation,a:history.audit,calls:history.attempts,unknown:history.unknown,zero:history.zeroOutcome,queue:history.queue}),observed_at:now.toISOString()});
   if(history.topRejections.length)push({id:'processing_rejections_'+lang,type:'learning',source:'worker_rejection_counts',language:lang,name:'Translation validation rejection events (not unique items)',snippet:JSON.stringify(history.topRejections),observed_at:now.toISOString()});
  }
  const liveTitles=published.filter(e=>e.lang===lang&&clean(e.title)).slice(-2).map(e=>short(e.title,70));
  const pendingTitles=pending.filter(e=>e.lang===lang&&clean(e.title)).slice(-2).map(e=>short(e.title,70));
  const liveFaq=(content?.faqs||[]).filter(f=>inferFeedbackLanguage(f.q)===lang&&!excludesFaq(memory,f.q)&&clean(f.q)).slice(-1).map(f=>short(f.q,65));
  const impact=effects.find(e=>pathLanguage(e.targetPath)===lang&&e.score!==null)||effects.find(e=>pathLanguage(e.targetPath)===lang);
  const visibility=summarizeGrowthVisibility(lang,gsc?pageSummary.pages:null,coverage?currentCoverage:null,ai,now.getTime());
  const leadsForLang=leadTotals?Object.entries(leadTotals.byPage).filter(([p])=>pathLanguage(p)===lang).reduce((n,[,m])=>n+m.total,0):null;
  const countFeedback=Array.from(memory.values()).filter(f=>f.decision!=='valid'&&(f.language===lang||f.language===null)).length;
  const performance={...visibility,requests_28d:leadsForLang};
  const revision=impact?{path:impact.targetPath,status:impact.status,click_delta:impact.score!==null?impact.change?.clicks??null:null}:null;
  const extended=JSON.stringify({...performance,revision});
  // Never truncate serialized JSON. Keep complete primary metrics if an
  // unusually long revision path would exceed the existing prompt allowance.
  push({id:'performance_'+lang,type:'performance',source:'stored_impact_summary',language:lang,name:'28d observed page metrics and manual AI samples (not causal proof)',snippet:extended.length<=285?extended:JSON.stringify(performance)});
  push({id:'inventory_'+lang,type:'inventory',source:'content_store',language:lang,name:'Existing content / reviewer learning',snippet:short(JSON.stringify({feed_scope:'sitewide_process_24h',feed_bot_requests:feedStats.botRequests,feed_bot_body_responses:feedStats.botBodyResponses,feed_is_citation_proof:false,top_feed:feedStats.byFeed[0]?.path||null,ai_referral_views:feedStats.aiReferrals,available:!!content,excluded:countFeedback,live:liveTitles,pending:pendingTitles,faq:liveFaq}),285)});
 }
 const backlog_pending=content?content.drafts.filter(d=>d.status==='pending'&&!d.review_preflight?.archived&&!excludesFaq(memory,d.q)).length+pending.filter(e=>!e.review_preflight?.archived&&!['technical_seo','internal_link'].includes(e.kind)).length:undefined;
 const backlog_pressure=require('./geo-backlog-admission.cjs').pressure(workerHistory,now.getTime());
 return {status:Object.values(sources).every(s=>s==='available')?'available':'partial',items,sources,backlog_pending,backlog_pressure};
}

/** A goal can be closed only with an explicit machine-verifiable metric, an
 * exact stored goal reference on current visitor copy, and a post-goal
 * publication event. Legacy/free-text goals are never closed by a model. */
export function verifiedGoalPublication(goal:AgentGoal,content:Awaited<ReturnType<typeof getContent>>,events:readonly GoalEvent[]):GoalEvent|null{
 if(!activeGoal(goal)||!validGoalId(goal.id))return null;
 return linkedMilestones(goal,eligibleGoalItems(content),events).completion_event;
}
export async function reconcileGrowthGoals(memory:FeedbackIndex):Promise<{closed:number;status:string;active?:number;measurable?:number;linked?:number;legacyLinked?:number;pendingLinked?:number;portfolio?:PortfolioSummary;upgraded?:number;portfolio_saved?:boolean;portfolio_lanes?:Record<string,number>;scope_proposals?:number;scope_review_queue?:number;scope_prepared?:number;scope_receipt_status?:string;work_packages?:{packages:number;mapped_goals:number;selected_packages:number}|null}>{
 const cfg=getSupabaseCredentials();if(!cfg)return {closed:0,status:'unavailable'};
 let closed=0;
 try{
  const goals=await readRows<AgentGoal>('agent_goals',{select:'*',status:'in.(open,in_progress)',order:'created_at.asc'});
  const [content,events]=await Promise.all([getContent(),readGoalEvents()]);
  const items=eligibleGoalItems(content,memory);
  const eligible=goals.filter(g=>!isExcluded(memory,'opportunity',g.title,inferFeedbackLanguage(g.title))&&!containsRejectedKeyword(memory,[g.title,g.description||'']));
  const progress=eligible.map(goal=>({goal,milestone:linkedMilestones(goal,items,events)}));
  const scopeReceipts=await readRows<unknown>('audit_logs',{select:'entity_id,actor,created_at,metadata',action:'eq.geo_goal_scope_execution',entity_type:'eq.strategic_goal',actor:'eq.owner_directed_review',order:'created_at.desc'}).catch(()=>null);
  const workPackageReceipts=await readRows<unknown>('audit_logs',{select:'entity_id,actor,created_at,metadata',action:'eq.geo_goal_work_package',entity_type:'eq.strategic_memory',actor:'eq.owner_directed_planning',order:'created_at.desc'},100).catch(()=>null);
  const portfolio=reviewGoalPortfolio(goals,new Map(progress.map(p=>[p.goal.id,p.milestone])),items.filter(i=>i.status==='approved').map(i=>i.path!).filter(Boolean),canonicalImpactOrigin,3,scopeReceipts,Date.now(),workPackageReceipts);
  let upgraded=0;
  // Only exact scoped existing page goals may receive a future publication
  // milestone. Keep their titles, descriptions, evidence and open status.
  for(const plan of portfolio.upgrades){
   const goal=eligible.find(g=>g.id===plan.id);
   if(!goal||!validGoalId(goal.id)||!Array.isArray(goal.success_metrics)||goal.success_metrics.length)continue;
   const activated=new Date().toISOString();
   const params=new URLSearchParams({id:'eq.'+goal.id,updated_at:'eq.'+goal.updated_at,status:'in.(open,in_progress)',select:'id,success_metrics'});
   const metric={metric:publicationMetric,target:'1',measurement:plan.target,activated_at:activated};
   const saved=await fetch(cfg.url+'/rest/v1/agent_goals?'+params,{method:'PATCH',headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key,'Content-Type':'application/json',Prefer:'return=representation'},cache:'no-store',signal:AbortSignal.timeout(8000),body:JSON.stringify({success_metrics:[metric],updated_at:activated})});
   if(!saved.ok)continue;
   const rows=await saved.json();
   if(Array.isArray(rows)&&rows.length===1&&rows[0].id===goal.id&&rows[0].success_metrics?.[0]?.activated_at===activated){
    upgraded++;
    const record=portfolio.rows.find(p=>p.id===goal.id);if(record)record.state='metric_activated';
   }
  }
  // A compact per-slot portfolio audit retains all goal IDs and decisions,
  // including duplicates and unresolved goals. Never delete or merge evidence.
  const tick=String(Math.floor(Date.now()/10800000));
  const previous=await readRows<{id:string;metadata?:{scope_proposals?:number;scope_review_queue?:number;scope_prepared?:number;scope_receipt_status?:string;work_packages?:{packages:number;mapped_goals:number;selected_packages:number}|null}}>('audit_logs',{select:'id,metadata',action:'eq.geo_goal_portfolio_review',entity_type:'eq.strategic_memory',entity_id:'eq.'+tick},10);
  const portfolioSaved=previous.length>0||await logAudit('geo_goal_portfolio_review','strategic_memory',tick,'growth_learning',{version:6,reviewed_at:new Date().toISOString(),totals:portfolio.totals,lanes:portfolio.lanes,scope_proposals:portfolio.rows.filter(p=>p.scope_proposal).length,scope_review_queue:portfolio.reviewQueue.length,review_queue:portfolio.reviewQueue,scope_prepared:portfolio.scopeReceiptStatus==='available'?portfolio.preparedScopes.length:null,scope_receipt_status:portfolio.scopeReceiptStatus,prepared_scopes:portfolio.preparedScopes,work_packages:portfolio.workPackageSummary,upgraded,rows:portfolio.rows,route_review_groups:portfolio.routeReviewGroups});
  const summary={portfolio:portfolio.totals,portfolio_lanes:portfolio.lanes,scope_proposals:previous.length?previous[0].metadata?.scope_proposals:portfolioSaved?portfolio.rows.filter(p=>p.scope_proposal).length:undefined,scope_review_queue:previous.length?previous[0].metadata?.scope_review_queue:portfolioSaved?portfolio.reviewQueue.length:undefined,scope_prepared:previous.length?previous[0].metadata?.scope_prepared:portfolioSaved&&portfolio.scopeReceiptStatus==='available'?portfolio.preparedScopes.length:undefined,scope_receipt_status:previous.length?previous[0].metadata?.scope_receipt_status:portfolioSaved?portfolio.scopeReceiptStatus:undefined,work_packages:previous.length?previous[0].metadata?.work_packages:portfolioSaved?portfolio.workPackageSummary:undefined,upgraded,portfolio_saved:portfolioSaved,active:goals.length,measurable:progress.filter(p=>p.milestone.measurable).length+upgraded,linked:progress.filter(p=>p.milestone.linked_published>0).length,legacyLinked:progress.filter(p=>!p.milestone.measurable&&p.milestone.linked_published>0).length,pendingLinked:progress.filter(p=>p.milestone.linked_pending>0).length};
  // Scan all eligible goals first, then bound actual writes. No first-ten
  // starvation; never change an old research goal's meaning.
  for(const {goal,milestone} of progress.filter(p=>p.milestone.completion_event).slice(0,10)){
   const event=milestone.completion_event!;
   if(!validGoalId(goal.id))continue;
   const item=content.editorialItems.find(e=>e.id===event.item_id);
   if(!item||excludesEditorial(memory,item,event.target_path))continue;
   const params=new URLSearchParams({id:'eq.'+goal.id,updated_at:'eq.'+goal.updated_at,status:'in.(open,in_progress)',select:'id,status,completed_at'});
   const r=await fetch(cfg.url+'/rest/v1/agent_goals?'+params,{method:'PATCH',headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key,'Content-Type':'application/json',Prefer:'return=representation'},cache:'no-store',signal:AbortSignal.timeout(8000),body:JSON.stringify({status:'done',completed_at:new Date().toISOString(),updated_at:new Date().toISOString()})});
   if(!r.ok)return {closed,status:'partial',...summary};
   const rows=await r.json();if(Array.isArray(rows)&&rows.length===1&&rows[0].id===goal.id&&rows[0].status==='done')closed++;
  }
  return {closed,status:'checked',...summary};
 }catch{return {closed,status:'unavailable'}}
}

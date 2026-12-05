import {RADAR_QUERIES} from '../radar-query-plan';
import type {AgentGoal,CreateGoalInput,CreateOpportunityInput,Competitor,CompetitorObservation,Keyword,Language,Opportunity} from './types';

const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const queryKey=(k:Pick<Keyword,'language'|'term'>)=>k.language+'|'+norm(k.term);
const routeKey=(path:string)=>path.replace(/\/$/,'')||'/';
const mapping=new Map<string,string>();
for(const lang of ['ar','en','zh'] as const){
 for(const entry of RADAR_QUERIES[lang]){
  const slug=['requirements','renewal','problems'].includes(entry.angle)?'misa-license':'company-formation';
  mapping.set(lang+'|'+norm(entry.query),'/services/'+slug);
 }
}
// Explicitly mapped queries only; no fuzzy equivalence or invented keywords.
// These are planning destinations, not assertions of a content gap.
for(const term of ['how to register a foreign company in saudi arabia','how to register a business in saudi arabia','saudi company formation cost'])mapping.set('en|'+norm(term),'/services/company-formation');
const label:Record<Language,string>={ar:'تحسين المحتوى المرتبط بالبحث: ',en:'Improve content for observed query: ',zh:'改进与搜索词相关的内容：'};
const descriptions:Record<Language,string>={ar:'إعداد تحسين أصلي مرتبط باستعلام محفوظ، بعد فحص المحتوى الحالي والمصادر الرسمية. الإنجاز هنا نشر تحسين مرتبط، وليس إثبات ترتيب البحث أو ضعف المنافس.',en:'Review current content and official sources, then publish an original improvement linked to this observed query. Publication is the milestone, not proof of search ranking or competitor weakness.',zh:'检查现有内容及官方资料，针对已记录的查询发布原创改进。发布是里程碑，不证明搜索排名或竞争对手的不足。'};
export function planOpportunityGoals(opportunities:readonly Opportunity[],keywords:readonly Keyword[],goals:readonly AgentGoal[],limit=3){
 const byId=new Map(keywords.map(k=>[k.id,k]));
 const linked=new Set(goals.map(g=>g.related_opportunity_id).filter(Boolean));
 const plans:Array<{opportunity_id:string;goal:CreateGoalInput;language:Language}>=[];let eligible=0,activeDestination=0,capacityDeferred=0;
 const activeTargets=new Set(goals.filter(g=>['open','in_progress'].includes(g.status)).flatMap(g=>(g.success_metrics||[]).filter(m=>m.metric==='publish_linked_content'&&m.target==='1').map(m=>routeKey(m.measurement))));
 const candidates=opportunities.filter(o=>(o.type==='keyword_gap'||(o.type==='content_gap'&&o.evidence?.every(e=>e.source==='competitor_query_repeated'&&e.origin==='competitor')))&&['new','triaged','planned'].includes(o.status)&&!linked.has(o.id)&&o.evidence?.length&&o.related_keywords?.length).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 for(const o of candidates){
  const terms=o.related_keywords.map(id=>byId.get(id));
  // An unavailable or excluded linked term must not be silently ignored.
  if(terms.some(k=>!k))continue;
  const mapped=terms.flatMap(k=>{
   if(!k||!o.languages.includes(k.language))return [];
   const path=mapping.get(k.language+'|'+norm(k.term));
   return path?[{k,path:(k.language==='ar'?'':'/'+k.language)+path}]:[];
  });
  const paths=new Set(mapped.map(m=>m.path));
  if(paths.size!==1||mapped.length!==terms.length)continue;
  const {k,path}=mapped[0];eligible++;
  if(activeTargets.has(routeKey(path))){activeDestination++;continue;}
  if(plans.length>=Math.max(0,Math.min(3,limit))){capacityDeferred++;continue;}
  activeTargets.add(routeKey(path));
  plans.push({opportunity_id:o.id,language:k.language,goal:{title:label[k.language]+k.term,description:descriptions[k.language],priority:o.priority,evidence:o.evidence.slice(0,5),confidence:o.confidence,related_opportunity_id:o.id,success_metrics:[{metric:'publish_linked_content',target:'1',measurement:path}]}});
 }
 return {eligible,plans,activeDestination,capacityDeferred};
}

/** Repeated observed investor queries are research signals, not proof of
 * a competitor weakness, organic rank, traffic, or a gap in our own content.
 * Reuse only already collected observations and exact mapped keywords. */
export function planCompetitorQueryResearch(competitors:readonly Competitor[],observations:readonly CompetitorObservation[],keywords:readonly Keyword[],existing:readonly Opportunity[],now=new Date(),limit=3):CreateOpportunityInput[]{
 const time=now.getTime();if(!Number.isFinite(time))return [];
 const domains=new Map(competitors.filter(c=>c.status==='active').map(c=>[c.id,c.domain.toLowerCase().replace(/^www\./,'')]));
 const byTerm=new Map<string,Keyword>();
 // Exact normalized term + locale only. Never merge distinct search intent.
 // A stable representative is chosen without modifying stored keyword IDs.
 for(const k of [...keywords].sort((a,b)=>a.id.localeCompare(b.id)))if(mapping.has(queryKey(k))&&!byTerm.has(queryKey(k)))byTerm.set(queryKey(k),k);
 const occupied=new Set(existing.flatMap(o=>o.related_keywords||[]));
 const occupiedQueries=new Set(keywords.filter(k=>occupied.has(k.id)).map(queryKey));
 const titles=new Set(existing.map(o=>norm(o.title)));
 const groups=new Map<string,Map<number,CompetitorObservation>>();
 for(const o of observations){
  const key=o.language+'|'+norm(o.query||''),keyword=byTerm.get(key),domain=domains.get(o.competitor_id),at=Date.parse(o.observed_at);
  if(!keyword||occupiedQueries.has(key)||!domain||!Number.isFinite(at)||at>time||time-at>=30*86400000||!o.url)continue;
  if(o.raw?.evidence_status!=='candidate'&&o.raw?.rank_status!=='verified_serp')continue;
  try{const u=new URL(o.url);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.toLowerCase().replace(/^www\./,'')!==domain)continue}catch{continue}
  const slots=groups.get(key)||new Map<number,CompetitorObservation>(),slot=Math.floor(at/10800000);
  const prev=slots.get(slot);if(!prev||Date.parse(prev.observed_at)<at)slots.set(slot,o);
  groups.set(key,slots);
 }
 const results:Array<{n:number;item:CreateOpportunityInput}>=[];
 for(const [key,slots] of Array.from(groups)){
  if(slots.size<2)continue;
  const k=byTerm.get(key)!;
  const title='Review observed competitor query: '+k.term+' ('+k.language+')';
  if(titles.has(norm(title)))continue;
  const recent=Array.from(slots.values()).sort((a,b)=>b.observed_at.localeCompare(a.observed_at)).slice(0,5);
  results.push({n:slots.size,item:{title,type:'content_gap',confidence:'low',languages:[k.language],related_keywords:[k.id],related_competitors:Array.from(new Set(recent.map(o=>o.competitor_id))),evidence:recent.map(o=>({source:'competitor_query_repeated',origin:'competitor',url:o.url,observed_at:o.observed_at})),estimated_impact:'Repeated query appearances warrant reviewing our own content and official evidence; no verified weakness or ranking is inferred.'}});
 }
 return results.sort((a,b)=>b.n-a.n||a.item.title.localeCompare(b.item.title)).slice(0,Math.max(0,Math.min(3,Math.floor(limit)||0))).map(x=>x.item);
}

import {RADAR_QUERIES} from '../radar-query-plan';
import type {AgentGoal,CreateGoalInput,Keyword,Language,Opportunity} from './types';

const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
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
 const plans:Array<{opportunity_id:string;goal:CreateGoalInput;language:Language}>=[];let eligible=0;
 const activeTargets=new Set(goals.filter(g=>['open','in_progress'].includes(g.status)).flatMap(g=>(g.success_metrics||[]).filter(m=>m.metric==='publish_linked_content'&&m.target==='1').map(m=>m.measurement)));
 const candidates=opportunities.filter(o=>o.type==='keyword_gap'&&['new','triaged','planned'].includes(o.status)&&!linked.has(o.id)&&o.evidence?.length&&o.related_keywords?.length).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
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
  if(plans.length>=Math.max(0,Math.min(3,limit))||activeTargets.has(path))continue;
  activeTargets.add(path);
  plans.push({opportunity_id:o.id,language:k.language,goal:{title:label[k.language]+k.term,description:descriptions[k.language],priority:o.priority,evidence:o.evidence.slice(0,5),confidence:o.confidence,related_opportunity_id:o.id,success_metrics:[{metric:'publish_linked_content',target:'1',measurement:path}]}});
 }
 return {eligible,plans};
}

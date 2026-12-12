import { NextRequest, NextResponse } from "next/server";
import { getContent, setContent, type ContentDraft } from "@/lib/content-store";
import { createOpportunity, createGoal, detectLanguage } from "@/lib/market-intelligence";
import { normalizeGeoBatch, persistGeoBatch, type GeoGoal } from "@/lib/geo-ingest";
import { validateGeoDrafts,detectGeoDraftLocale } from "@/lib/geo-draft-quality";
import {validateEditorialItem} from "@/lib/editorial-workflow";
import { getSupabaseCredentials } from "@/lib/storage-mode";
import { getGeoFeedbackIndex,isExcluded,containsRejectedKeyword,excludesOpportunity,excludesEditorial,excludesFaq } from "@/lib/geo-agent-feedback";
import {editorialPath} from '@/lib/content-impact';
import {canonicalImpactOrigin} from '@/lib/impact-attribution';
import {publicationMetric,reconcileGrowthGoals} from '@/lib/geo-growth-context';
import {listOpportunities,listGoals,type AgentGoal} from '@/lib/market-intelligence';
const {sameGoal,planGoalIntake}=require('@/lib/geo-learning-context.cjs') as {sameGoal:(a:{title:string;related_opportunity_id?:string|null},b:{title:string;related_opportunity_id?:string|null})=>boolean;planGoalIntake:(proposals:GeoGoal[],stored:AgentGoal[],canonical:(p:unknown)=>string|null)=>{accepted:GeoGoal[];deferred:{missing_target:number;active_target:number;duplicate_title:number}}};

export const dynamic = "force-dynamic";
// This route is authenticated separately from admin APIs; GEO_API_KEY is never sent to a browser.
function authorized(req:NextRequest):boolean {
 const secret=process.env.GEO_API_KEY||"";
 const supplied=req.headers.get("x-geo-api-key")||"";
 if(!secret||secret.length!==supplied.length)return false;
 let diff=0;for(let i=0;i<secret.length;i++)diff|=secret.charCodeAt(i)^supplied.charCodeAt(i);
 return diff===0;
}
// Read only the committed dashboard fields; no writes or goal reconciliation.
export async function GET(req:NextRequest) {
 const headers={'Cache-Control':'no-store'};
 if(!authorized(req))return NextResponse.json({ok:false,error:'Unauthorized'},{status:401,headers});
 try{
  if(!getSupabaseCredentials())return NextResponse.json({ok:false,error:'Persistent storage unavailable'},{status:503,headers});
  const {agent}=await getContent();
  if(!agent||typeof agent.lastRun!=='string'||!Number.isFinite(Date.parse(agent.lastRun))||
     !['success','error'].includes(agent.status)||typeof agent.lastResult!=='string'||!agent.lastResult.trim())
   return NextResponse.json({ok:false,error:'No confirmed run report'},{status:404,headers});
  return NextResponse.json({ok:true,agent:{lastRun:agent.lastRun,status:agent.status,lastResult:agent.lastResult}},{headers});
 }catch{
  return NextResponse.json({ok:false,error:'Persistent storage unavailable'},{status:503,headers});
 }
}
export async function POST(req:NextRequest) {
 if(!authorized(req))return NextResponse.json({ok:false,error:"Unauthorized"},{status:401});
 if(!getSupabaseCredentials())return NextResponse.json({ok:false,error:"Persistent Supabase storage not configured"},{status:503});
 let batch;
 try{batch=normalizeGeoBatch(await req.json())}
 catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:"Bad JSON"},{status:422})}
 let memory;
 try{memory=await getGeoFeedbackIndex()}catch{
  return NextResponse.json({ok:false,error:"Reviewer feedback unavailable"},{status:503});
 }
 const previous={
  opportunities:batch.opportunities?.length||0,goals:batch.goals?.length||0,
  drafts:batch.drafts?.length||0,editorial_actions:batch.editorial_actions?.length||0
 };
 batch={
  ...batch,
  opportunities:batch.opportunities?.filter(o=>!excludesOpportunity(memory,o)),
  goals:batch.goals?.filter(g=>!isExcluded(memory,'opportunity',g.title)&&
   !containsRejectedKeyword(memory,[g.title,g.description||'',g.related_opportunity||''])),
  drafts:batch.drafts?.filter(d=>!excludesFaq(memory,d.q)),
  editorial_actions:batch.editorial_actions?.filter(e=>!excludesEditorial(memory,e,editorialPath(e)||undefined))
 };
 const excluded={
  opportunities:previous.opportunities-(batch.opportunities?.length||0),
  goals:previous.goals-(batch.goals?.length||0),
  drafts:previous.drafts-(batch.drafts?.length||0),
  editorial_actions:previous.editorial_actions-(batch.editorial_actions?.length||0)
 };
 let storedGoals:AgentGoal[]|null=null,goalsReused=0;
 let goalsDeferred={missing_target:0,active_target:0,duplicate_title:0};
 if(batch.goals?.length){
  try{
   storedGoals=await listGoals();
   const plan=planGoalIntake(batch.goals,storedGoals,canonicalImpactOrigin);
   batch.goals=plan.accepted;goalsDeferred=plan.deferred;
  }catch{return NextResponse.json({ok:false,error:'Goal inventory unavailable'},{status:503})}
 }
 const outcome=await persistGeoBatch(batch,{
  saveOpportunity:async o=>{
   await createOpportunity({
    title:o.title, type:o.type==="keyword"?"keyword_gap":"content_gap",
    score:o.score,confidence:"low",languages:[detectLanguage(o.title)],
    evidence:[],related_keywords:[],related_competitors:[],
    estimated_impact:"Unverified AI suggestion; editorial and source review required"
   });
  },
  saveGoal:async g=>{
   const target=canonicalImpactOrigin(g.publication_target);
   const related=g.related_opportunity? (await listOpportunities()).filter(o=>o.title===g.related_opportunity&&['new','triaged','planned'].includes(o.status)&&!excludesOpportunity(memory,o)):[];
   const relatedId=related.length===1?related[0].id:null;
   // Reuse exact normalized goals, never overwrite their existing metrics.
   if(storedGoals===null)storedGoals=await listGoals();
   if(storedGoals.some(x=>sameGoal(x,{title:g.title,related_opportunity_id:relatedId}))){goalsReused++;return}
   const saved=await createGoal({
    title:g.title,priority:g.priority,description:g.description||"OpenCode candidate; evidence review required",
    evidence:[],success_metrics:target?[{metric:publicationMetric,target:'1',measurement:target}]:[],confidence:"low",
    ...(relatedId?{related_opportunity_id:relatedId}:{})
   });
   if(!saved?.id)throw Error('Goal persistence unconfirmed');
   storedGoals.push(saved);
  },
  saveDrafts:async drafts=>{
   validateGeoDrafts(drafts);
   const before=await getContent();
   const reviewed=new Set(before.drafts.filter(d=>d.status==="approved"||d.status==="rejected").map(d=>d.q));
   const incoming:ContentDraft[]=drafts.filter(d=>!reviewed.has(d.q)).map(d=>({
    q:d.q,a:d.a,lang:d.lang||detectGeoDraftLocale(d.q),createdAt:new Date().toISOString(),status:"pending" as const,risk_level:d.risk_level,evidence_ids:d.evidence_ids||[],evidence_refs:d.evidence_refs||[],...(d.claim_evidence!==undefined?{claim_evidence:d.claim_evidence}:{})
   }));
   const after=incoming.length?await setContent({drafts:incoming}):before;
   // Confirm that each draft is stored, including already-reviewed duplicates.
   const count=drafts.filter(d=>after.drafts.some(s=>s.q===d.q)).length;
   return count;
  },
  saveEditorial:async items=>{
   const now=new Date().toISOString();
   const incoming=items.map(e=>validateEditorialItem({...e,status:'pending',reviewedAt:undefined,verified_sources:undefined,createdAt:now}));
   const after=await setContent({editorialItems:incoming});
   return incoming.filter(e=>after.editorialItems?.some(a=>a.id===e.id)).length;
  },
  saveReport:async report=>{
   const saved=await setContent({agent:{
    lastRun:report.run_at,
    status:report.status==="success"?"success":"error",
    lastResult:report.last_result
   }});
   if(saved.agent.lastRun!==report.run_at||saved.agent.lastResult!==report.last_result||saved.agent.status!==(report.status==='success'?'success':'error'))throw Error('GEO run report readback mismatch');
  }
 });
 if(!outcome.ok)console.error("GEO ingestion was partial",outcome.errors);
 const goal_reconciliation=batch.run_report&&outcome.ok?await reconcileGrowthGoals(memory):null;
 if(goal_reconciliation)console.info('GEO goal reconciliation',JSON.stringify(goal_reconciliation));
 return NextResponse.json({...outcome,goals_reused:goalsReused,goals_deferred:goalsDeferred,reviewer_excluded:excluded,...(goal_reconciliation?{goal_reconciliation}:{})},{status:outcome.ok?200:502});
}

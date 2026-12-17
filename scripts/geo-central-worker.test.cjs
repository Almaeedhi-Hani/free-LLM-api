'use strict';
const assert=require('node:assert/strict');
const {run,preflight,recordResearch}=require('./geo-central-worker.cjs');
const {receiptId}=require('../src/lib/geo-external-worker-contract.cjs');
const {budget,researchCap}=require('../src/lib/geo-central-budget.cjs');
const idle={status:'idle',processed:0,ready:0},allocation={active:true,review_reallocated:3,translation_cap:7,central_cap:11};
const attempt=n=>({inference_requests:n});
const fixture=(tr,au,sem)=>({review:{...idle,translation:{status:'translations_saved',storageConfirmed:true,requests:tr,providerAttempts:[attempt(tr)]},skill_learning:{semantic_trial:sem}},audit:{status:'saved_partial_audit',requests:au,audit_quality:{confirmed:true,requests:au},providerAttempts:[attempt(au)]}});
assert.equal(budget(fixture(7,3),allocation,4,false).research_cap,1);
assert.equal(budget(fixture(7,2,{status:'sampled',requests:1}),allocation,3,true).research_cap,1);
assert.equal(budget(fixture(7,4),allocation,4,false).research_cap,0);
assert.equal(budget(fixture(4,2),allocation,4,false).research_cap,3);
const uncertain=fixture(7,2);uncertain.audit.providerAttempts=[];assert.equal(budget(uncertain,allocation,4,false).research_cap,0);
assert.equal(budget(fixture(7,2),allocation,3,true).known.semantic,null);
assert.equal(budget(fixture(7,2),allocation,3,true).research_cap,1);
assert.equal(researchCap({GEO_CENTRAL_BUDGET_REQUIRED:'true'}),0);
assert.equal(researchCap({GEO_CENTRAL_BUDGET_REQUIRED:'true',GEO_CENTRAL_RESEARCH_CAP:'1'}),1);
assert.equal(researchCap({GEO_CENTRAL_BUDGET_REQUIRED:'true',GEO_CENTRAL_RESEARCH_CAP:'11'}),0);
assert.equal(researchCap({}),null);
const empty=fixture(6,4);
Object.assign(empty.review.translation,{status:'no_usable_proposals',created:0,updated:0,accepted:0,selected:12,remainingMissing:65,providerAttempts:[attempt(1),attempt(0),attempt(1),attempt(1),attempt(1),attempt(1),attempt(1)]});
assert.equal(budget(empty,allocation,4,false).known.translation,6);
assert.equal(budget(empty,allocation,4,false).research_cap,1);
for(const patch of [{storageConfirmed:false},{accepted:1},{requests:5},{status:'save_conflict'},{selected:0},{remainingMissing:null},{providerAttempts:[attempt(5)]},{providerAttempts:[null,attempt(6)]},{providerAttempts:{}}]){
 const bad={...empty,review:{...empty.review,translation:{...empty.review.translation,...patch}}};
 assert.equal(budget(bad,allocation,4,false).known.translation,null);
 assert.equal(budget(bad,allocation,4,false).research_cap,0);
}
console.log('PASS confirmed zero-yield translation usage preserves exact remaining central capacity; ambiguous receipts reserve full quota');
console.log('PASS shared 11-call ceiling, actual metering, conservative unknown stage reserves and missing handoff denial');
const slot=new Date(Math.floor(Date.now()/10800000)*10800000).toISOString().replace('.000Z','Z');
const env={GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:'Almaeedhi-Hani/free-LLM-api',GITHUB_REF:'refs/heads/main',GITHUB_RUN_ATTEMPT:'1',GITHUB_RUN_ID:'123',SUPABASE_URL:'https://nqryjtohneqjehqmddki.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fixture',GEO_API_KEY:'fixture',GEO_API_URL:'https://free-llm-api-1-didl.onrender.com'};
const calls=[],stored=new Map();
let weeklyRow=null;
const workers={
 getContent:async()=>({editorialItems:[],drafts:[]}),getGeoFeedbackIndex:async()=>new Map(),
 runRadar:async()=>{calls.push('radar');return {run_id:'fixture'};},
 runDrainGuideConsolidation:async(s)=>{assert.equal(s,slot);calls.push('consolidation');return {status:'revision_mismatch_or_absent',revised:0,retired:0};},
 runReviewEvidenceBatch:async()=>{calls.push('review');return {status:'saved_verified'};},
 runGeoTranslations:async(s,h,allocation)=>{assert.equal(s,slot);assert.equal(allocation.translation_cap,4);calls.push('translation');return {status:'translations_saved'};},
 runPostPublicationAudit:async(s,h,budget)=>{assert.equal(s,slot);assert.equal(budget,4);calls.push('audit');return {status:'saved_skill_audit'};},
 reconcileGrowthGoals:async()=>{calls.push('learning');return {status:'checked',closed:0};}
};
const response=(value)=>({ok:true,status:200,json:async()=>value});
const orig=global.fetch;
global.fetch=async(url,opts)=>{
 if(url.includes('/weekly_reports?')){
  if(opts.method==='POST'){weeklyRow={...JSON.parse(opts.body),verified_at:null};return response([weeklyRow]);}
  if(opts.method==='PATCH'){weeklyRow={...weeklyRow,...JSON.parse(opts.body)};return response([weeklyRow]);}
  return response(weeklyRow?[weeklyRow]:[]);
 }
 if(url.includes('/opportunities?'))return response([]);
 if(url.includes('provider-usage?'))return response({provider:'groq',blocked:false});
 if(url.includes('/audit_logs?select=id'))return response([{id:'existing'}]);
 if(url.includes('/audit_logs?select=created_at,entity_id,metadata'))return response([]);
 if(url.includes('/audit_logs?select=metadata&id=eq.')){const id=new URL(url).searchParams.get('id').slice(3);const row=stored.get(id);return response(row?[{metadata:row.metadata}]:[]);}
 if(url.includes('/audit_logs?on_conflict=')){
  const row=JSON.parse(opts.body);
  if(stored.has(row.id))return response([]);
  stored.set(row.id,row);calls.push(row.action);
  return response([{id:row.id}]);
 }
 if(url.includes('/impact_measurement_epochs?'))return response([{id:1,lead_tracking_started_at:new Date(Date.parse(slot)-10*86400000).toISOString()}]);
 if(['/gsc_daily_metrics?','/gsc_sync_day_outcomes?','/geo_publication_events?','/impact_lead_events?','/impact_ai_observations?'].some(p=>url.includes(p)))return response([]);
 if(url.includes('analysis_runs?')&&url.includes('started_at'))return response([]);
 if(url.includes('analysis_runs?'))return response([{id:'fixture',status:'success',finished_at:new Date().toISOString()}]);
 if(url.endsWith('/worker-notify')){
  assert(stored.has(receiptId(slot,'summary')));calls.push('notification');return response({status:'checked'});
 }
 assert.fail('unexpected endpoint');
};
(async()=>{
 const missing=await preflight({},workers);assert.equal(missing.status,'not_ready');assert.equal(calls.length,0);
 assert.equal((await preflight(env,workers)).status,'ready');assert.equal(calls.length,0);
 await assert.rejects(()=>run({...env,GITHUB_RUN_ATTEMPT:'2'},workers,slot),/unverified/);assert.equal(calls.length,0);
 await run(env,workers,slot);
 assert.deepEqual(calls,['geo_external_worker_claim','radar','consolidation','review','translation','audit','learning','geo_external_worker_summary','notification']);
 const result=stored.get(receiptId(slot,'summary')).metadata;
 assert.equal(result.run_id,'123');assert.equal(result.review.translation.status,'translations_saved');
 assert.equal(result.review.weekly_report.status,'saved_verified');assert(weeklyRow?.verified_at);assert.equal(result.review.weekly_report.inference_requests,0);
 assert.equal(result.audit.status,'saved_skill_audit');assert.equal(result.audit.request_budget,4);assert.equal(result.review.business_evidence.status,'partial');assert.equal(result.review.business_evidence.recorded_leads_28d,0);assert.equal(result.review.business_evidence.comparable,false);assert.equal(result.review.business_evidence.lead_tracking.status,'partial_window');assert.equal(result.review.business_evidence.lead_tracking.covered_days,10);assert.equal(weeklyRow.report.metrics.leads.tracking.covered_days,10);
 assert.equal(result.review.skill_learning.central_budget.research_cap,0);
 assert.equal(result.review.skill_learning.current.cycles,1);assert.equal(result.review.skill_learning.inference_requests_added,0);
 await assert.rejects(()=>run(env,workers,slot),/already_claimed/);
 assert.equal(calls.length,9);
 const artifact={pipeline_run:new Date().toISOString(),stage_results:{geo_analysis:{research_attempts:[],languages:{}}},stages:{},summary:{}};
 assert.equal((await recordResearch(env,slot,artifact)).status,'saved');
 assert.equal(stored.get(receiptId(slot,'research')).metadata.requests,0);
 await assert.rejects(()=>recordResearch(env,slot,artifact),/conflict/);
 await assert.rejects(()=>recordResearch({...env,GITHUB_RUN_ID:'456'},slot,artifact),/unverified/);
 console.log('PASS external worker preflight, durable claim, exact ordering, single receipt, rerun rejection and lightweight notification');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{global.fetch=orig});

'use strict';
// Run the existing heavy production functions in the same trusted GitHub job
// as GEO, with the same provider budgets and Supabase storage. No second clock.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {validSlot,receiptId,readyCredentials}=require('../src/lib/geo-external-worker-contract.cjs');
const root=path.resolve(__dirname,'..'),src=path.join(root,'src');
const {SKILLS,skillVersion,buildSkillLearning}=require('../src/lib/geo-skill-learning.cjs');
const {summarizeResearch,researchBrief}=require('../src/lib/geo-research-learning.cjs');
function registerServerTypeScript(){
 const ts=require('typescript'),resolve=Module._resolveFilename;
 Module._resolveFilename=function(request,...args){
  if(typeof request==='string'&&request.startsWith('@/'))request=path.join(src,request.slice(2));
  return resolve.call(this,request,...args);
 };
 // Only trusted checked-out source. Preserve real CJS imports and JSON files.
 const compile=(mod,filename)=>{
  if(!filename.startsWith(src+path.sep))throw Error('worker_module_outside_source');
  const out=ts.transpileModule(fs.readFileSync(filename,'utf8'),{fileName:filename,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}});
  mod._compile(out.outputText,filename);
 };
 Module._extensions['.ts']=compile;Module._extensions['.tsx']=compile;
}
function loadWorkers(){
 registerServerTypeScript();
 const {getContent}=require('../src/lib/content-store.ts');
 const {getGeoFeedbackIndex}=require('../src/lib/geo-agent-feedback.ts');
 const {runReviewEvidenceBatch,runPostPublicationAudit,runDrainGuideConsolidation}=require('../src/lib/telegram-ops-advanced-evidence.ts');
 const {runGeoTranslations}=require('../src/lib/geo-content-translations.ts');
 const {reconcileGrowthGoals}=require('../src/lib/geo-growth-context.ts');
 const {runRadar}=require('../src/lib/market/radar.ts');
 return {getContent,getGeoFeedbackIndex,runReviewEvidenceBatch,runPostPublicationAudit,runDrainGuideConsolidation,runGeoTranslations,reconcileGrowthGoals,runRadar};
}
const log=(tag,data)=>process.stdout.write('['+tag+'] '+JSON.stringify(data)+'\n');
const trusted=env=>env.GITHUB_ACTIONS==='true'&&env.GITHUB_REPOSITORY==='Almaeedhi-Hani/free-LLM-api'&&env.GITHUB_REF==='refs/heads/main';
function getOrigins(env){
 const db=new URL(env.SUPABASE_URL),site=new URL(env.GEO_API_URL);
 if(db.protocol!=='https:'||db.hostname!=='nqryjtohneqjehqmddki.supabase.co'||db.username||db.password||site.origin!=='https://free-llm-api-1-didl.onrender.com'||site.username||site.password)throw Error('worker_origin_unverified');
 return {db:db.origin,site:site.origin};
}
async function rest(origins,env,suffix,options={}){
 const r=await fetch(origins.db+'/rest/v1/'+suffix,{...options,headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json',...options.headers},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('worker_storage_http_'+r.status);
 return r.status===204?null:r.json();
}
async function preflight(env,workers){
 const missing=readyCredentials(env);
 if(missing.length)return {status:'not_ready',missing};
 try{
  const origins=getOrigins(env);
  const [content,feedback,ledger,monitor]=await Promise.all([workers.getContent(),workers.getGeoFeedbackIndex(),rest(origins,env,'audit_logs?select=id&limit=1'),fetch(origins.site+'/api/geo/provider-usage?provider=groq',{headers:{'x-geo-api-key':env.GEO_API_KEY},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})]);
  if(!monitor.ok)throw Error('monitor_unverified');
  const quota=await monitor.json();
  if(!Array.isArray(content.editorialItems)||!Array.isArray(content.drafts)||!(feedback instanceof Map)||!Array.isArray(ledger)||ledger.length!==1||quota?.provider!=='groq'||typeof quota.blocked!=='boolean')throw Error('readback_unverified');
  return {status:'ready',storage_readback:true,provider_inference_requests:0};
 }catch{return {status:'not_ready',reason:'production_storage_readback_unverified'};}
}
async function insertReceipt(origins,env,slot,kind,metadata){
 const id=receiptId(slot,kind);
 const rows=await rest(origins,env,'audit_logs?on_conflict=id&select=id',{
  method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},
  body:JSON.stringify({id,action:'geo_external_worker_'+kind,entity_type:'central_slot',entity_id:slot,actor:'github_actions',metadata,created_at:new Date().toISOString()})
 });
 if(!Array.isArray(rows)||rows.length>1||rows.length===1&&rows[0].id!==id)throw Error('worker_receipt_unverified');
 return rows.length===1;
}
async function recordResearch(env,slot,artifact){
 if(!trusted(env)||env.GITHUB_RUN_ATTEMPT!=='1'||!/^\d{1,18}$/.test(env.GITHUB_RUN_ID||'')||!validSlot(slot))throw Error('research_runner_unverified');
 const origins=getOrigins(env),runId=env.GITHUB_RUN_ID;
 const summary=await rest(origins,env,'audit_logs?select=metadata&id=eq.'+receiptId(slot,'summary')+'&action=eq.geo_external_worker_summary&limit=1');
 if(!Array.isArray(summary)||summary.length!==1||summary[0].metadata?.run_id!==runId)throw Error('research_worker_summary_unverified');
 const result=summarizeResearch(artifact,slot);
 const cap=summary[0].metadata?.review?.skill_learning?.central_budget?.research_cap;
 if(!Number.isSafeInteger(cap)||cap<0||cap>10||!Number.isSafeInteger(result.requests)||result.requests>cap)throw Error('central_research_budget_unverified');
 result.central_research_cap=cap;
 if(!await insertReceipt(origins,env,slot,'research',{run_id:runId,...result}))throw Error('research_receipt_conflict');
 return {status:'saved',requests:result.requests};
}
async function run(env,workers,slot){
 if(!trusted(env)||env.GITHUB_RUN_ATTEMPT!=='1'||!/^\d{1,18}$/.test(env.GITHUB_RUN_ID||'')||!validSlot(slot))throw Error('worker_slot_or_runner_unverified');
 const check=await preflight(env,workers);if(check.status!=='ready'){log('GEO_EXTERNAL_WORKER_PREFLIGHT',check);throw Error('worker_credentials_unverified');}
 const origins=getOrigins(env),runId=env.GITHUB_RUN_ID;
 if(!await insertReceipt(origins,env,slot,'claim',{run_id:runId}))throw Error('worker_slot_already_claimed');
 const stage=async(name,work,failure)=>{
  try{const value=await work();log('GEO_EXTERNAL_STAGE',{name,status:value?.status||'completed'});return value;}
  catch{log('GEO_EXTERNAL_STAGE',{name,status:'failed'});return failure;}
 };
 const geminiRollover=env.GEO_GEMINI_ATOMIC_QUOTA_ENABLED==='true'?await stage('gemini_day',()=>require('../src/lib/geo-gemini-day-rollover.cjs').reconcile({read:(suffix,options)=>rest(origins,env,suffix,options),now:Date.now()}),{status:'unavailable'}):{status:'disabled'};
 const radar=await stage('radar',async()=>{
  const query='analysis_runs?select=id,status,finished_at&run_type=eq.radar&status=eq.success&started_at=gte.'+encodeURIComponent(slot)+'&limit=1';
  const recent=await rest(origins,env,query);if(!Array.isArray(recent))throw Error('radar_readback_invalid');
  if(recent.length)return {status:'skipped_recent_success'};
  const value=await workers.runRadar({triggeredBy:'cron'});
  const rows=await rest(origins,env,'analysis_runs?select=id,status,finished_at&id=eq.'+encodeURIComponent(value.run_id)+'&run_type=eq.radar&limit=1');
  if(!Array.isArray(rows)||rows.length!==1||rows[0].status!=='success'||!Number.isFinite(Date.parse(rows[0].finished_at)))throw Error('radar_readback_unconfirmed');
  return {status:'completed',run_id:value.run_id};
 },{status:'failed'});
 // The original modules own their own limits, source checks, and optimistic
 // writes. Do not run a second repair or translation if any result is unclear.
 // One bounded storage read; no extra search or model request. Missing
 // historical evidence means the original deterministic provider order.
 let history={},learningRows=[],historyAvailable=false;
 try{
  const from=new Date(Date.parse(slot)-2*86400000).toISOString();
  const rows=await rest(origins,env,'audit_logs?select=created_at,entity_id,metadata&action=eq.geo_external_worker_summary&created_at=gte.'+encodeURIComponent(from)+'&created_at=lt.'+encodeURIComponent(slot)+'&order=created_at.asc&limit=32');
  if(Array.isArray(rows)&&rows.length<32){
   learningRows=rows;historyAvailable=true;
   if(env.GEO_ADAPTIVE_PROVIDER_ROUTING_ENABLED==='true')history=require('../src/lib/geo-gemini-quota-policy.cjs').historicalPerformance(rows,Date.parse(slot));
  }
 }catch{}
 const consolidation=await stage('guide_consolidation',()=>workers.runDrainGuideConsolidation(slot),{status:'unavailable',revised:0,retired:0});
 const review=await stage('review',()=>workers.runReviewEvidenceBatch(history.repair),{status:'unverified',processed:0,ready:0});
 const backlogPolicy=require('../src/lib/geo-backlog-admission.cjs');
 const drain=backlogPolicy.allocation(historyAvailable?backlogPolicy.pressure(learningRows,Date.parse(slot)):null,review);
 const translation=await stage('translation',()=>workers.runGeoTranslations(slot,history.translation,drain),{status:'translation_unavailable'});
 let catalog=[];const skillFiles=new Map();
 for(const name of SKILLS){
  const file=path.join(root,'.opencode','skills',name,'SKILL.md');
  try{const st=fs.lstatSync(file);if(!st.isFile()||st.size>16000){catalog=null;break;}const raw=fs.readFileSync(file);catalog.push({name,sha256:skillVersion(raw)});skillFiles.set(name,raw.toString('utf8'));}
  catch(e){if(e?.code!=='ENOENT'){catalog=null;break;}}
 }
 const semantic=require('../src/lib/geo-skill-semantic-eval.cjs');
 let semanticPlan=null;
 try{
  let persistedRow;
  if(historyAvailable&&env.GROQ_API_KEY&&env.GEO_REPAIR_GROQ_FREE_ONLY==='true'&&env.GEO_SKILL_SEMANTIC_EVAL_ENABLED!=='false'&&!learningRows.some(r=>r?.metadata?.review?.skill_learning?.semantic_trial?.ledger)){
   const prior=await rest(origins,env,'audit_logs?select=created_at,entity_id,metadata&action=eq.geo_external_worker_summary&metadata->review->skill_learning->semantic_trial->>version=eq.1&created_at=lt.'+encodeURIComponent(slot)+'&order=created_at.desc&limit=1');
   if(!Array.isArray(prior)||prior.length>1)throw Error('semantic_history_unverified');
   persistedRow=prior[0];
  }
  semanticPlan=semantic.plan({slot,history:learningRows,historyAvailable,files:catalog?skillFiles:null,env,persistedRow});
 }catch{}
 // Owner-authorized autonomous variant uses the same one-request reserve.
 // Preserve legacy receipts; don't activate a weaker historical candidate.
 const autonomy=require('../src/lib/geo-autonomous-skill.cjs');
 let autonomous=autonomy.decide({slot,history:[],historyAvailable:false,files:null,env});
 if(env.GEO_AUTONOMOUS_SKILLS_ENABLED!=='false'&&historyAvailable&&env.GROQ_API_KEY&&env.GEO_REPAIR_GROQ_FREE_ONLY==='true'){
  try{
   let persistedRow;
   if(!learningRows.some(r=>r?.metadata?.review?.skill_learning?.autonomous_semantic_trial?.ledger)){
    const rows=await rest(origins,env,'audit_logs?select=created_at,entity_id,metadata&action=eq.geo_external_worker_summary&metadata->review->skill_learning->autonomous_semantic_trial->>version=eq.1&created_at=lt.'+encodeURIComponent(slot)+'&order=created_at.desc&limit=1');
    if(!Array.isArray(rows)||rows.length>1)throw Error('autonomous_history_unverified');persistedRow=rows[0];
   }
   // A prior scored legacy experiment is retained unchanged; new variants
   // cannot use its scores to authorize activation.
   autonomous=autonomy.decide({slot,history:learningRows,historyAvailable,files:catalog?skillFiles:null,env,persistedRow});
  }catch{}
 }
 const autoPlan=autonomous.plan;
 const evaluation=autoPlan||semanticPlan;
 const auditBudget=evaluation?.pending?3:4;
 const auditSelection=drain.active&&auditBudget===4?6:4;
 const audit=await stage('audit',()=>workers.runPostPublicationAudit(slot,history.audit,auditBudget,auditSelection,autonomous.overlay||undefined),{status:'audit_unavailable',selected:0,reviewed:0,repaired:0,uncertain:0,remaining:0,requests:0,visible:0,notFound:0,visibilityUnavailable:0,searchRequests:0,searchProviders:[],searchConfigured:[],providerAttempts:[]});
 const goal_progress=await stage('learning',async()=>workers.reconcileGrowthGoals(await workers.getGeoFeedbackIndex()),{status:'unavailable',closed:0});
 const report={run_id:runId,radar,review:{...review,translation,goal_progress},audit};
 const business=await stage('business_evidence',()=>require('../src/lib/geo-business-evidence.cjs').readImpact({slot,read:suffix=>rest(origins,env,suffix),property:env.GSC_PROPERTY_URL||'https://free-llm-api-1-didl.onrender.com/'}),{version:1,status:'unavailable'});
 report.review.business_evidence=business;
 // Same trusted 3-hour cycle, only one verified snapshot per Riyadh week.
 // Reuse already-read impact evidence; no additional provider requests.
 const weekly=await stage('weekly_report',async()=>{
  const core=require('./weekly-report-core.cjs'),now=new Date();
  if(core.weekKey(now)!==core.weekKey(new Date(slot)))return {status:'deferred_week_boundary'};
  const read=(suffix,options)=>rest(origins,env,suffix,options);
  const saved=await core.persistWeek({read,now,generate:at=>core.generateReport({read,getContent:workers.getContent,now:at,business,property:env.GSC_PROPERTY_URL||'https://free-llm-api-1-didl.onrender.com/'})});
  return {status:saved.idempotent?'existing_verified':'saved_verified',week:saved.saved.week_key,verified_at:saved.saved.verified_at,inference_requests:0};
 },{status:'unavailable'});
 report.review.weekly_report=weekly;
 // Research follows the central worker in this existing workflow; report only
 // the preceding slot's receipt, never claim it is a current-cycle result.
 try{
  const previous=new Date(Date.parse(slot)-10800000).toISOString().replace('.000Z','Z');
  const rows=await rest(origins,env,'audit_logs?select=metadata&id=eq.'+receiptId(previous,'research')+'&action=eq.geo_external_worker_research&limit=1');
  const m=Array.isArray(rows)&&rows.length===1?rows[0].metadata:null;
  if(m?.slot===previous){const brief=researchBrief(m);if(brief)report.review.research_previous={slot:previous,...brief};}
 }catch{}

 // Make the authorized allocation available to this cycle's accounting.
 report.review.skill_learning={drain_allocation:drain};
 report.review.skill_learning=buildSkillLearning({slot,current:report,history:learningRows,historyAvailable,catalog});
 report.review.skill_learning.business_evidence=business;
 report.review.skill_learning.drain_allocation=drain;
 report.review.skill_learning.guide_consolidation=consolidation;
 report.review.skill_learning.gemini_day=geminiRollover;
 report.audit.request_budget=auditBudget;
 report.review.skill_learning.autonomous_skill=autonomy.receipt(autonomous,audit);
 if((evaluation&&!evaluation.pending)||evaluation?.pending&&['saved_skill_audit','saved_partial_audit'].includes(audit.status)&&Number.isSafeInteger(audit.requests)&&audit.requests>=0&&audit.requests<=auditBudget&&audit.selected>0){
  const trial=await stage('skill_semantic',()=>semantic.execute(evaluation,{slot,env}),{version:1,status:'unconfirmed',requests:null});
  report.review.skill_learning[autoPlan?autonomy.KEY:'semantic_trial']={...trial,audit_budget:4,production_audit_cap:auditBudget,content_writes:false};
 }
 report.review.skill_learning.improvement_trial=require('../src/lib/geo-skill-trial.cjs').buildSkillTrial({slot,current:report,history:learningRows,historyAvailable,skillFiles:catalog?skillFiles:null,commit:env.GITHUB_SHA});
 let persistedLedgerRow;
 if(historyAvailable&&!learningRows.some(r=>r?.metadata?.review?.skill_learning?.audit_experiment?.ledger?.version===1)){
  try{
   const prior=await rest(origins,env,'audit_logs?select=created_at,entity_id,metadata&action=eq.geo_external_worker_summary&metadata->review->skill_learning->audit_experiment->ledger->>version=eq.1&created_at=lt.'+encodeURIComponent(slot)+'&order=created_at.desc&limit=1');
   if(Array.isArray(prior)&&prior.length===1)persistedLedgerRow=prior[0];
  }catch{historyAvailable=false;}
 }
 report.review.skill_learning.audit_experiment=require('../src/lib/geo-audit-experiment.cjs').buildAuditExperiment({slot,current:report,history:learningRows,historyAvailable,persistedLedgerRow});
 report.review.strategy_learning=require('../src/lib/geo-strategy-learning.cjs').buildStrategy({slot,current:report,history:learningRows,historyAvailable});
 const centralBudget=require('../src/lib/geo-central-budget.cjs').budget(report,drain,auditBudget,!!evaluation?.pending);
 report.review.skill_learning.central_budget=centralBudget;
 if(!await insertReceipt(origins,env,slot,'summary',report))throw Error('worker_summary_conflict');
 // Export only after durable same-run summary; missing handoff fails closed.
 if(env.GITHUB_OUTPUT)fs.appendFileSync(env.GITHUB_OUTPUT,'research_cap='+centralBudget.research_cap+'\n');
 log('GEO_CENTRAL_BUDGET',centralBudget);
 // The web app sends the existing Telegram notification from the stored
 // receipt; it never invokes a model or repeats the worker's audit.
 const notify=await stage('notification',async()=>{
  const r=await fetch(origins.site+'/api/geo/worker-notify',{method:'POST',headers:{'Content-Type':'application/json','x-geo-api-key':env.GEO_API_KEY},body:JSON.stringify({slot,run_id:runId}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(60000)});
  if(!r.ok)throw Error('notification_http_'+r.status);
  const j=await r.json();return {status:['checked','no_alerts','disabled'].includes(j.status)?j.status:'failed'};
 },{status:'failed'});
 log('GEO_EXTERNAL_WORKER_RESULT',{slot,radar:radar.status,review:review.status,translation:translation.status,audit:audit.status,learning:goal_progress.status,notification:notify.status,weekly_report:weekly.status,summary_saved:true});
 if(radar.status==='failed'||review.status==='unverified'||translation.status==='translation_unavailable'||audit.status==='audit_unavailable'||goal_progress.status==='unavailable'||notify.status==='failed'||goal_progress.portfolio_saved===false||['save_conflict','save_unconfirmed','save_conflict_or_unavailable','source_policy_unavailable'].includes(translation.status))process.exitCode=1;
}
async function main(){
 const mode=process.argv[2],env=process.env;
 // Module smoke is unprivileged and does not load credentials or call APIs.
 if(mode==='--check-modules'){loadWorkers();log('GEO_EXTERNAL_WORKER_MODULES',{status:'loaded',inference_requests:0});return;}
 if(!trusted(env))throw Error('worker_runner_untrusted');
 env.NODE_ENV='production';
 if(mode==='--record-research'){const artifact=JSON.parse(fs.readFileSync(path.join(root,'market-intel','geo-persisted-results.json'),'utf8'));log('GEO_RESEARCH_LEARNING',await recordResearch(env,process.argv[3],artifact));return;}
 const workers=loadWorkers();
 if(mode==='--preflight'){log('GEO_EXTERNAL_WORKER_PREFLIGHT',await preflight(env,workers));return;}
 if(mode!=='--run')throw Error('worker_mode_invalid');
 await run(env,workers,process.argv[3]);
}
if(require.main===module)main().catch(()=>{log('GEO_EXTERNAL_WORKER_RESULT',{status:'failed_or_unconfirmed'});process.exitCode=1;});
module.exports={loadWorkers,preflight,run,recordResearch,trusted,getOrigins};

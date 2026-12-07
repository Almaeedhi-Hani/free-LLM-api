'use strict';
// Staged policy primitives for the existing GEO gateway. Not a live entitlement.
// Account snapshot: user-supplied AI Studio table, 2026-12-04. Display labels
// deliberately are NOT API model IDs. No current usage inferred from 28-day peaks.
const SNAPSHOT=Object.freeze({
 observedDate:'2026-12-04',tier:'Free tier',
 models:Object.freeze([
 ['Gemini 3.8 Flash',5,250000,20,'strategic'],
 ['Gemini 3.6 Flash',5,250000,20,'strategic'],
 ['Gemini 3 Flash',5,250000,20,'strategic'],
 ['Gemini 3.1 Flash Lite',15,250000,500,'routine'],
 ['Gemini 3.5 Flash Lite',15,250000,500,'routine'],
 ['Gemini 4 Hydrogen',5,250000,20,'strategic'],
 ['Gemini 2.5 Flash Lite',10,250000,20,'routine'],
 ['Gemma 4 26B',30,16000,14400,'short'],
 ['Gemma 4 31B',30,16000,14400,'short']
 ].map(([label,rpm,tpm,rpd,taskClass])=>Object.freeze({label,rpm,tpm,rpd,taskClass})))
});
// Catalog observed with the rotated GitHub credential, job 144880480080.
// Candidate IDs are not proof of free entitlement or shared-quota identity.
// Preview and Gemma display-label variants require explicit quota mapping.
const CATALOG_CANDIDATES=Object.freeze({
 'Gemini 3.8 Flash':'gemini-3.8-flash',
 'Gemini 3.6 Flash':'gemini-3.6-flash',
 'Gemini 3 Flash':'gemini-3-flash-preview',
 'Gemini 3.1 Flash Lite':'gemini-3.1-flash-lite',
 'Gemini 3.5 Flash Lite':'gemini-3.5-flash-lite',
 'Gemini 4 Hydrogen':'gemini-4-hydrogen',
 'Gemini 2.5 Flash Lite':'gemini-2.5-flash-lite',
 'Gemma 4 26B':'gemma-4-26b-a4b-it',
 'Gemma 4 31B':'gemma-4-31b-it'
});
const KNOWN_GEMINI_MODELS=Object.freeze([...Object.values(CATALOG_CANDIDATES),'gemini-3.1-flash-lite-preview']);
function knownGeminiModel(value){
 if(typeof value!=='string')return null;
 const id=value.replace(/^models\//,'');
 return KNOWN_GEMINI_MODELS.includes(id)?id:null;
}
const num=x=>Number.isSafeInteger(x)&&x>=0;
const cap=x=>Math.floor(x*0.8);
const modelId=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/.test(x);
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
function pacificDay(ms){
 if(!Number.isFinite(ms))return null;
 const parts=Object.fromEntries(dayFormat.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
}
function fresh(at,now,maxAgeMs){
 const t=Date.parse(at);
 return Number.isFinite(t)&&t<=now&&now-t<maxAgeMs;
}
function blocked(reason){return {eligible:false,reason};}
// All inputs are trusted server-side records, not caller assertions.
// Caller must atomically reserve a request and input tokens across all routes
// using the verified quota group before dispatch. This pure function does not
// provide atomicity or authenticate a project. Never use it alone to authorize.
function evaluate({expectedProject,model,evidence,usage,inputTokens,now=Date.now(),maxEvidenceAgeMs=86400000}={}){
 const row=SNAPSHOT.models.find(r=>r.label===evidence?.label);
 if(!row||!modelId(model)||evidence?.model!==model||CATALOG_CANDIDATES[row.label]!==model)return blocked('unverified_model_mapping');
 if(typeof expectedProject!=='string'||!expectedProject||evidence.project!==expectedProject||evidence.keyProject!==expectedProject||evidence.tier!=='Free tier'||evidence.billingEnabled!==false)return blocked('free_project_unverified');
 if(!num(maxEvidenceAgeMs)||maxEvidenceAgeMs===0||maxEvidenceAgeMs>86400000||!fresh(evidence.verifiedAt,now,maxEvidenceAgeMs))return blocked('quota_evidence_expired');
 if(evidence.generateContent!==true||evidence.taskValidated!==true)return blocked('model_task_unverified');
 if(typeof evidence.quotaGroup!=='string'||!evidence.quotaGroup||evidence.scopeVerified!==true)return blocked('quota_scope_unverified');
 if(!usage||usage.complete!==true||usage.project!==expectedProject||usage.quotaGroup!==evidence.quotaGroup||usage.day!==pacificDay(now)||!fresh(usage.asOf,now,60000)||![usage.dayRequests,usage.minuteRequests,usage.minuteInputTokens,inputTokens].every(num)||inputTokens===0)return blocked('usage_unverified');
 if(![evidence.rpm,evidence.tpm,evidence.rpd].every(x=>num(x)&&x>0))return blocked('quota_limits_unverified');
 const limits={rpm:Math.min(row.rpm,evidence.rpm),tpm:Math.min(row.tpm,evidence.tpm),rpd:Math.min(row.rpd,evidence.rpd)};
 const remaining={rpm:cap(limits.rpm)-usage.minuteRequests,tpm:cap(limits.tpm)-usage.minuteInputTokens,rpd:cap(limits.rpd)-usage.dayRequests};
 if(remaining.rpd<1)return blocked('reserve_protected_rpd');
 if(remaining.rpm<1)return blocked('reserve_protected_rpm');
 if(remaining.tpm<inputTokens)return blocked('reserve_protected_tpm');
 if(usage.cooldownUntil!=null&&(!Number.isFinite(usage.cooldownUntil)||usage.cooldownUntil>now))return blocked('rate_limit_backoff');
 return {eligible:true,reason:'candidate_only_requires_atomic_reservation',limits,remaining,day:usage.day,quotaGroup:evidence.quotaGroup};
}
// Only already eligible and task-compatible candidates enter this ranking.
// Quality uses accepted outcomes, not the number of successful HTTP responses.
// Unknown history gets a neutral prior. No unverified candidate is promoted.
function rank(candidates,{task,requiredInputTokens,needsSkills=false}={}){
 if(!num(requiredInputTokens)||requiredInputTokens===0||typeof task!=='string')return [];
 return (Array.isArray(candidates)?candidates:[]).map((c,index)=>({c,index})).filter(({c})=>
  c&&c.eligible===true&&c.freeVerified===true&&c.cooldown!==true&&Array.isArray(c.tasks)&&c.tasks.includes(task)&&num(c.inputCapacity)&&c.inputCapacity>=requiredInputTokens&&(!needsSkills||c.skillsVerified===true)&&Number.isFinite(c.headroom)&&c.headroom>=0&&c.headroom<=1
 ).map(({c,index})=>{
  const a=c.history?.accepted,n=c.history?.attempted;
  const quality=num(a)&&num(n)&&a<=n?(a+2)/(n+4):0.5;
  const latency=Number.isFinite(c.history?.latencyMs)&&c.history.latencyMs>=0?1/(1+c.history.latencyMs/15000):0.5;
  return {c,index,score:0.55*quality+0.30*c.headroom+0.15*latency};
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.c);
}
// Ranking of attempts observed in the same task batch. This is an ordering
// hint only: the actual transport still performs its independent free/quota
// check. Unknown headroom is not represented as an available balance.
function adaptiveOrder(preferred,history){
 const ids=[...new Set(Array.isArray(preferred)?preferred:[])];
 return ids.map((id,index)=>{
  const h=history?.[id],n=h?.attempted,a=h?.accepted;
  if(!num(n)||!num(a)||a>n||n===0)return {id,index,score:.5};
  const measured=num(h.slots)&&num(h.usefulSlots)&&h.slots>0&&h.usefulSlots<=h.slots;
  const quality=measured?(h.usefulSlots+2)/(h.slots+4):(a+2)/(n+4);
  const speed=Number.isFinite(h.latencyMs)&&h.latencyMs>=0?1/(1+h.latencyMs/15000):.5;
  // Avoid concentrating all attempts on one vendor; never infer its quota.
  return {id,index,score:.75*quality+.25*speed-Math.min(.18,n*.04)};
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.id);
}
// A bounded historical prior from confirmed central worker receipts only.
// 'accepted' here means a validated proposal-producing attempt, not publication,
// factual correctness, conversion or a successful HTTP response.
function addAttempt(history,a){
 if(!['groq','gemini','openrouter'].includes(a?.provider)||!num(a.inference_requests)||a.inference_requests<1||a.inference_requests>4||!Number.isFinite(a.elapsed_ms)||a.elapsed_ms<0||a.elapsed_ms>85000)return;
 const prev=history[a.provider]||{attempted:0,accepted:0,latencyMs:0};
 const attempted=prev.attempted+a.inference_requests;
 const next={attempted,accepted:prev.accepted+(a.result==='proposed'?1:0),latencyMs:(prev.latencyMs*prev.attempted+a.elapsed_ms)/attempted};
 // Legacy receipts lack slot outcomes. Never assume all slots succeeded.
 if(num(prev.slots)&&num(prev.usefulSlots)&&prev.usefulSlots<=prev.slots){next.slots=prev.slots;next.usefulSlots=prev.usefulSlots;}
 if(num(a.offered_slots)&&a.offered_slots>=1&&a.offered_slots<=3&&num(a.useful_slots)&&a.useful_slots<=a.offered_slots&&num(a.validated_slots)&&a.validated_slots>=a.useful_slots&&a.validated_slots<=a.offered_slots&&(a.result==='proposed'||a.validated_slots===0)){
  next.slots=(next.slots||0)+a.offered_slots;next.usefulSlots=(next.usefulSlots||0)+a.useful_slots;
 }
 // Keep agent-specific measurements separate from aggregate provider yield.
 // Only confirmed audit receipts populate these counters.
 if(prev.auditAgent)next.auditAgent=prev.auditAgent;
 history[a.provider]=next;
}
function addAuditAgentAttempt(history,a){
 if(a?.engine!=='opencode_agent'||!['groq','gemini','openrouter'].includes(a.provider)||!history[a.provider]||!num(a.inference_requests)||a.inference_requests<1||a.inference_requests>2||!Number.isFinite(a.elapsed_ms)||a.elapsed_ms<0||a.elapsed_ms>85000||!num(a.offered_slots)||a.offered_slots<1||a.offered_slots>3||!num(a.useful_slots)||a.useful_slots>a.offered_slots||!num(a.validated_slots)||a.validated_slots<a.useful_slots||a.validated_slots>a.offered_slots||(a.result!=='proposed'&&a.validated_slots!==0))return;
 const old=history[a.provider].auditAgent||{attempts:0,useful:0,slowTruncations:0};
 history[a.provider].auditAgent={attempts:old.attempts+1,useful:old.useful+a.useful_slots,slowTruncations:old.slowTruncations+Number(a.result==='agent_output_truncated'&&a.elapsed_ms>=30000)};
}
function auditAgentFallback(history){
 return ['groq','gemini','openrouter'].filter(id=>{
  const h=history?.[id]?.auditAgent;
  return h&&num(h.attempts)&&h.attempts>=1&&h.attempts<=32&&h.useful===0&&num(h.slowTruncations)&&h.slowTruncations<=h.attempts&&(h.attempts>=2||h.slowTruncations>=1);
 });
}
function historicalPerformance(rows,now=Date.now()){
 const out={repair:Object.create(null),translation:Object.create(null),audit:Object.create(null)};
 if(!Array.isArray(rows)||rows.length>=32||!Number.isFinite(now))return out;
 const slots=new Set();
 for(const row of rows.slice().sort((a,b)=>String(a?.created_at).localeCompare(String(b?.created_at)))){
  const at=Date.parse(row?.created_at),slot=Date.parse(row?.entity_id),m=row?.metadata;
  if(!Number.isFinite(at)||!Number.isFinite(slot)||slot%10800000!==0||slot>at||at>now||now-slot>=86400000||at-slot>=10800000||slots.has(slot)||!m)continue;
  slots.add(slot);
  const t=m.review?.translation,a=m.audit,v=m.review;
  const stages=[
   ['repair',v?.status==='saved_verified'?v.repair_provider_attempts:null],
   ['translation',(t?.status==='translations_saved'||t?.storageConfirmed===true&&!['save_conflict','save_unconfirmed','save_conflict_or_unavailable','already_checked'].includes(t.status))?t.providerAttempts:null],
   ['audit',['saved_skill_audit','saved_partial_audit'].includes(a?.status)?a.providerAttempts:null]
  ];
  for(const [kind,attempts] of stages)if(Array.isArray(attempts)&&attempts.length<=32)for(const attempt of attempts){addAttempt(out[kind],attempt);if(kind==='audit')addAuditAgentAttempt(out[kind],attempt);}
 }
 return out;
}
module.exports={SNAPSHOT,CATALOG_CANDIDATES,knownGeminiModel,pacificDay,evaluate,rank,adaptiveOrder,addAttempt,historicalPerformance,auditAgentFallback};

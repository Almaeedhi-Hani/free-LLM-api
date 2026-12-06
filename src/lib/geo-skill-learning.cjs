'use strict';
// Only allowlisted repository-owned skills; version is the exact file hash.
// A loaded skill is not a grade, an inference, a publication or causal proof.
const {createHash}=require('node:crypto');
const SKILLS=Object.freeze(['evidence-verification','content-strategy','saudi-investment-expert','content-architecture','geo-ai-visibility','competitor-intelligence','keyword-research','technical-seo','conversion-optimization','performance-analytics','growth-decision','statistical-analysis','human-behavior-communication','growth-learning','ai-knowledge-optimization','skill-improvement']);
const {TASK_SKILLS}=require('./geo-task-contract.cjs');
const period=10800000,day=86400000,offset=10800000;
const nat=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const slotTime=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:00:00Z$/.test(v)&&Date.parse(v)%period===0&&new Date(Date.parse(v)).toISOString().replace('.000Z','Z')===v?Date.parse(v):NaN;
const dateKey=ms=>new Date(ms+offset).toISOString().slice(0,10);
const skillVersion=bytes=>createHash('sha256').update(bytes).digest('hex');
function createSkillTracker(){
 const catalog=new Map(),requested=new Map(),completed=new Set();
 return {
  register(name,bytes){if(SKILLS.includes(name))catalog.set(name,skillVersion(bytes));},
  request(call){try{if(typeof call?.id!=='string'||requested.has(call.id)||call.function?.name!=='skill')return;const name=JSON.parse(call.function.arguments).name;if(catalog.has(name))requested.set(call.id,name);}catch{}},
  result(message){if(message?.role==='tool'&&requested.has(message.tool_call_id)&&typeof message.content==='string'&&message.content.length>100)completed.add(message.tool_call_id);},
  refs(){return [...new Set([...completed].map(id=>requested.get(id)))].sort().map(name=>({name,sha256:catalog.get(name)}));}
 };
}
function refsFor(a){
 if(!Array.isArray(a?.skill_refs)||a.skill_refs.length>SKILLS.length)return [];
 const names=new Set(),out=[];
 for(const ref of a.skill_refs){
  if(!SKILLS.includes(ref?.name)||!sha(ref.sha256)||names.has(ref.name))return [];
  names.add(ref.name);out.push({name:ref.name,sha256:ref.sha256});
 }
 return out;
}
const stageSpecs=m=>[
 ['translation',m?.review?.translation, m?.review?.translation?.providerAttempts,m?.review?.translation?.storageConfirmed===true],
 ['audit',m?.audit,m?.audit?.providerAttempts,['saved_skill_audit','saved_partial_audit'].includes(m?.audit?.status)],
 ['repair',m?.review,m?.review?.repair_provider_attempts,m?.review?.status==='saved_verified']
];
function getRows(rows,slot,current){
 const now=slotTime(slot),out=new Map();
 if(!Number.isFinite(now))throw Error('invalid_learning_slot');
 // Only completed, canonical, in-window receipts. Ignore stale and duplicate
 // rows, and never count a claimed slot or replay as a second execution.
 for(const row of Array.isArray(rows)&&rows.length<32?rows:[]){
  const t=slotTime(row?.entity_id),at=Date.parse(row?.created_at);
  if(!Number.isFinite(t)||t>=now||now-t>2*day||!Number.isFinite(at)||at<t||at>=t+period||at>now||!row?.metadata||out.has(t))continue;
  out.set(t,row.metadata);
 }
 out.set(now,current);
 return [...out.entries()].sort((a,b)=>a[0]-b[0]);
}
function sumKnown(rows,read){
 let value=0,known=0;
 for(const [,m] of rows){const n=read(m);if(nat(n)){value+=n;known++;}}
 return {value:known?value:null,known};
}
function tally(rows){
 const t=m=>m?.review?.translation,a=m=>m?.audit,g=m=>m?.review?.goal_progress;
 return {cycles:rows.length,
  translations:sumKnown(rows,m=>t(m)?.storageConfirmed===true?t(m).created:null),
  translation_selected:sumKnown(rows,m=>t(m)?.storageConfirmed===true?t(m).selected:null),
  translation_updates:sumKnown(rows,m=>t(m)?.storageConfirmed===true?t(m).updated:null),
  translation_requests:sumKnown(rows,m=>t(m)?.requests),
  audit_reviewed:sumKnown(rows,m=>['saved_skill_audit','saved_partial_audit'].includes(a(m)?.status)?a(m).reviewed:null),
  audit_repaired:sumKnown(rows,m=>['saved_skill_audit','saved_partial_audit'].includes(a(m)?.status)?a(m).repaired:null),
  audit_requests:sumKnown(rows,m=>a(m)?.status==='audit_unavailable'?null:a(m)?.requests),
  draft_repairs:sumKnown(rows,m=>m?.review?.status==='saved_verified'?m.review.repaired:null),
  draft_repair_requests:sumKnown(rows,m=>m?.review?.status==='saved_verified'?m.review.repair_requests:null),
  goals_closed:sumKnown(rows,m=>g(m)?.status==='checked'?g(m).closed:null)};
}
function skillStats(rows){
 const stats=new Map();let loads=0,unknownLoadAttempts=0,unnamedLoads=0,sharedAttempts=0,unconfirmedAttempts=0;
 for(const [,m] of rows)for(const [task,stage,attempts,saved] of stageSpecs(m)){
  if(!Array.isArray(attempts)||attempts.length>32)continue;
  for(const a of attempts){
   if(a?.engine!=='opencode_agent')continue;
   const refs=refsFor(a);
   if(nat(a.skill_calls)){loads+=a.skill_calls;unnamedLoads+=Math.max(0,a.skill_calls-refs.length);}
   else unknownLoadAttempts++;
   if(refs.length>1)sharedAttempts++;
   if(!nat(a.inference_requests)||!nat(a.offered_slots)||!nat(a.useful_slots)||a.useful_slots>a.offered_slots||!saved)unconfirmedAttempts++;
   for(const ref of refs){
    const key=task+'|'+ref.name+'|'+ref.sha256;
    const v=stats.get(key)||{task,...ref,loads:0,known_requests:0,request_samples:0,scored_attempts:0,offered_slots:0,useful_slots:0};
    v.loads++;
    // Multi-skill attempts cannot be credited to an individual skill.
    if(refs.length===1&&nat(a.inference_requests)){v.known_requests+=a.inference_requests;v.request_samples++;}
    if(refs.length===1&&saved&&nat(a.inference_requests)&&a.inference_requests>0&&nat(a.offered_slots)&&a.offered_slots>0&&a.offered_slots<=3&&nat(a.useful_slots)&&a.useful_slots<=a.offered_slots){
     v.scored_attempts++;v.offered_slots+=a.offered_slots;v.useful_slots+=a.useful_slots;
    }
    stats.set(key,v);
   }
  }
 }
 return {loads,unnamed_loads:unnamedLoads,unknown_load_attempts:unknownLoadAttempts,shared_attempts:sharedAttempts,unconfirmed_attempts:unconfirmedAttempts,skills:[...stats.values()].sort((a,b)=>a.task.localeCompare(b.task)||a.name.localeCompare(b.name)||a.sha256.localeCompare(b.sha256))};
}
const patterns=[
 {task:'translation',reason:'translation_editorial_schema',matches:m=>m?.review?.translation?.storageConfirmed===true&&(m.review.translation.rejected?.translation_editorial_schema||0)>0,change:'Preserve the source editorial field schema and exact slot IDs; validate required fields before returning a translation.',test:'Frozen AR/EN/ZH editorial fixtures: reject missing or renamed fields; preserve full copy and every required field.'},
 {task:'translation',reason:'translation_slot_missing',matches:m=>m?.review?.translation?.storageConfirmed===true&&(m.review.translation.rejected?.translation_slot_missing||0)>0,change:'Return one complete translation object per requested slot; do not silently skip a slot.',test:'Frozen multi-slot fixtures: report each requested slot exactly once, without truncating copy.'},
 {task:'audit',reason:'audit_all_uncertain',matches:m=>['saved_skill_audit','saved_partial_audit'].includes(m?.audit?.status)&&nat(m.audit.requests)&&m.audit.requests>0&&nat(m.audit.reviewed)&&m.audit.reviewed>0&&m.audit.uncertain===m.audit.reviewed,change:'Distinguish insufficient evidence from a verified mismatch; use verbatim excerpts and an explicit unsupported-claim reason.',test:'Frozen positive, negative and insufficient-source fixtures in AR/EN/ZH; never convert uncertainty into an unsupported rewrite.'}
];
function proposals(rows){
 const result=[];
 for(const p of patterns){
  const evidence=rows.filter(([,m])=>p.matches(m));
  if(evidence.length<2)continue;
  result.push({id:p.task+':'+p.reason,task:p.task,skill:TASK_SKILLS[p.task],reason:p.reason,cycles:evidence.length,evidence_slots:evidence.map(([ms])=>new Date(ms).toISOString().replace('.000Z','Z')),candidate_change:p.change,acceptance_test:p.test,status:'review_required',tested:false});
 }
 return result;
}
function validCatalog(catalog){
 if(!Array.isArray(catalog)||catalog.length>SKILLS.length)return null;
 const clean=refsFor({skill_refs:catalog});
 return clean.length===catalog.length?clean:null;
}
function catalogChanges(catalog,prior){
 if(!catalog||!prior)return null;
 const before=new Map(prior.map(x=>[x.name,x.sha256]));
 const after=new Set(catalog.map(x=>x.name));
 return {added:catalog.filter(x=>!before.has(x.name)).map(x=>x.name),updated:catalog.filter(x=>before.has(x.name)&&before.get(x.name)!==x.sha256).map(x=>x.name),removed:prior.filter(x=>!after.has(x.name)).map(x=>x.name)};
}
function buildSkillLearning({slot,current,history,historyAvailable=false,catalogCount=null,catalog=null}){
 const now=slotTime(slot),rows=getRows(history,slot,current),today=dateKey(now),yesterday=dateKey(now-day);
 const currentRows=rows.filter(([t])=>dateKey(t)===today);
 const prior=rows.filter(([t])=>dateKey(t)===yesterday&&t<=now-day);
 const cur=skillStats(currentRows),prev=skillStats(prior);
 const before=tally(prior),after=tally(currentRows);
 const expected=Math.floor(((now+offset)%day)/period)+1;
 const comparable=historyAvailable&&after.cycles===expected&&before.cycles===expected;
 const inventory=validCatalog(catalog);
 // Compare with the last observed previous-day inventory, not a guessed
 // baseline. A missing file read invalidates the snapshot upstream.
 const baseline=historyAvailable?rows.filter(([t,m])=>dateKey(t)===yesterday&&validCatalog(m?.review?.skill_learning?.catalog)!==null).at(-1):null;
 const changes=catalogChanges(inventory,baseline?validCatalog(baseline[1].review.skill_learning.catalog):null);
 const proposed=historyAvailable?proposals(currentRows):[];
 return {version:1,date:today,backlog:require('./geo-net-backlog.cjs').buildBacklog({rows,now,historyAvailable}),history_available:historyAvailable,catalog_count:inventory?inventory.length:nat(catalogCount)?catalogCount:null,catalog:inventory,catalog_changes:changes,catalog_baseline_slot:baseline?new Date(baseline[0]).toISOString().replace('.000Z','Z'):null,expected_cycles:expected,current:after,previous:before,comparable,skill_usage:cur,previous_skill_usage:prev,proposals:proposed,policy:'review_only_no_external_install',inference_requests_added:0};
}
module.exports={SKILLS,createSkillTracker,skillVersion,refsFor,buildSkillLearning};

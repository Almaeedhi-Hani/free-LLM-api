'use strict';
// Observational comparison only. No inference, approval, skill writes or
// causal claims. A matching hash is not evidence of an approved activation.
const {skillVersion,SKILLS}=require('./geo-skill-learning.cjs');
const {kinds}=require('./geo-audit-outcomes.cjs');
const SLOT=10800000, locales=['ar','en','zh'], name='evidence-verification';
const topicRevisions=['claim-topic-source-v2','claim-topic-source-v3','claim-topic-source-v4'];
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const nat=(n,max=64)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
function slotMs(s){const t=Date.parse(s);return typeof s==='string'&&Number.isFinite(t)&&t%SLOT===0&&new Date(t).toISOString().replace('.000Z','Z')===s?t:NaN;}
function catalogProfile(c){
 if(!Array.isArray(c)||c.length!==SKILLS.length||new Set(c.map(x=>x?.name)).size!==SKILLS.length||c.some(x=>!SKILLS.includes(x?.name)||!hash(x.sha256)))return null;
 return {skill:c.find(x=>x.name===name).sha256,other:skillVersion(JSON.stringify(c.filter(x=>x.name!==name).map(x=>[x.name,x.sha256]).sort((a,b)=>a[0].localeCompare(b[0]))))};
}
function auditProfile(m){
 const p=catalogProfile(m?.review?.skill_learning?.catalog),r=m?.audit?.evidence_revision;
 const cap=m?.audit?.selection_cap??4,retry=m?.audit?.retry_revision;
 if(retry!==undefined&&retry!=='compact-partial-audit-v1')return null;
 if(!p||(r!==undefined&&!['claim-facet-retrieval-v1',...topicRevisions].includes(r))||![4,6].includes(cap)||cap===6&&!topicRevisions.includes(r))return null;
 // Retrieval revision AND allocation are confounders. Preserve historic
 // legacy/v1 fingerprints; each topic revision has separate 4/6-slot cohorts.
 const legacy=topicRevisions.includes(r)?skillVersion(JSON.stringify([p.other,r,cap])):r?skillVersion(JSON.stringify([p.other,r])):p.other;
 // Keep every previously stored fingerprint unchanged. A routing/retry
 // change is a confounder even if the model and skills are unchanged.
 const other=retry?skillVersion(JSON.stringify([legacy,retry])):legacy;
 return {...p,other,cap,revision:r??null,retry:retry??null};
}
function sample(m,slot){
 const a=m?.audit,q=a?.audit_quality,p=auditProfile(m);
 if(a?.request_budget!==undefined&&a.request_budget!==4)return null;
 if(!p||!['saved_skill_audit','saved_partial_audit'].includes(a?.status)||q?.version!==1||q.confirmed!==true||q.independent_verification!==false||!nat(q.selected,p.cap)||!q.selected||!nat(q.requests,4)||!q.requests||!nat(q.reviewed,p.cap)||!nat(q.search_requests,64)||a.selected!==q.selected||a.reviewed!==q.reviewed||a.requests!==q.requests||a.searchRequests!==q.search_requests)return null;
 const c=q.counts,b=q.by_locale;
 if(!kinds.every(k=>nat(c?.[k],p.cap)&&locales.every(l=>nat(b?.[l]?.[k],p.cap))&&locales.reduce((n,l)=>n+b[l][k],0)===c[k]))return null;
 if(kinds.reduce((n,k)=>n+c[k],0)!==q.selected||c.model_no_issue+c.saved_repair+c.model_uncertain+c.rewrite_not_saved!==q.reviewed||c.saved_repair!==a.repaired||c.model_uncertain+c.source_unavailable+c.no_verdict+c.rewrite_not_saved!==a.uncertain)return null;
 const attempts=(a.providerAttempts||[]).filter(x=>nat(x?.inference_requests,4)&&x.inference_requests>0);
 if(attempts.reduce((n,x)=>n+x.inference_requests,0)!==q.requests||attempts.some(x=>!['groq','gemini','openrouter'].includes(x.provider)||!['opencode_agent','direct_api'].includes(x.engine)||typeof x.model!=='string'||!/^[A-Za-z0-9_.:/-]{1,120}$/.test(x.model)))return null;
 // For OpenCode the named skill must actually be loaded with the expected
 // version on each charged attempt; direct API uses the local catalog.
 if(attempts.some(x=>x.engine==='opencode_agent'&&!x.skill_refs?.some(r=>r.name===name&&r.sha256===p.skill)))return null;
 const profile=JSON.stringify([...new Set(attempts.map(x=>[x.provider,x.model,x.engine].join('|')))].sort());
 return {slot,skill:p.skill,other:p.other,profile,selection_cap:p.cap,retrieval_revision:p.revision,...(p.retry?{retry_revision:p.retry}:{}),selected:q.selected,requests:q.requests,search:q.search_requests,counts:c,by_locale:b};
}
function identity(t){
 const c=t?.candidate;
 if(t?.version!==1||t.status!=='contract_passed_review_required'||c?.id!=='audit-evidence-verdict-v1'||c.skill!==name||c.contract_passed!==true||!hash(c.base_sha256)||!hash(c.candidate_sha256)||c.base_sha256===c.candidate_sha256)return null;
 return {id:c.id,base:c.base_sha256,candidate:c.candidate_sha256};
}
function aggregate(rows){
 const sums=Object.fromEntries(kinds.map(k=>[k,0])),langs=Object.fromEntries(locales.map(l=>[l,{selected:0,ready:0,resolved:0}]));
 let selected=0,requests=0,search=0;
 for(const r of rows){selected+=r.selected;requests+=r.requests;search+=r.search;for(const k of kinds)sums[k]+=r.counts[k];for(const l of locales){const b=r.by_locale[l],s=kinds.reduce((n,k)=>n+b[k],0);langs[l].selected+=s;langs[l].ready+=s-b.source_unavailable;langs[l].resolved+=b.model_no_issue+b.saved_repair;}}
 const ready=selected-sums.source_unavailable,resolved=sums.model_no_issue+sums.saved_repair;
 return {cycles:rows.length,slots:rows.map(r=>r.slot),selected,requests,search,ready,resolved,counts:sums,locales:langs,resolution_rate:ready?Math.round(resolved/ready*1000)/10:null,yield_per_request:requests?Math.round(resolved/requests*100)/100:null};
}
function compare(a,b){
 if(!a||!b||a.cycles<3||b.cycles<3||!a.ready||!b.ready||!locales.every(l=>a.locales[l].ready>0&&b.locales[l].ready>0))return {comparable:false,improved:false};
 // Same provider/model/engine set and unchanged other skills. Require
 // higher yield, no lower evidence-ready or resolution rate in any locale,
 // no greater model/search spend per cycle, and no worse unsaved rewrites.
 const improved=b.resolved*a.requests>a.resolved*b.requests&&b.resolved*a.ready>=a.resolved*b.ready&&b.requests*a.cycles<=a.requests*b.cycles&&b.search*a.cycles<=a.search*b.cycles&&b.counts.rewrite_not_saved*a.ready<=a.counts.rewrite_not_saved*b.ready&&locales.every(l=>{const x=a.locales[l],y=b.locales[l];return y.ready*x.selected>=x.ready*y.selected&&y.resolved*x.ready>=x.resolved*y.ready});
 return {comparable:true,improved};
}
// Carry only validated bounded sample facts in the existing append-only
// receipt. The first multilingual qualifying cohort is frozen permanently
// across rolling windows; no historical text is executable.
function validStoredSample(r,p,now){
 const cap=r?.selection_cap??4,revision=r?.retrieval_revision??null;
 if(r?.retry_revision!==undefined&&r.retry_revision!=='compact-partial-audit-v1')return false;
 if(![4,6].includes(cap)||![null,'claim-facet-retrieval-v1',...topicRevisions].includes(revision)||cap===6&&!topicRevisions.includes(revision))return false;
 if(!r||!Number.isFinite(slotMs(r.slot))||slotMs(r.slot)>=now||![p.base,p.candidate].includes(r.skill)||!hash(r.other)||typeof r.profile!=='string'||r.profile.length>1024||!nat(r.selected,cap)||!r.selected||!nat(r.requests,4)||!r.requests||!nat(r.search,64))return false;
 const c=r.counts,b=r.by_locale;
 return kinds.every(k=>nat(c?.[k],cap)&&locales.every(l=>nat(b?.[l]?.[k],cap))&&locales.reduce((n,l)=>n+b[l][k],0)===c[k])&&kinds.reduce((n,k)=>n+c[k],0)===r.selected;
}
const readyCohort=a=>a.cycles>=3&&locales.every(l=>a.locales[l].ready>0);
function priorLedger(all,now){
 for(const [,m] of all.slice(0,-1).reverse()){
  const e=m?.review?.skill_learning?.audit_experiment?.ledger;
  const p=e?.proposal;
  if(e?.version!==1||p?.id!=='audit-evidence-verdict-v1'||!hash(p.base)||!hash(p.candidate)||p.base===p.candidate||!Array.isArray(e.samples)||e.samples.length>8||!e.samples.every(r=>validStoredSample(r,p,now))||new Set(e.samples.map(r=>r.slot)).size!==e.samples.length)continue;
  const frozen=e.frozen;
  if(frozen!==null&&(!Array.isArray(frozen)||frozen.length<3||frozen.length>4||new Set(frozen).size!==frozen.length||!frozen.every(x=>e.samples.some(r=>r.slot===x&&r.skill===p.base))))continue;
  if(frozen){const group=e.samples.filter(r=>frozen.includes(r.slot));if(!readyCohort(aggregate(group))||new Set(group.map(r=>r.other+'|'+r.profile)).size!==1)continue;}
  return e;
 }
 return null;
}
function buildAuditExperiment({slot,current,history,historyAvailable,persistedLedgerRow}){
 const result={version:1,status:'awaiting_candidate',baseline:null,after:null,comparable:false,improved:false,causal_proof:false,approval_granted:false,added_inference_requests:0};
 const now=slotMs(slot);if(!historyAvailable||!Number.isFinite(now))return {...result,status:'history_unavailable'};
 const rows=new Map();
 for(const r of Array.isArray(history)&&history.length<32?history:[]){const t=slotMs(r?.entity_id),at=Date.parse(r?.created_at);if(t<now&&now-t<=16*SLOT&&at>=t&&at<t+SLOT&&!rows.has(t))rows.set(t,r.metadata);}
 rows.set(now,current);
 const all=[...rows].sort((a,b)=>a[0]-b[0]);
 const persistedTime=slotMs(persistedLedgerRow?.entity_id),persistedAt=Date.parse(persistedLedgerRow?.created_at);
 const persisted=Number.isFinite(persistedTime)&&persistedTime<now&&persistedAt>=persistedTime&&persistedAt<persistedTime+SLOT?[ [persistedTime,persistedLedgerRow.metadata],...all ]:all;
 const previous=priorLedger(persisted,now);
 const detected=all.slice().reverse().map(([,m])=>identity(m?.review?.skill_learning?.improvement_trial)).find(Boolean);
 const proposal=previous?.proposal||detected;
 if(!proposal)return result;
 const p=auditProfile(current);
 const same=detected&&detected.base===proposal.base&&detected.candidate===proposal.candidate;
 if(previous&&detected&&!same)return {...result,status:'candidate_changed_review_required',ledger:previous};
 if(!p||![proposal.base,proposal.candidate].includes(p.skill))return {...result,status:'version_unavailable',ledger:previous};
 const samples=new Map((previous?.samples||[]).map(r=>[r.slot,r]));
 for(const [t,m] of all){const v=sample(m,new Date(t).toISOString().replace('.000Z','Z'));if(v&&[proposal.base,proposal.candidate].includes(v.skill)&&!samples.has(v.slot))samples.set(v.slot,v);}
 const sorted=[...samples.values()].sort((a,b)=>slotMs(a.slot)-slotMs(b.slot));
 let frozen=previous?.frozen||null;
 let bases=frozen?sorted.filter(s=>frozen.includes(s.slot)):sorted.filter(s=>s.skill===proposal.base&&s.other===p.other);
 const firstAfter=sorted.find(s=>s.skill===proposal.candidate);
 if(!frozen){
  if(firstAfter)bases=bases.filter(s=>slotMs(s.slot)<slotMs(firstAfter.slot));
  const profile=bases.at(-1)?.profile;
  bases=bases.filter(s=>s.profile===profile).slice(-4);
  if(readyCohort(aggregate(bases)))frozen=bases.map(s=>s.slot);
 }
 const reference=bases[0],profile=reference?.profile||null;
 const after=reference?sorted.filter(s=>s.skill===proposal.candidate&&s.other===reference.other&&s.profile===profile&&slotMs(s.slot)>slotMs(bases.at(-1).slot)).slice(0,4):[];
 const baseline=aggregate(bases),trial=aggregate(after),c=p.skill===proposal.candidate&&reference?.other===p.other?compare(baseline,trial):{comparable:false,improved:false};
 const candidateReceipt=all.slice().reverse().map(([,m])=>m?.review?.skill_learning?.improvement_trial).find(t=>{const id=identity(t);return id?.base===proposal.base&&id?.candidate===proposal.candidate;});
 const ledger={version:1,proposal,frozen,samples:[...bases,...after],candidate_receipt:candidateReceipt||previous?.candidate_receipt||null};
 const contextChanged=!!frozen&&reference?.other!==p.other;
 const status=contextChanged?'context_changed_review_required':p.skill===proposal.base?(after.length?'base_restored_review_required':frozen?'baseline_ready_review_required':'collecting_baseline'):(c.comparable?(c.improved?'observed_improvement_review_required':'no_improvement_review_required'):'collecting_after');
 // Rollback is an explicit human-reviewed repository operation, not an
 // autonomous write. A failed comparison cannot authorize adoption.
 const recommendation=contextChanged?'review_retrieval_context':p.skill===proposal.base?(after.length?'review_restored_baseline':frozen?'request_human_trial_approval':'collect_baseline'):c.comparable?(c.improved?'request_human_adoption_review':'request_revert_to_base_hash'):'continue_bounded_observation';
 return {...result,...c,proposal,profile,baseline,after:trial,ledger,baseline_frozen:!!frozen,recommendation,status,rollback_sha256:proposal.base};
}
module.exports={buildAuditExperiment,compare,sample,catalogProfile};

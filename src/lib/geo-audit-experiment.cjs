'use strict';
// Observational comparison only. No inference, approval, skill writes or
// causal claims. A matching hash is not evidence of an approved activation.
const {skillVersion,SKILLS}=require('./geo-skill-learning.cjs');
const {kinds}=require('./geo-audit-outcomes.cjs');
const SLOT=10800000, locales=['ar','en','zh'], name='evidence-verification';
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const nat=(n,max=64)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
function slotMs(s){const t=Date.parse(s);return typeof s==='string'&&Number.isFinite(t)&&t%SLOT===0&&new Date(t).toISOString().replace('.000Z','Z')===s?t:NaN;}
function catalogProfile(c){
 if(!Array.isArray(c)||c.length!==SKILLS.length||new Set(c.map(x=>x?.name)).size!==SKILLS.length||c.some(x=>!SKILLS.includes(x?.name)||!hash(x.sha256)))return null;
 return {skill:c.find(x=>x.name===name).sha256,other:skillVersion(JSON.stringify(c.filter(x=>x.name!==name).map(x=>[x.name,x.sha256]).sort((a,b)=>a[0].localeCompare(b[0]))))};
}
function sample(m,slot){
 const a=m?.audit,q=a?.audit_quality,p=catalogProfile(m?.review?.skill_learning?.catalog);
 if(!p||!['saved_skill_audit','saved_partial_audit'].includes(a?.status)||q?.version!==1||q.confirmed!==true||q.independent_verification!==false||!nat(q.selected,4)||!q.selected||!nat(q.requests,4)||!q.requests||!nat(q.reviewed,4)||!nat(q.search_requests,64)||a.selected!==q.selected||a.reviewed!==q.reviewed||a.requests!==q.requests||a.searchRequests!==q.search_requests)return null;
 const c=q.counts,b=q.by_locale;
 if(!kinds.every(k=>nat(c?.[k],4)&&locales.every(l=>nat(b?.[l]?.[k],4))&&locales.reduce((n,l)=>n+b[l][k],0)===c[k]))return null;
 if(kinds.reduce((n,k)=>n+c[k],0)!==q.selected||c.model_no_issue+c.saved_repair+c.model_uncertain+c.rewrite_not_saved!==q.reviewed||c.saved_repair!==a.repaired||c.model_uncertain+c.source_unavailable+c.no_verdict+c.rewrite_not_saved!==a.uncertain)return null;
 const attempts=(a.providerAttempts||[]).filter(x=>nat(x?.inference_requests,4)&&x.inference_requests>0);
 if(attempts.reduce((n,x)=>n+x.inference_requests,0)!==q.requests||attempts.some(x=>!['groq','gemini','openrouter'].includes(x.provider)||!['opencode_agent','direct_api'].includes(x.engine)||typeof x.model!=='string'||!/^[A-Za-z0-9_.:/-]{1,120}$/.test(x.model)))return null;
 // For OpenCode the named skill must actually be loaded with the expected
 // version on each charged attempt; direct API uses the local catalog.
 if(attempts.some(x=>x.engine==='opencode_agent'&&!x.skill_refs?.some(r=>r.name===name&&r.sha256===p.skill)))return null;
 const profile=JSON.stringify([...new Set(attempts.map(x=>[x.provider,x.model,x.engine].join('|')))].sort());
 return {slot,skill:p.skill,other:p.other,profile,selected:q.selected,requests:q.requests,search:q.search_requests,counts:c,by_locale:b};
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
function buildAuditExperiment({slot,current,history,historyAvailable}){
 const result={version:1,status:'awaiting_candidate',baseline:null,after:null,comparable:false,improved:false,causal_proof:false,approval_granted:false,added_inference_requests:0};
 const now=slotMs(slot);if(!historyAvailable||!Number.isFinite(now))return {...result,status:'history_unavailable'};
 const rows=new Map();
 for(const r of Array.isArray(history)&&history.length<32?history:[]){const t=slotMs(r?.entity_id),at=Date.parse(r?.created_at);if(t<now&&now-t<=16*SLOT&&at>=t&&at<t+SLOT&&!rows.has(t))rows.set(t,r.metadata);}
 rows.set(now,current);
 const all=[...rows].sort((a,b)=>a[0]-b[0]);
 const proposal=all.slice().reverse().map(([,m])=>identity(m?.review?.skill_learning?.improvement_trial)).find(Boolean);
 if(!proposal)return result;
 const samples=all.map(([t,m])=>sample(m,new Date(t).toISOString().replace('.000Z','Z'))).filter(Boolean);
 const p=catalogProfile(current?.review?.skill_learning?.catalog);
 if(!p||![proposal.base,proposal.candidate].includes(p.skill))return {...result,status:'version_unavailable'};
 const after=samples.filter(s=>s.skill===proposal.candidate&&s.other===p.other), firstAfter=after[0];
 const base=samples.filter(s=>s.skill===proposal.base&&s.other===p.other&&(!firstAfter||slotMs(s.slot)<slotMs(firstAfter.slot)));
 const profile=firstAfter?.profile||base.at(-1)?.profile;
 const baseline=aggregate(base.filter(s=>s.profile===profile).slice(-4));
 const trial=aggregate(after.filter(s=>s.profile===profile).slice(0,4));
 const c=compare(baseline,trial);
 return {...result,...c,proposal,profile:profile||null,baseline,after:trial,status:p.skill===proposal.base?(baseline.cycles>=3&&locales.every(l=>baseline.locales[l].ready>0)?'baseline_ready_review_required':'collecting_baseline'):(c.comparable?(c.improved?'observed_improvement_review_required':'no_improvement_review_required'):'collecting_after')};
}
module.exports={buildAuditExperiment,compare,sample,catalogProfile};

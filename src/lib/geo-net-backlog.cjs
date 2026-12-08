'use strict';
// Existing canonical worker receipts only. A smaller queue is not necessarily
// a saved repair: arrivals, withdrawals, revisions and cooldown can change it.
// No inference, publication, deletion, new jobs, or changes to provider budgets.
const SLOT=10800000,DAY=8*SLOT;
const nat=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
const iso=ms=>new Date(ms).toISOString().replace('.000Z','Z');
function inventory(m,task){
 if(task==='translation'){
  const t=m?.review?.translation;
  return t?.storageConfirmed===true&&nat(t.remainingMissing)?t.remainingMissing:null;
 }
 const a=m?.audit;
 if(!['saved_skill_audit','saved_partial_audit','nothing_due'].includes(a?.status)||!nat(a.remaining)||!nat(a.readyRemaining)||!nat(a.cooldownRemaining)||a.readyRemaining+a.cooldownRemaining!==a.remaining)return null;
 return a.remaining;
}
function outcome(m,task){
 if(task==='translation'){
  const t=m?.review?.translation;
  if(t?.storageConfirmed!==true||![t.created,t.updated,t.selected].every(nat)||t.created+t.updated>t.selected)return null;
  return {resolved:t.created+t.updated,repairs:null};
 }
 const a=m?.audit,q=a?.audit_quality,c=q?.counts;
 if(a?.status==='nothing_due'&&a.selected===0&&a.reviewed===0&&a.repaired===0&&a.requests===0)return {resolved:0,repairs:0};
 if(!['saved_skill_audit','saved_partial_audit'].includes(a?.status)||q?.confirmed!==true||q.version!==1||!nat(c?.model_no_issue)||!nat(c?.saved_repair)||c.saved_repair!==a.repaired||!nat(a.reviewed)||c.model_no_issue+c.saved_repair>a.reviewed)return null;
 return {resolved:c.model_no_issue+c.saved_repair,repairs:c.saved_repair};
}
function calls(m,task){
 const t=task==='translation'?m?.review?.translation:m?.audit;
 if(!t||t.status===task+'_unavailable'||!nat(t.requests))return null;
 if(t.requests<=4)return t.requests;
 // Only the explicitly transferred, confirmed idle-review allocation
 // authorizes more than four translation calls. Never infer extra quota.
 const d=m?.review?.skill_learning?.drain_allocation;
 return task==='translation'&&t.storageConfirmed===true&&t.request_budget===7&&t.drain_selection_cap===12&&d?.version===1&&d.active===true&&d.review_reallocated===3&&d.translation_cap===7&&d.audit_cap===4&&d.central_cap===11&&t.requests<=7?t.requests:null;
}
function windowStats(rows,now,span,task){
 const start=rows.get(now-span),end=rows.get(now);
 const first=inventory(start,task),last=inventory(end,task),expected=span/SLOT;
 let observed=0,knownCalls=0,requests=0,knownOutcomes=0,resolved=0,repairs=0;
 for(let t=now-span+SLOT;t<=now;t+=SLOT){
  if(!rows.has(t))continue;
  observed++;
  const m=rows.get(t),r=calls(m,task),o=outcome(m,task);
  if(r!==null){requests+=r;knownCalls++;}
  if(o){resolved+=o.resolved;repairs+=o.repairs||0;knownOutcomes++;}
 }
 const net=first!==null&&last!==null?last-first:null;
 const complete=observed===expected&&knownCalls===expected&&knownOutcomes===expected;
 return {from:iso(now-span),to:iso(now),opening:first,closing:last,net_change:net,expected_cycles:expected,observed_cycles:observed,request_samples:knownCalls,outcome_samples:knownOutcomes,requests:knownCalls===expected?requests:null,resolved:knownOutcomes===expected?resolved:null,repairs:task==='audit'&&knownOutcomes===expected?repairs:null,resolved_per_request:complete&&requests>0?Math.round(resolved/requests*100)/100:null,complete,direction:net===null?'unknown':net>0?'growing':net<0?'shrinking':'unchanged'};
}
function buildBacklog({rows,now,historyAvailable}){
 if(!historyAvailable||!Number.isFinite(now)||now%SLOT!==0||!Array.isArray(rows))return {version:1,status:'history_unavailable'};
 const map=new Map(rows.filter(r=>Array.isArray(r)&&Number.isFinite(r[0])&&r[0]%SLOT===0&&r[0]<=now&&r[0]>=now-DAY));
 const result={version:1,status:'observed',causal_proof:false,added_inference_requests:0};
 for(const task of ['translation','audit'])result[task]={last_cycle:windowStats(map,now,SLOT,task),last_24h:windowStats(map,now,DAY,task)};
 return result;
}
module.exports={buildBacklog,inventory,outcome};

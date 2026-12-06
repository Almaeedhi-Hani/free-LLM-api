'use strict';
// Carry an exclusive-use attestation across Pacific midnight ONLY within
// the original verified evidence lifetime. Do not invent provider evidence,
// reset baseline usage to zero, extend verified_at/expires_at, or enable rows.
const {pacificDay}=require('./geo-gemini-quota-policy.cjs');
const PROJECT='gen-lang-client-0708117494',MODEL='gemini-3.5-flash-lite';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
function rollover(row,now){
 const day=pacificDay(now),old=pacificDay(now-86400000),verified=Date.parse(row?.verified_at),expires=Date.parse(row?.expires_at),baseline=Date.parse(row?.baseline_at);
 if(!row||row.project_id!==PROJECT||row.quota_group!=='clfree-flash-lite-canary'||JSON.stringify(row.models)!==JSON.stringify([MODEL])||row.enabled!==true||row.free_verified!==true||row.exclusive_usage_verified!==true||!Number.isFinite(verified)||!Number.isFinite(expires)||now<verified||now>=expires||expires>verified+86400000||!nat(row.baseline_requests)||!Number.isFinite(baseline)||baseline>now||pacificDay(baseline)!==row.baseline_day)return {status:'evidence_unavailable'};
 if(row.baseline_day===day)return {status:'current_day',expires_at:row.expires_at};
 if(row.baseline_day!==old)return {status:'evidence_unavailable'};
 // Conservatively retain prior baseline, wait for first-minute hold, and
 // let existing atomic reservation query count every new-day reservation.
 return {status:'rollover_required',patch:{baseline_day:day,baseline_at:new Date(now).toISOString()},expires_at:row.expires_at};
}
async function reconcile({read,now}){
 try{
  const rows=await read('geo_gemini_quota_groups?select=project_id,quota_group,models,enabled,free_verified,exclusive_usage_verified,verified_at,expires_at,baseline_day,baseline_requests,baseline_at&project_id=eq.'+PROJECT+'&limit=100');
  if(!Array.isArray(rows)||rows.length!==1)return {status:'scope_unverified'};
  const row=rows[0],p=rollover(row,now);
  if(p.status!=='rollover_required')return p;
  const where=new URLSearchParams({project_id:'eq.'+PROJECT,quota_group:'eq.'+row.quota_group,verified_at:'eq.'+row.verified_at,expires_at:'eq.'+row.expires_at,baseline_day:'eq.'+row.baseline_day,baseline_at:'eq.'+row.baseline_at,baseline_requests:'eq.'+row.baseline_requests,models:'eq.{'+MODEL+'}',enabled:'eq.true',free_verified:'eq.true',exclusive_usage_verified:'eq.true',select:'baseline_day,baseline_at,baseline_requests,expires_at'});
  const saved=await read('geo_gemini_quota_groups?'+where.toString(),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(p.patch)});
  if(!Array.isArray(saved)||saved.length!==1||saved[0].baseline_day!==p.patch.baseline_day||Date.parse(saved[0].baseline_at)!==Date.parse(p.patch.baseline_at)||saved[0].baseline_requests!==row.baseline_requests||Date.parse(saved[0].expires_at)!==Date.parse(row.expires_at))return {status:'rollover_unconfirmed'};
  return {status:'rolled_within_existing_evidence',expires_at:row.expires_at};
 }catch{return {status:'storage_unavailable'};}
}
module.exports={rollover,reconcile};

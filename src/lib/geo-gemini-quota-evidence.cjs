'use strict';
// Owner-provided AI Studio dashboard, 2026-12-04. These are historical
// observations of configured limits, NOT live balances or authorization.
// Do not reuse the preview identifier as proof of the stable model's quota.
const observed=Object.freeze({
 observed_on:'2026-12-04',source:'owner_ai_studio_rate_limits_28d',
 tier:'free',reset_timezone:'America/Los_Angeles',
 models:Object.freeze([
  {id:'gemini-3.1-flash-lite',rpm:15,tpm:250000,rpd:500,peak_rpd:59,task:'translation_audit'},
  {id:'gemini-3.5-flash-lite',rpm:15,tpm:250000,rpd:500,peak_rpd:63,task:'translation_audit'},
  {id:'gemini-3.8-flash',rpm:5,tpm:250000,rpd:20,peak_rpd:26,task:'research_candidate'},
  {id:'gemini-4-hydrogen',rpm:5,tpm:250000,rpd:20,peak_rpd:0,task:'research_candidate'},
  {id:'gemini-2.5-flash-lite',rpm:10,tpm:250000,rpd:20,peak_rpd:0,task:'fallback_candidate'}
 ].map(Object.freeze))
});
function ceiling(model){return {rpm:Math.floor(model.rpm*.8),tpm:Math.floor(model.tpm*.8),rpd:Math.floor(model.rpd*.8)};}
function pacificDay(now=new Date()){
 return new Intl.DateTimeFormat('en-CA',{timeZone:observed.reset_timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
// Read only: verify that the configured credential can access the exact
// model metadata. This proves neither the owning project nor free balance.
async function inspectGemini({env=process.env,fetchFn=fetch}={}){
 const key=typeof env.GEMINI_API_KEY==='string'?env.GEMINI_API_KEY.trim():'';
 if(!key)return {status:'not_configured',inference_requests:0,authorized:false,models:[]};
 const rows=[];
 for(const m of observed.models.slice(0,2)){
  try{
   const res=await fetchFn('https://generativelanguage.googleapis.com/v1beta/models/'+m.id,{method:'GET',headers:{'x-goog-api-key':key,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
   if(!res.ok){rows.push({id:m.id,status:'http_'+res.status});continue;}
   const data=await res.json();
   const available=data?.name==='models/'+m.id&&Array.isArray(data.supportedGenerationMethods)&&data.supportedGenerationMethods.includes('generateContent');
   rows.push({id:m.id,status:available?'metadata_confirmed':'metadata_unconfirmed',owner_observed_limits:{rpm:m.rpm,tpm:m.tpm,rpd:m.rpd},policy_ceiling:ceiling(m)});
  }catch{rows.push({id:m.id,status:'metadata_unavailable'});}
 }
 return {status:rows.every(r=>r.status==='metadata_confirmed')?'metadata_confirmed':'partial_or_unavailable',inference_requests:0,authorized:false,free_tier_evidence:'owner_snapshot_only',balance_evidence:'unknown',models:rows};
}
module.exports={observed,ceiling,pacificDay,inspectGemini};

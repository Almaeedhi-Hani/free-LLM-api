'use strict';
// Observe existing provider calls only. Never probe, infer an account cap from
// request counts, log prompt text, report credentials or increase usage.
const PROVIDERS=Object.freeze(['exa','tavily','parallel','firecrawl','groq','gemini','nvidia','openrouter']);
const ROOT='https://free-llm-api-1-didl.onrender.com';
const MAX=1_000_000_000;
const {createHmac,randomUUID}=require('node:crypto');
const {knownGeminiModel}=require('./geo-gemini-quota-policy.cjs');
function integer(value,max=MAX){
 if(typeof value!=='string'&&typeof value!=='number')return null;
 const s=String(value).trim();
 if(!/^(0|[1-9]\d{0,11})$/.test(s))return null;
 const n=Number(s);return Number.isSafeInteger(n)&&n<=max?n:null;
}
function header(response,name){
 try{
  const h=response?.headers;
  if(typeof h?.get==='function')return h.get(name)||null;
  if(h&&typeof h==='object'){
   const key=Object.keys(h).find(k=>k.toLowerCase()===name.toLowerCase());
   return key?String(h[key]):null;
  }
 }catch{}
 return null;
}
function getNumber(response,names){
 for(const name of names){
  const value=integer(header(response,name));
  if(value!==null)return value;
 }
 return null;
}
function duration(value){
 if(typeof value!=='string'||value.length>55)return null;
 if(/^\d+(?:\.\d+)?$/.test(value))return Math.min(604800,Math.ceil(Number(value)));
 let sum=0,pos=0;
 for(const m of value.matchAll(/(\d+(?:\.\d+)?)(d|h|m|s)/gi)){
  if(m.index!==pos)return null;
  sum+=Number(m[1])*({d:86400,h:3600,m:60,s:1}[m[2].toLowerCase()]);
  pos+=m[0].length;
 }
 return pos===value.length&&pos>0&&Number.isFinite(sum)?Math.min(604800,Math.ceil(sum)):null;
}
function retrySeconds(response,now=Date.now()){
 const value=header(response,'retry-after');
 if(!value)return null;
 const secs=duration(value.trim());
 if(secs!==null)return secs;
 const at=Date.parse(value);
 return Number.isFinite(at)?Math.min(604800,Math.max(0,Math.ceil((at-now)/1000))):null;
}
function tokens(provider,payload){
 if(!payload||typeof payload!=='object')return null;
 const usage=provider==='gemini'?(payload.usageMetadata??payload.usage):payload.usage;
 const n=integer(usage?.totalTokenCount??usage?.total_tokens);
 if(n!==null)return n;
 const first=integer(usage?.promptTokenCount??usage?.prompt_tokens??usage?.input_tokens);
 const second=integer(usage?.candidatesTokenCount??usage?.completion_tokens??usage?.output_tokens);
 return first!==null&&second!==null&&first+second<=MAX?first+second:null;
}
function makeObservation(provider,response,payload=null,now=new Date(),context={}){
 if(!PROVIDERS.includes(provider))throw Error('Invalid provider');
 const status=integer(response?.status,599)??0;
 const observedAt=now instanceof Date&&Number.isFinite(now.getTime())?now.toISOString():new Date().toISOString();
 // Groq documents x-ratelimit-limit-requests as requests/day and
 // x-ratelimit-limit-tokens as tokens/MINUTE. Never mix these scopes.
 const groq=provider==='groq';
 const dayLimit=getNumber(response,[
  'x-ratelimit-limit-day','x-daily-request-limit',
  ...(groq?['x-ratelimit-limit-requests']:[])
 ]);
 const dayRemaining=getNumber(response,[
  'x-ratelimit-remaining-day','x-daily-requests-remaining',
  ...(groq?['x-ratelimit-remaining-requests']:[])
 ]);
 const rawLimit=getNumber(response,['ratelimit-limit','x-ratelimit-limit']);
 const rawRemaining=getNumber(response,['ratelimit-remaining','x-ratelimit-remaining']);
 const retry=retrySeconds(response,now.getTime());
 const reset=groq?duration(header(response,'x-ratelimit-reset-requests')):null;
 const minuteLimit=groq?getNumber(response,['x-ratelimit-limit-tokens']):null;
 const minuteRemaining=groq?getNumber(response,['x-ratelimit-remaining-tokens']):null;
 const minuteReset=groq?duration(header(response,'x-ratelimit-reset-tokens')):null;
 return {
  provider,http_status:status,observed_at:observedAt,requests:1,
  tokens_used:tokens(provider,payload),
  ...(provider==='gemini'?{
   requested_model:knownGeminiModel(context.model),
   actual_model:knownGeminiModel(payload?.modelVersion??payload?.model),
   transport:['opencode_agent','direct_api'].includes(context.transport)?context.transport:null,
   input_tokens:integer(payload?.usageMetadata?.promptTokenCount??payload?.usage?.prompt_tokens??payload?.usage?.input_tokens)
  }:{}),
  daily_request_limit:dayLimit!==null&&dayLimit>0?dayLimit:null,
  daily_requests_remaining:dayLimit!==null&&dayRemaining!==null&&dayRemaining<=dayLimit?dayRemaining:null,
  daily_reset_seconds:reset,rate_window:'day',
  other_rate_limit:rawLimit,other_rate_remaining:rawRemaining,
  other_rate_window:'unspecified',
  retry_after_seconds:retry,
  minute_token_limit:minuteLimit!==null&&minuteLimit>0?minuteLimit:null,
  minute_tokens_remaining:minuteLimit!==null&&minuteLimit>0&&minuteRemaining!==null&&minuteRemaining<=minuteLimit?minuteRemaining:null,
  minute_token_reset_seconds:minuteReset!==null&&minuteReset<=60?minuteReset:null
 };
}
// Groq's explicit RPD headers describe a provider window, not a UTC
// calendar date. A recent observed remaining count is a conservative
// lower estimate after subtracting EVERY later recorded attempt. Never
// replenish on an assumed reset, estimate a new ceiling, or carry an
// observation for more than 24 hours. Other providers keep their original
// calendar-day evidence requirement until their window is documented.
function observedDailyBudget(provider,entries,now=Date.now()){
 const today=new Date(now).toISOString().slice(0,10);
 const latestIndex=entries.findIndex(x=>{
  const at=Date.parse(x.created_at),m=x.metadata;
  return Number.isFinite(at)&&at<=now&&(provider==='groq'?now-at<86400000:new Date(at).toISOString().slice(0,10)===today)&&
   Number.isSafeInteger(m?.daily_request_limit)&&m.daily_request_limit>0&&m.daily_request_limit<=MAX&&
   Number.isSafeInteger(m?.daily_requests_remaining)&&m.daily_requests_remaining>=0&&m.daily_requests_remaining<=m.daily_request_limit;
 });
 if(latestIndex<0)return null;
 const row=entries[latestIndex],m=row.metadata;
 const subsequent=entries.slice(0,latestIndex).length;
 return {ceiling:m.daily_request_limit,remaining:Math.max(0,m.daily_requests_remaining-subsequent),
  observed_at:row.created_at,reset_seconds:m.daily_reset_seconds,basis:subsequent||String(row.created_at).slice(0,10)!==today?'conservative_observed_lower_bound':'explicit_header'};
}
function reporterUrl(env=process.env){
 if(!env?.GEO_API_KEY||typeof env.GEO_API_KEY!=='string')return null;
 const candidate=env.GEO_API_URL||ROOT;
 try{
  const u=new URL(candidate);
  if(u.origin!==ROOT||u.username||u.password)return null;
  return ROOT+'/api/geo/provider-usage';
 }catch{return null}
}
async function saveObservation(observation,{env=process.env,fetchFn=fetch}={}){
 const url=reporterUrl(env);
 if(!url||!observation||!PROVIDERS.includes(observation.provider))return false;
 try{
  const res=await fetchFn(url,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),
   headers:{'content-type':'application/json','x-geo-api-key':env.GEO_API_KEY},
   body:JSON.stringify({observation,run_id:/^\d{1,18}$/.test(String(env.GITHUB_RUN_ID||''))?
    String(env.GITHUB_RUN_ID):null})
  });
  return res.status===200;
 }catch{return false}
}
// This is a pacing heuristic based only on a recent explicit TPM header,
// never an account entitlement, a token estimate, or a substitute for RPD.
function tokenWindowHold(window,now=Date.now(),minTokens=4000){
 const at=Date.parse(window?.observed_at),limit=window?.limit,remaining=window?.remaining,reset=window?.reset_seconds;
 if(!Number.isFinite(at)||at>now||now-at>=60000||!Number.isSafeInteger(limit)||limit<=0||!Number.isSafeInteger(remaining)||remaining<0||remaining>limit||!Number.isSafeInteger(reset)||reset<0||reset>60)return null;
 const threshold=Math.min(Math.max(1,Math.floor(limit/2)),Math.max(1,Math.floor(minTokens)||4000));
 const until=at+reset*1000;
 return remaining<threshold&&until>now?new Date(until).toISOString():null;
}
// Count requests are metadata calls, not generation, and are audited separately.
async function saveGeminiCount({model,transport,status,inputTokens=null,env=process.env,fetchFn=fetch}={}){
 const url=reporterUrl(env);
 if(!url||!['gemini-3.1-flash-lite','gemini-3.5-flash-lite'].includes(model)||!['direct_api','opencode_agent'].includes(transport))return false;
 try{
  const r=await fetchFn(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),
   headers:{'content-type':'application/json','x-geo-api-key':env.GEO_API_KEY},
   body:JSON.stringify({operation:'observe_gemini_count',model,transport,http_status:integer(status,599)??0,input_tokens:integer(inputTokens,250000)})});
  return r.status===200;
 }catch{return false}
}
// Input budget comes from the native provider countTokens integration.
async function reserveGemini({model,transport,inputTokens,env=process.env,fetchFn=fetch,attemptId=randomUUID()}={}){
 if(env.GEO_GEMINI_ATOMIC_QUOTA_ENABLED!=='true')return {allowed:false,reason:'atomic_quota_disabled'};
 const url=reporterUrl(env),key=env.GEMINI_API_KEY?.trim();
 if(!url||!key)return {allowed:false,reason:'monitor_unconfigured'};
 if(knownGeminiModel(model)!==model||!['opencode_agent','direct_api'].includes(transport)||!Number.isSafeInteger(inputTokens)||inputTokens<=0||inputTokens>250000)return {allowed:false,reason:'invalid_reservation'};
 try{
  const r=await fetchFn(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
   headers:{'content-type':'application/json','x-geo-api-key':env.GEO_API_KEY},
   body:JSON.stringify({operation:'reserve_gemini',model,transport,input_tokens:inputTokens,attempt_id:attemptId,key_binding:createHmac('sha256',env.GEO_API_KEY).update(key).digest('hex')})});
  if(!r.ok)return {allowed:false,reason:'quota_storage_unavailable'};
  const d=await r.json();
  if(d?.allowed===true&&d.attempt_id===attemptId)return {allowed:true,attemptId};
  const reasons=['atomic_quota_disabled','free_project_unverified','credential_mismatch','credential_binding_invalid','invalid_reservation','quota_storage_unavailable','quota_scope_unverified','quota_evidence_unavailable','attempt_already_reserved','baseline_minute_hold','daily_reset_hold','reserve_protected_rpd','reserve_protected_rpm','reserve_protected_tpm'];
  return {allowed:false,reason:reasons.includes(d?.reason)?d.reason:'quota_reservation_unverified'};
 }catch{return {allowed:false,reason:'quota_storage_unavailable'}}
}
async function preflight(provider,{env=process.env,fetchFn=fetch,strict=false,paceGroq=false,minTokens=4000}={}){
 if(!PROVIDERS.includes(provider))return {blocked:true,reason:'invalid_provider'};
 const url=reporterUrl(env);
 if(!url)return {blocked:strict,reason:'monitor_unconfigured'};
 try{
  const res=await fetchFn(url+'?provider='+provider,{
   method:'GET',redirect:'error',signal:AbortSignal.timeout(3500),
   headers:{'x-geo-api-key':env.GEO_API_KEY}
  });
  if(!res.ok)return {blocked:strict,reason:'monitor_unavailable'};
  const data=await res.json();
  if(data?.provider!==provider||typeof data?.blocked!=='boolean')
   return {blocked:strict,reason:'monitor_unverified'};
  if(strict&&!data.blocked){
   const limit=data.confirmed_daily_limit,remaining=data.confirmed_daily_remaining;
   if(data.reason!=='none'||data.day_limit_evidence!=='explicit_provider_response_header'||data.history_may_be_truncated!==false||!Number.isSafeInteger(limit)||limit<=0||!Number.isSafeInteger(remaining)||remaining>limit||remaining-1<Math.ceil(limit*.20))return {blocked:true,reason:'verified_daily_budget_missing'};
  }
  if(data.blocked)return {blocked:true,reason:data.reason||'unknown',blocked_until:data.blocked_until||null};
  const until=provider==='groq'&&paceGroq?tokenWindowHold(data.minute_token_window,Date.now(),minTokens):null;
  if(until)return {blocked:true,reason:'rate_limit_backoff',blocked_until:until,scope:'observed_tpm_pacing'};
  return {blocked:false,reason:data.reason||'unknown'};
 }catch{return {blocked:strict,reason:'monitor_unavailable'}}
}
module.exports={PROVIDERS,ROOT,integer,duration,retrySeconds,tokens,makeObservation,
 observedDailyBudget,reporterUrl,saveObservation,preflight,tokenWindowHold,reserveGemini,saveGeminiCount};

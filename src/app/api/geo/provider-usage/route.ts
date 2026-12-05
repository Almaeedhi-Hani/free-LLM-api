import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseCredentials } from "@/lib/storage-mode";
import { logAudit } from "@/lib/geo-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROVIDERS = new Set(["exa","tavily","parallel","firecrawl","groq","gemini","nvidia","openrouter"]);
const {observedDailyBudget}=require("@/lib/provider-usage-observer.cjs") as {observedDailyBudget:(provider:string,entries:Recorded[],now:number)=>{ceiling:number;remaining:number;observed_at:string;reset_seconds:unknown;basis:string}|null};
const {knownGeminiModel,pacificDay,CATALOG_CANDIDATES}=require("@/lib/geo-gemini-quota-policy.cjs") as {knownGeminiModel:(value:unknown)=>string|null;pacificDay:(ms:number)=>string|null;CATALOG_CANDIDATES:Record<string,string>};
const HEADERS = { "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff" };
type Observation = {
 provider:string; http_status:number; observed_at:string; requests:number;
 requested_model?:string|null;actual_model?:string|null;transport?:"opencode_agent"|"direct_api"|null;input_tokens?:number|null;
 tokens_used:number|null;daily_request_limit:number|null;daily_requests_remaining:number|null;
 daily_reset_seconds:number|null;other_rate_limit:number|null;other_rate_remaining:number|null;
 minute_token_limit?:number|null;minute_tokens_remaining?:number|null;minute_token_reset_seconds?:number|null;
 retry_after_seconds:number|null;rate_window:"day";other_rate_window:"unspecified";
};
type Recorded = {entity_id:string;created_at:string;metadata:Record<string,unknown>|null};
const limit = (v:unknown,max=1_000_000_000):v is number =>
 typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=max;
const optional = (v:unknown,max=1_000_000_000)=>v===null||limit(v,max);
function authorized(req:NextRequest){
 const key=process.env.GEO_API_KEY||"";
 const supplied=req.headers.get("x-geo-api-key")||"";
 const a=Buffer.from(key),b=Buffer.from(supplied);
 return Boolean(key)&&a.length===b.length&&timingSafeEqual(a,b);
}
function valid(value:unknown):value is Observation {
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const x=value as Partial<Observation>;
 return typeof x.provider==="string"&&PROVIDERS.has(x.provider)&&
  limit(x.http_status,599)&&limit(x.requests,1)&&x.requests===1&&
  typeof x.observed_at==="string"&&Number.isFinite(Date.parse(x.observed_at))&&
  Math.abs(Date.now()-Date.parse(x.observed_at))<=24*3600000&&
  optional(x.tokens_used)&&optional(x.daily_request_limit)&&
  (x.requested_model==null||x.provider==="gemini"&&knownGeminiModel(x.requested_model)===x.requested_model)&&
  (x.actual_model==null||x.provider==="gemini"&&knownGeminiModel(x.actual_model)===x.actual_model)&&
  (x.transport==null||x.provider==="gemini"&&(x.transport==="opencode_agent"||x.transport==="direct_api"))&&
  (x.input_tokens==null||x.provider==="gemini"&&limit(x.input_tokens))&&
  optional(x.daily_requests_remaining)&&optional(x.daily_reset_seconds,604800)&&
  optional(x.other_rate_limit)&&optional(x.other_rate_remaining)&&
  optional(x.retry_after_seconds,604800)&&
  (x.minute_token_limit===undefined||optional(x.minute_token_limit))&&
  (x.minute_tokens_remaining===undefined||optional(x.minute_tokens_remaining))&&
  (x.minute_token_reset_seconds===undefined||optional(x.minute_token_reset_seconds,60))&&
  (x.minute_token_limit==null||x.provider==='groq'&&x.minute_token_limit>0)&&
  (x.minute_tokens_remaining==null||x.minute_token_limit!=null&&x.minute_tokens_remaining<=x.minute_token_limit)&&
  x.rate_window==="day"&&x.other_rate_window==="unspecified"&&
  (x.daily_request_limit===null||x.daily_request_limit>0)&&
  (x.daily_requests_remaining===null||x.daily_request_limit!==null&&x.daily_requests_remaining<=x.daily_request_limit);
}
// This branch is inert unless explicitly activated after project, billing,
// quota-scope and usage evidence have been established. No client may supply
// the project or quota limits. The credential binding is not IAM verification.
async function reserveGemini(body:any,cfg:{url:string;key:string}){
 const reply=(allowed:boolean,reason:string,status=200)=>NextResponse.json({allowed,reason},{status,headers:HEADERS});
 if(process.env.GEO_GEMINI_ATOMIC_QUOTA_ENABLED!=="true")return reply(false,"atomic_quota_disabled");
 const key=process.env.GEMINI_API_KEY?.trim(),geoKey=process.env.GEO_API_KEY;
 const project=process.env.GEO_GEMINI_VERIFIED_PROJECT_ID;
 if(!key||!geoKey||project!=="gen-lang-client-0708117494")return reply(false,"free_project_unverified");
 if(typeof body.key_binding!=="string"||!/^[a-f0-9]{64}$/.test(body.key_binding))return reply(false,"credential_binding_invalid",422);
 const digest=createHmac("sha256",geoKey).update(key).digest("hex");
 if(!timingSafeEqual(Buffer.from(digest),Buffer.from(body.key_binding)))return reply(false,"credential_mismatch");
 if(!Object.values(CATALOG_CANDIDATES).includes(body.model)||!["direct_api","opencode_agent"].includes(body.transport)
  ||typeof body.attempt_id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(body.attempt_id)
  ||!limit(body.input_tokens,250000)||body.input_tokens===0)return reply(false,"invalid_reservation",422);
 try{
  const res=await fetch(cfg.url+"/rest/v1/rpc/geo_reserve_gemini_attempt",{
   method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000),
   headers:{apikey:cfg.key,Authorization:"Bearer "+cfg.key,"Content-Type":"application/json"},
   body:JSON.stringify({p_project:project,p_model:body.model,p_transport:body.transport,p_attempt:body.attempt_id,p_input_tokens:body.input_tokens})
  });
  if(!res.ok)return reply(false,"quota_storage_unavailable",503);
  const data=await res.json();
  if(data?.allowed===true&&data.attempt_id===body.attempt_id)return NextResponse.json({allowed:true,attempt_id:body.attempt_id},{headers:HEADERS});
  const reasons=["invalid_request","quota_scope_unverified","quota_evidence_unavailable","attempt_already_reserved","baseline_minute_hold","daily_reset_hold","reserve_protected_rpd","reserve_protected_rpm","reserve_protected_tpm"];
  return reply(false,reasons.includes(data?.reason)?data.reason:"quota_reservation_unverified");
 }catch{return reply(false,"quota_storage_unavailable",503)}
}
export async function POST(req:NextRequest){
 if(!authorized(req))return NextResponse.json({error:"Unauthorized"},{status:401,headers:HEADERS});
 if(Number(req.headers.get("content-length")||0)>4096)
  return NextResponse.json({error:"Payload too large"},{status:413,headers:HEADERS});
 let credentials;
 try{credentials=getSupabaseCredentials()}catch{}
 if(!credentials)return NextResponse.json({error:"Storage unavailable"},{status:503,headers:HEADERS});
 let body:any;
 try{
  const text=await req.text();
  if(text.length>4096)throw Error("too_large");
  body=JSON.parse(text);
 }catch{return NextResponse.json({error:"Invalid payload"},{status:422,headers:HEADERS})}
 if(body?.operation==="reserve_gemini")return reserveGemini(body,credentials);
 if(body?.operation==="observe_gemini_count"){
  if(!["gemini-3.1-flash-lite","gemini-3.5-flash-lite"].includes(body.model)||!["direct_api","opencode_agent"].includes(body.transport)||!limit(body.http_status,599)||!(body.input_tokens===null||limit(body.input_tokens,250000)))return NextResponse.json({error:"Invalid count observation"},{status:422,headers:HEADERS});
  const saved=await logAudit("provider_token_count_response","external_provider","gemini","gemini_count_tokens",{model:body.model,transport:body.transport,http_status:body.http_status,input_tokens:body.input_tokens,requests:1});
  return NextResponse.json(saved?{ok:true}:{error:"Count observation not persisted"},{status:saved?200:503,headers:HEADERS});
 }
 const observation=body?.observation;
 const runId=body?.run_id;
 if(!valid(observation)||!(runId===null||typeof runId==="string"&&/^\d{1,18}$/.test(runId)))
  return NextResponse.json({error:"Invalid observation"},{status:422,headers:HEADERS});
 // Explicit projection prevents client-supplied prompts, account IDs, keys or
 // arbitrary metadata from ever entering audit_logs.
 const metadata={
  run_id:runId,observed_at:observation.observed_at,
  http_status:observation.http_status,requests:1,tokens_used:observation.tokens_used,
  ...(observation.provider==="gemini"?{requested_model:observation.requested_model??null,actual_model:observation.actual_model??null,transport:observation.transport??null,input_tokens:observation.input_tokens??null}:{}),
  daily_request_limit:observation.daily_request_limit,
  daily_requests_remaining:observation.daily_requests_remaining,
  daily_reset_seconds:observation.daily_reset_seconds,
  other_rate_limit:observation.other_rate_limit,
  other_rate_remaining:observation.other_rate_remaining,
  retry_after_seconds:observation.retry_after_seconds,
  minute_token_limit:observation.minute_token_limit??null,minute_tokens_remaining:observation.minute_tokens_remaining??null,minute_token_reset_seconds:observation.minute_token_reset_seconds??null,
  rate_window:"day",other_rate_window:"unspecified"
 };
 const saved=await logAudit("provider_usage_response","external_provider",observation.provider,
   "stage2_adaptive_observer",metadata);
 return NextResponse.json(saved?{ok:true}:{error:"Observation not persisted"},{
  status:saved?200:503,headers:HEADERS
 });
}
export async function GET(req:NextRequest){
 if(!authorized(req))return NextResponse.json({error:"Unauthorized"},{status:401,headers:HEADERS});
 const provider=req.nextUrl.searchParams.get("provider");
 if(provider&&!PROVIDERS.has(provider))
  return NextResponse.json({error:"Unknown provider"},{status:400,headers:HEADERS});
 let cfg;
 try{cfg=getSupabaseCredentials()}catch{}
 if(!cfg)return NextResponse.json({error:"Storage unavailable"},{status:503,headers:HEADERS});
 try{
  const since=new Date(Date.now()-7*86400000).toISOString();
  const params=new URLSearchParams({
   select:"entity_id,metadata,created_at",
   action:"eq.provider_usage_response",entity_type:"eq.external_provider",
   created_at:"gte."+since,order:"created_at.desc",limit:"1000"
  });
  if(provider)params.set("entity_id","eq."+provider);
  const res=await fetch(cfg.url+"/rest/v1/audit_logs?"+params,{
   method:"GET",cache:"no-store",signal:AbortSignal.timeout(9000),
   headers:{apikey:cfg.key,Authorization:"Bearer "+cfg.key,Accept:"application/json"}
  });
  if(!res.ok)throw Error("readback_failed");
  const records:unknown=await res.json();
  if(!Array.isArray(records))throw Error("invalid_rows");
  const now=Date.now();
  const summarize=(id:string)=>{
   const entries=(records as Recorded[]).filter(x=>x.entity_id===id&&x.metadata&&
     Number.isFinite(Date.parse(x.created_at))&&Date.parse(x.created_at)<=now);
   const latest=entries[0]?.metadata||{};
   const lastBlocked=entries.find(x=>x.metadata?.http_status===429||x.metadata?.http_status===402);
   const lastAfterBlock=Boolean(lastBlocked&&entries[0]&&Date.parse(entries[0].created_at)>Date.parse(lastBlocked.created_at)&&
     entries[0].metadata?.http_status===200);
   let holdUntil=0,reason="none";
   if(lastBlocked&&!lastAfterBlock){
    const stamp=Date.parse(lastBlocked.created_at);
    const retry=lastBlocked.metadata?.retry_after_seconds;
    const backoff=limit(retry,604800)?retry:(lastBlocked.metadata?.http_status===402?86400:900);
    holdUntil=stamp+backoff*1000;
    if(holdUntil>now)reason=lastBlocked.metadata?.http_status===402?"provider_quota_error":"rate_limit_backoff";
   }
   // Daily ceiling is known ONLY when the provider identifies it explicitly.
   // Groq's request headers are documented as RPD; generic rate-limit
   // headers are an unknown minute/hour/day window and NEVER used as a day cap.
   const budget=observedDailyBudget(id,entries,now);
   const ceiling=budget?.ceiling;
   const remaining=budget?.remaining;
   if(budget&&limit(ceiling)&&ceiling>0&&limit(remaining)&&remaining<=Math.floor(ceiling*.20)){
    const reset=budget.reset_seconds;
    const until=Date.parse(budget.observed_at)+(limit(reset,604800)?reset*1000:86400000);
    if(until>now){holdUntil=Math.max(holdUntil,until);reason="verified_daily_header_80_percent";}
   }
   const today=new Date(now).toISOString().slice(0,10);
   const sample=entries.filter(x=>id==="gemini"?pacificDay(Date.parse(x.created_at))===pacificDay(now):x.created_at.slice(0,10)===today);
   const modelUsage=id==="gemini"?Array.from(new Set(sample.map(x=>knownGeminiModel(x.metadata?.requested_model)||"unknown"))).map(model=>{
    const rows=sample.filter(x=>(knownGeminiModel(x.metadata?.requested_model)||"unknown")===model);
    return {model,observed_requests:rows.length,observed_input_tokens:rows.reduce((n,x)=>n+(limit(x.metadata?.input_tokens)?x.metadata!.input_tokens as number:0),0),missing_input_token_count:rows.filter(x=>!limit(x.metadata?.input_tokens)).length,observed_429:rows.filter(x=>x.metadata?.http_status===429).length};
   }):null;
   return {
    provider:id,blocked:holdUntil>now,reason:holdUntil>now?reason:"none",
    blocked_until:holdUntil>now?new Date(holdUntil).toISOString():null,
    confirmed_daily_limit:limit(ceiling)?ceiling:null,
    confirmed_daily_remaining:limit(remaining)?remaining:null,
    day_limit_evidence:limit(ceiling)?"explicit_provider_response_header":"unknown",
    daily_remaining_basis:budget?.basis||"unknown",
    sampled_requests_today:sample.length,
    sampled_tokens_today:sample.reduce((n,x)=>n+(limit(x.metadata?.tokens_used)?x.metadata.tokens_used as number:0),0),
    sampled_429_today:sample.filter(x=>x.metadata?.http_status===429).length,
    minute_token_window:id==='groq'&&entries[0]&&limit(latest.minute_token_limit)&&latest.minute_token_limit>0&&limit(latest.minute_tokens_remaining)&&latest.minute_tokens_remaining<=latest.minute_token_limit&&limit(latest.minute_token_reset_seconds,60)?{limit:latest.minute_token_limit,remaining:latest.minute_tokens_remaining,reset_seconds:latest.minute_token_reset_seconds,observed_at:entries[0].created_at}:null,
    ...(id==="gemini"?{sampled_models_today:modelUsage,sample_day_timezone:"America/Los_Angeles",account_usage_verified:false}:{}),
    sampled_days:7,history_may_be_truncated:records.length>=1000,
    last_http_status:limit(latest.http_status,599)?latest.http_status:null
   };
  };
  const summaries=provider?summarize(provider):Array.from(PROVIDERS).map(summarize);
  const content=provider?summaries:summaries;
  return NextResponse.json(content,{headers:HEADERS});
 }catch{return NextResponse.json({error:"Readback unavailable"},{status:503,headers:HEADERS})}
}

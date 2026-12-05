'use strict';
// Native text-only Gemini transport for the opt-in quota-managed path.
// Count the exact contents before reservation; no search grounding, tools,
// caching, paid fallback, automatic retries, or hidden inference requests.
const {CATALOG_CANDIDATES}=require('./geo-gemini-quota-policy.cjs');
const observer=require('./provider-usage-observer.cjs');
const ALLOWED=Object.freeze([CATALOG_CANDIDATES['Gemini 3.1 Flash Lite'],CATALOG_CANDIDATES['Gemini 3.5 Flash Lite']]);
const ROOT='https://generativelanguage.googleapis.com/v1beta/models/';
function enabled(env=process.env){return env.GEO_GEMINI_ATOMIC_QUOTA_ENABLED==='true'}
function configuredModel(env=process.env){return enabled(env)&&ALLOWED.includes(env.GEO_GEMINI_MODEL)?env.GEO_GEMINI_MODEL:null}
function agentContents(messages){
 if(!Array.isArray(messages)||!messages.length||messages.length>35)return null;
 // Local skill results are already injected by OpenCode. Keep them intact.
 // Do not ask Gemini to issue remote tool calls or replay synthetic tool IDs.
 const seen=new Set(),done=new Set(),system=[],parts=[];
 for(const m of messages){
  if(!m||!['system','user','assistant','tool'].includes(m.role))return null;
  if(m.content!==null&&typeof m.content!=='string')return null;
  if(m.role==='system'){if(m.content)system.push(m.content);continue}
  if(m.role==='assistant'&&Array.isArray(m.tool_calls)){
   for(const t of m.tool_calls){
    if(t?.function?.name!=='skill'||typeof t.id!=='string'||seen.has(t.id))return null;
    seen.add(t.id);
   }
  }
  if(m.role==='tool'){
   if(!seen.has(m.tool_call_id)||done.has(m.tool_call_id)||!m.content)return null;
   done.add(m.tool_call_id);
   parts.push({text:'Repository-owned skill result:\n'+m.content});
  }else if(m.content)parts.push({text:(m.role==='assistant'?'Prior assistant response:\n':'Task input:\n')+m.content});
 }
 if(!parts.length||[...seen].some(id=>!done.has(id)))return null;
 const body={contents:[{role:'user',parts}],systemInstruction:{parts:[{text:system.join('\n\n')+'\nReturn the requested JSON only. Local skill guidance is already supplied. Do not request tools.'}]},generationConfig:{temperature:.2,responseMimeType:'application/json',maxOutputTokens:4500}};
 return JSON.stringify(body).length<=140000?body:null;
}
async function countAndReserve({model,body,transport,env=process.env,fetchFn=fetch,signal,onMetadata=()=>{}}={}){
 if(!enabled(env)||env.GEO_REPAIR_GEMINI_FREE_ONLY!=='true'||configuredModel(env)!==model||!env.GEMINI_API_KEY?.trim())return {allowed:false,reason:'free_account_unverified'};
 if(env.GEO_GEMINI_COUNT_TOKENS_ENABLED!=='true')return {allowed:false,reason:'token_count_unverified'};
 if(!body||!Array.isArray(body.contents)||!body.contents.length||body.tools||body.cachedContent||JSON.stringify(body).length>140000)return {allowed:false,reason:'invalid_token_payload'};
 if(signal?.aborted)return {allowed:false,reason:'timeout'};
 try{
  const countBody={generateContentRequest:{...body,model:'models/'+model}};
  onMetadata();
  let status=0,n=null;
  try{
   const res=await fetchFn(ROOT+model+':countTokens',{method:'POST',redirect:'error',cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(6000)]):AbortSignal.timeout(6000),headers:{'content-type':'application/json','x-goog-api-key':env.GEMINI_API_KEY.trim()},body:JSON.stringify(countBody)});
   status=res.status;
   if(res.ok)n=(await res.json())?.totalTokens;
  }catch{}
  const valid=Number.isSafeInteger(n)&&n>0&&n<=180000;
  const saved=await observer.saveGeminiCount({model,transport,status,inputTokens:valid?n:null,env,fetchFn});
  if(!saved)return {allowed:false,reason:'token_count_audit_unavailable',metadataRequests:1};
  if(status<200||status>=300)return {allowed:false,reason:status?'token_count_http_'+status:'token_count_unavailable',metadataRequests:1};
  if(!valid)return {allowed:false,reason:'token_count_unverified',metadataRequests:1};
  // Conservative allowance for any framing difference. Input only.
  const inputTokens=Math.ceil(n*1.1)+128;
  if(signal?.aborted)return {allowed:false,reason:'timeout',metadataRequests:1};
  const reservation=await observer.reserveGemini({model,transport,inputTokens,env,fetchFn});
  return {...reservation,inputTokens,metadataRequests:1};
 }catch{return {allowed:false,reason:'token_count_unavailable',metadataRequests:1}}
}
module.exports={ALLOWED,ROOT,enabled,configuredModel,agentContents,countAndReserve};

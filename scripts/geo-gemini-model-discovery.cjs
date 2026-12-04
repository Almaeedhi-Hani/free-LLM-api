'use strict';
// Metadata only. No generation, no paid API fallback, no secrets in output.
const {SNAPSHOT}=require('../src/lib/geo-gemini-quota-policy.cjs');
const safeId=x=>typeof x==='string'&&/^models\/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/.test(x);
const safeLabel=x=>typeof x==='string'&&/^[a-zA-Z0-9 ._()/-]{1,128}$/.test(x);
async function discover({key=process.env.GEMINI_API_KEY,fetchFn=fetch}={}){
 if(typeof key!=='string'||!key.trim())return {ok:false,reason:'key_unconfigured'};
 const models=new Map(),seen=new Set();let pageToken='';
 try{
  for(let page=0;page<20;page++){
   const u=new URL('https://generativelanguage.googleapis.com/v1beta/models');
   u.searchParams.set('pageSize','100');
   if(pageToken)u.searchParams.set('pageToken',pageToken);
   const res=await fetchFn(u.toString(),{method:'GET',headers:{'x-goog-api-key':key.trim()},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!res.ok)return {ok:false,reason:'model_list_http_'+res.status};
   const body=await res.json();
   if(!Array.isArray(body.models))return {ok:false,reason:'invalid_catalog'};
   for(const m of body.models){
    if(!safeId(m?.name)||!safeLabel(m?.displayName)||!Array.isArray(m.supportedGenerationMethods)||!m.supportedGenerationMethods.includes('generateContent'))continue;
    models.set(m.name,{id:m.name.slice(7),label:m.displayName,inputTokenLimit:Number.isSafeInteger(m.inputTokenLimit)?m.inputTokenLimit:null,outputTokenLimit:Number.isSafeInteger(m.outputTokenLimit)?m.outputTokenLimit:null});
   }
   pageToken=body.nextPageToken;
   if(!pageToken){
    const catalog=[...models.values()];
    return {ok:true,catalog,accountSnapshot:SNAPSHOT.models.map(row=>({label:row.label,candidates:catalog.filter(m=>m.label.toLowerCase().replace(/[^a-z0-9]/g,'')===row.label.toLowerCase().replace(/[^a-z0-9]/g,'')).map(m=>m.id)})),projectVerified:false,billingVerified:false,quotaVerified:false,inferenceRequests:0};
   }
   if(typeof pageToken!=='string'||pageToken.length>2048||seen.has(pageToken))return {ok:false,reason:'invalid_pagination'};
   seen.add(pageToken);
  }
 }catch{return {ok:false,reason:'catalog_unavailable'}}
 return {ok:false,reason:'catalog_incomplete'};
}
if(require.main===module)discover().then(result=>{console.log(JSON.stringify(result));if(!result.ok)process.exitCode=1;});
module.exports={discover};

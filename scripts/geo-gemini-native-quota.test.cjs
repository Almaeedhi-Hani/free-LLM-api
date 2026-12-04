'use strict';
const assert=require('node:assert/strict');
const native=require('../src/lib/geo-gemini-native-quota.cjs');
const direct=require('./geo-direct-model-providers.cjs');
const agent=require('./geo-opencode-agent.cjs');
const observer=require('../src/lib/provider-usage-observer.cjs');
const model='gemini-3.1-flash-lite',key='fixture-gemini-key';
const env={GEMINI_API_KEY:key,GEO_API_KEY:'fixture-geo-key',GEO_API_URL:observer.ROOT,GEO_REPAIR_GEMINI_FREE_ONLY:'true',GEO_GEMINI_ATOMIC_QUOTA_ENABLED:'true',GEO_GEMINI_COUNT_TOKENS_ENABLED:'true',GEO_GEMINI_MODEL:model};
const messages=[{role:'system',content:'Return JSON'},{role:'user',content:'Translate Arabic and Chinese'},{role:'assistant',content:null,tool_calls:[{id:'skill-call',function:{name:'skill',arguments:'{}'}}]},{role:'tool',tool_call_id:'skill-call',content:'Repository-owned skill instructions'}];
const wire=()=>({modelVersion:model,candidates:[{finishReason:'STOP',content:{parts:[{text:'{"opportunities":[],"goals":[],"drafts":[],"editorial_actions":[]}' }]}}],usageMetadata:{promptTokenCount:100,candidatesTokenCount:20,totalTokenCount:120}});
(async()=>{
 const body=native.agentContents(messages);assert.ok(body);
 assert.ok(JSON.stringify(body).includes('Repository-owned skill instructions'));
 assert.equal(native.agentContents(messages.slice(0,3)),null);
 assert.equal(native.agentContents([{role:'tool',tool_call_id:'unknown',content:'unmatched'}]),null);
 assert.equal(native.configuredModel({...env,GEO_GEMINI_MODEL:'gemini-4-carbon'}),null);
 assert.ok(direct.available(env).includes('gemini:'+model));
 assert.ok(!direct.available(env).includes('gemini:gemini-3.1-flash-lite-preview'));
 assert.ok(direct.available({GEMINI_API_KEY:key}).includes('gemini:gemini-3.1-flash-lite-preview'));
 let events=[],counted,requests=0;
 const fetchFn=async(url,options)=>{
  const data=JSON.parse(options.body);
  if(url===native.ROOT+model+':countTokens'){
   events.push('count');assert.equal(options.headers['x-goog-api-key'],key);
   counted=data.generateContentRequest;assert.equal(counted.model,'models/'+model);
   return {ok:true,status:200,json:async()=>({totalTokens:100})};
  }
  if(url===observer.ROOT+'/api/geo/provider-usage'&&data.operation==='observe_gemini_count'){events.push('count_observe');assert.equal(data.input_tokens,100);assert.ok(!options.body.includes(key));return {status:200};}
  if(url===observer.ROOT+'/api/geo/provider-usage'&&data.operation==='reserve_gemini'){
   events.push('reserve');assert.equal(data.input_tokens,Math.ceil(100*1.1)+128);
   assert.equal(data.model,model);assert.ok(!options.body.includes(key));
   return {ok:true,json:async()=>({allowed:true,attempt_id:data.attempt_id})};
  }
  if(url===native.ROOT+model+':generateContent'){
   events.push('generate');assert.equal(options.headers['x-goog-api-key'],key);
   const {model:countedModel,...countedBody}=counted;assert.deepEqual(data,countedBody);
   return {ok:true,status:200,json:async()=>wire()};
  }
  if(url===observer.ROOT+'/api/geo/provider-usage'){events.push('observe');assert.equal(data.observation.requested_model,model);return {status:200};}
  throw Error('unexpected destination');
 };
 const d=await direct.generate('Translate','gemini:'+model,{env,fetchFn,strictQuota:true,onRequest:()=>requests++});
 assert.ok(d.data);assert.equal(requests,1);assert.deepEqual(events,['count','count_observe','reserve','generate','observe']);
 events=[];requests=0;
 const a=await agent.providerTurn({provider:'gemini',body:{messages},env,fetchFn,signal:AbortSignal.timeout(30000),onRequest:()=>requests++});
 assert.ok(a.data);assert.equal(requests,1);assert.deepEqual(events,['count','count_observe','reserve','generate','observe']);
 events=[];requests=0;
 const denied=await direct.generate('Translate','gemini:'+model,{env,strictQuota:true,fetchFn:async(url,options)=>{
  if(url.endsWith(':countTokens'))return {ok:true,status:200,json:async()=>({totalTokens:100})};
  if(url===observer.ROOT+'/api/geo/provider-usage'&&JSON.parse(options.body).operation==='observe_gemini_count')return {status:200};
  if(url===observer.ROOT+'/api/geo/provider-usage')return {ok:true,json:async()=>({allowed:false,reason:'reserve_protected_rpd'})};
  throw Error('generation must never happen after denied reservation');
 },onRequest:()=>requests++});
 assert.equal(denied.quota_reason,'reserve_protected_rpd');assert.equal(requests,0);
 assert.equal((await native.countAndReserve({model,body,transport:'direct_api',env:{...env,GEO_GEMINI_COUNT_TOKENS_ENABLED:'false'},fetchFn})).allowed,false);
 console.log('PASS exact native request counting, reserve-before-generation on both transports, local skill preservation, no inference after denial');
})().catch(e=>{console.error(e);process.exitCode=1});

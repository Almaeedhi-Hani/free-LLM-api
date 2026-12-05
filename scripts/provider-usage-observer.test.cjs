'use strict';
const assert=require('node:assert/strict');
const q=require('../src/lib/provider-usage-observer.cjs');
const now=new Date('2026-11-23T01:00:00.000Z');
const response=(status,fields={})=>({status,headers:new Headers(fields)});
(async()=>{
 assert.equal(q.PROVIDERS.length,8);
 const groq=q.makeObservation('groq',response(200,{
  'x-ratelimit-limit-requests':'14400',
  'x-ratelimit-remaining-requests':'11510',
  'x-ratelimit-reset-requests':'13h2m15s',
  'x-ratelimit-limit-tokens':'18000'
 }),{usage:{total_tokens:42}},now);
 assert.equal(groq.daily_request_limit,14400,'Groq documents RPD');
 assert.equal(groq.daily_requests_remaining,11510);
 assert.equal(groq.tokens_used,42);
 assert.equal(groq.daily_reset_seconds,46935);
 assert.equal(groq.other_rate_limit,null,'TPM is not a daily cap');
 assert.equal(groq.minute_token_limit,18000);
 const paced=q.makeObservation('groq',response(200,{'x-ratelimit-limit-tokens':'8000','x-ratelimit-remaining-tokens':'900','x-ratelimit-reset-tokens':'20s'}),null,now);
 assert.equal(paced.minute_token_limit,8000);assert.equal(paced.minute_tokens_remaining,900);assert.equal(paced.minute_token_reset_seconds,20);
 const window={limit:8000,remaining:900,reset_seconds:20,observed_at:now.toISOString()};
 assert.equal(q.tokenWindowHold(window,now.getTime()),new Date(now.getTime()+20000).toISOString());
 assert.equal(q.tokenWindowHold(window,now.getTime()+20000),null);
 assert.equal(q.tokenWindowHold({...window,remaining:7000},now.getTime()),null);
 assert.equal(q.tokenWindowHold({...window,reset_seconds:61},now.getTime()),null);
 assert.equal(q.tokenWindowHold({...window,remaining:9000},now.getTime()),null);
 assert.equal(Math.floor(groq.daily_request_limit*.8),11520);
 const unknown=q.makeObservation('openrouter',response(429,{
  'X-RateLimit-Limit':'50','X-RateLimit-Remaining':'0','Retry-After':'120'
 }),null,now);
 assert.equal(unknown.daily_request_limit,null,'unscoped OpenRouter limit is not daily');
 assert.equal(unknown.other_rate_limit,50);
 assert.equal(unknown.retry_after_seconds,120);
 assert.equal(unknown.http_status,429);
 const gemini=q.makeObservation('gemini',response(200),{
  usageMetadata:{promptTokenCount:10,candidatesTokenCount:15,totalTokenCount:25}},now);
 assert.equal(gemini.tokens_used,25);
 const geminiAgent=q.makeObservation('gemini',response(200),{model:'gemini-3.1-flash-lite',usage:{prompt_tokens:20,completion_tokens:5,total_tokens:25}},now,{model:'gemini-3.1-flash-lite',transport:'opencode_agent'});
 assert.equal(geminiAgent.tokens_used,25);
 assert.equal(geminiAgent.input_tokens,20);
 assert.equal(geminiAgent.requested_model,'gemini-3.1-flash-lite');
 assert.equal(geminiAgent.actual_model,'gemini-3.1-flash-lite');
 assert.equal(geminiAgent.transport,'opencode_agent');
 const unknownModel=q.makeObservation('gemini',response(429),{model:'untrusted-string'},now,{model:'not-an-allowed-model',transport:'unknown'});
 assert.equal(unknownModel.actual_model,null);
 assert.equal(unknownModel.requested_model,null);
 assert.equal(unknownModel.transport,null);
 assert.equal(unknownModel.input_tokens,null);
 for(const p of q.PROVIDERS){
  const o=q.makeObservation(p,response(200),{usage:{prompt_tokens:4,completion_tokens:6}},now);
  if(p!=='gemini')assert.equal(o.tokens_used,10);
  assert.equal(o.daily_request_limit,null);
 }
 assert.equal(q.duration('1h3m.5s'),null,'malformed numeric duration discarded');
 assert.equal(q.duration('1h3m0.5s'),3781);
 assert.equal(q.retrySeconds(response(429,{'retry-after':'Tue, 24 Nov 2026 01:00:00 GMT'}),now.getTime()),86400);
 assert.equal(q.integer('99999999999999'),null);
 assert.throws(()=>q.makeObservation('unknown',response(200)),/Invalid provider/);
 assert.equal(q.reporterUrl({GEO_API_KEY:'key',GEO_API_URL:'https://evil.test'}),null,
  'GEO key cannot be sent to arbitrary origin');
 assert.equal(q.reporterUrl({}),null);
 let requests=[];
 const fetchFn=async(url,opts)=>{
  requests.push({url,method:opts.method,body:opts.body,secret:opts.headers['x-geo-api-key']});
  if(opts.method==='GET')return {ok:true,json:async()=>({provider:'groq',blocked:true,reason:'rate_limit_backoff'})};
  return {status:200};
 };
 const env={GEO_API_KEY:'fake-key',GITHUB_RUN_ID:'987',GEO_API_URL:q.ROOT};
 assert.equal(await q.saveObservation(groq,{env,fetchFn}),true);
 assert.equal(requests[0].url,q.ROOT+'/api/geo/provider-usage');
 const body=JSON.parse(requests[0].body);
 assert.deepEqual(Object.keys(body).sort(),['observation','run_id']);
 assert.equal(body.run_id,'987');
 assert(!requests[0].body.includes('fake-key'));
 assert.equal((await q.preflight('groq',{env,fetchFn})).blocked,true);
 const windowFetch=async()=>({ok:true,json:async()=>({provider:'groq',blocked:false,reason:'none',confirmed_daily_limit:1000,confirmed_daily_remaining:990,day_limit_evidence:'explicit_provider_response_header',history_may_be_truncated:false,minute_token_window:{...window,observed_at:new Date().toISOString()}})});
 const pacedCheck=await q.preflight('groq',{env,fetchFn:windowFetch,strict:true,paceGroq:true,minTokens:4000});
 assert.equal(pacedCheck.reason,'rate_limit_backoff');assert.equal(pacedCheck.scope,'observed_tpm_pacing');assert.equal(pacedCheck.blocked,true);
 assert.equal((await q.preflight('groq',{env,fetchFn:windowFetch,strict:true})).blocked,false);
 const unverified=await q.preflight('groq',{env,strict:true,paceGroq:true,fetchFn:async()=>({ok:true,json:async()=>({provider:'groq',blocked:false,reason:'none',minute_token_window:{...window,observed_at:new Date().toISOString()}})})});
 assert.equal(unverified.reason,'verified_daily_budget_missing');

 assert(requests.every(x=>x.url.startsWith(q.ROOT+'/api/geo/provider-usage')));
 assert.equal((await q.preflight('exa',{env:{},fetchFn})).blocked,false);
 assert.equal((await q.preflight('evil',{env,fetchFn})).blocked,true);
 assert.equal(await q.saveObservation(groq,{env:{},fetchFn}),false);
 // An explicit RPD observation is not lost solely due to UTC midnight.
 const midnight=Date.parse('2026-12-03T00:05:00Z');
 const observed={created_at:'2026-12-02T18:03:26Z',metadata:{daily_request_limit:1000,daily_requests_remaining:994,daily_reset_seconds:519}};
 const later={created_at:'2026-12-03T00:01:00Z',metadata:{http_status:0}};
 const budget=q.observedDailyBudget('groq',[later,observed],midnight);
 assert.equal(budget.ceiling,1000);assert.equal(budget.remaining,993);
 assert.equal(budget.basis,'conservative_observed_lower_bound');
 assert.equal(q.observedDailyBudget('groq',[observed],Date.parse('2026-12-03T18:03:26Z')),null);
 assert.equal(q.observedDailyBudget('gemini',[observed],midnight),null);
 const low={...observed,metadata:{...observed.metadata,daily_requests_remaining:200}};
 assert.equal(q.observedDailyBudget('groq',[low],midnight).remaining,200,'Never replenish an assumed reset');
 assert.equal(q.observedDailyBudget('groq',[{...observed,metadata:{...observed.metadata,daily_requests_remaining:1001}}],midnight),null);
 const fixtureAttempt='10000000-0000-4000-8000-000000000001';
 const reserveEnv={...env,GEO_GEMINI_ATOMIC_QUOTA_ENABLED:'true',GEMINI_API_KEY:'fixture-gemini-secret'};
 const reserveInput={env:reserveEnv,model:'gemini-3.1-flash-lite',transport:'direct_api',inputTokens:1000,attemptId:fixtureAttempt};
 let calls=0;
 const reserveFetch=async(url,options)=>{
  calls++;
  assert.equal(url,q.ROOT+'/api/geo/provider-usage');
  assert.equal(options.method,'POST');assert.equal(options.redirect,'error');
  const sent=JSON.parse(options.body);
  assert.equal(sent.operation,'reserve_gemini');assert.equal(sent.attempt_id,fixtureAttempt);
  assert.equal(sent.input_tokens,1000);
  assert.match(sent.key_binding,/^[a-f0-9]{64}$/);
  assert.ok(!options.body.includes('fixture-gemini-secret'));
  return {ok:true,json:async()=>({allowed:true,attempt_id:fixtureAttempt})};
 };
 assert.equal((await q.reserveGemini({...reserveInput,env,fetchFn:reserveFetch})).reason,'atomic_quota_disabled');
 assert.equal(calls,0);
 assert.equal((await q.reserveGemini({...reserveInput,fetchFn:reserveFetch})).allowed,true);
 assert.equal(calls,1);
 assert.equal((await q.reserveGemini({...reserveInput,fetchFn:async()=>({ok:true,json:async()=>({allowed:true,attempt_id:'other'})})})).allowed,false);
 assert.equal((await q.reserveGemini({...reserveInput,fetchFn:async()=>({ok:true,json:async()=>({allowed:false,reason:'reserve_protected_rpd'})})})).reason,'reserve_protected_rpd');
 assert.equal((await q.reserveGemini({...reserveInput,fetchFn:async()=>{throw Error('network')}})).allowed,false);
 assert.equal((await q.reserveGemini({...reserveInput,inputTokens:0,fetchFn:reserveFetch})).allowed,false);
 console.log('PASS staged Gemini reservation client fails closed without feature flag, storage receipt or valid token count');
 console.log('PASS conservative RPD across midnight, later attempts subtracted, stale/invalid evidence rejected');
 console.log('PASS 8 real providers, Groq RPD vs TPM scope, 429 cooldown, safe telemetry, immutable provider origin, no secret leaks, no quota guessing');
})().catch(e=>{console.error(e);process.exitCode=1});

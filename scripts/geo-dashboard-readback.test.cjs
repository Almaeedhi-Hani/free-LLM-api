'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const source=fs.readFileSync('scripts/opencode-geo-analysis.js','utf8');
const start=source.indexOf('async function updateGEOAgentRun('),end=source.indexOf('async function stageOpportunities()',start);
assert(start>=0&&end>start);
const stages=Object.fromEntries(['discovery','evidence','geo_analysis','opportunities','goals','drafts','editorial_actions'].map(k=>[k,{status:'success',records_processed:1}]));
const outcome={pipeline_run:'2026-12-12T21:06:51.336Z',execution_outcome:'partial_success',stages:{...stages,geo_analysis:{status:'partial'}},stage_results:{geo_analysis:{languages:{ar:{status:'budget_deferred'},en:{status:'analyzed'},zh:{status:'analyzed'}}}}};
const expected={lastRun:outcome.pipeline_run,status:'error',lastResult:'discovery:success | evidence:success | geo_analysis:partial | opportunities:success | goals:success | drafts:success | editorial_actions:success | locales=ar:budget_deferred,en:analyzed,zh:analyzed | execution_outcome=partial_success'};
const reply=(status,body)=>({status,ok:status>=200&&status<300,json:async()=>body});
async function invoke(post,get,input=outcome){
 const methods=[],scope={process:{env:{GEO_API_URL:'https://example.invalid/',GEO_API_KEY:'fixture'}},require,AbortSignal:{timeout:ms=>ms},console:{warn(){},info(){},error(){}},fetch:async(url,o)=>{
  assert.equal(url,'https://example.invalid/api/geo/results');
  assert.equal(o.headers['x-geo-api-key'],'fixture');assert.equal(o.redirect,'error');methods.push(o.method);
  if(o.method==='POST'){assert.equal(o.signal,15000);const r=JSON.parse(o.body).run_report;assert.equal(r.run_at,input.pipeline_run);return post(r);}
  assert.equal(o.method,'GET');assert.equal(o.body,undefined);assert.equal(o.cache,'no-store');assert.equal(o.signal,10000);return get();
 }};
 vm.runInNewContext(source.slice(start,end)+'\nthis.run=updateGEOAgentRun;',scope);
 return {value:await scope.run(input),methods};
}
const timeout=async()=>{throw Error('timeout')};
(async()=>{
 assert.deepEqual(await invoke(()=>reply(200,{ok:true,saved:{run_report:1}}),assert.fail),{value:true,methods:['POST']});
 assert.deepEqual(await invoke(timeout,()=>reply(200,{ok:true,agent:expected})),{value:true,methods:['POST','GET']});
 assert.deepEqual(await invoke(()=>reply(502,{ok:false}),()=>reply(200,{ok:true,agent:expected})),{value:true,methods:['POST','GET']});
 assert.deepEqual(await invoke(()=>reply(401,{ok:false}),assert.fail),{value:false,methods:['POST']});
 for(const agent of [{...expected,lastRun:'2026-12-13T00:06:51.336Z'},{...expected,lastRun:'2026-12-12T18:06:51.336Z'},{...expected,status:'success'},{...expected,lastResult:'different'},null]){
  assert.deepEqual(await invoke(timeout,()=>reply(200,{ok:true,agent})),{value:false,methods:['POST','GET']});
 }
 assert.deepEqual(await invoke(timeout,timeout),{value:false,methods:['POST','GET']});
 assert.deepEqual(await invoke(timeout,()=>reply(503,{ok:false})),{value:false,methods:['POST','GET']});
 const route=fs.readFileSync('src/app/api/geo/results/route.ts','utf8');
 const code=ts.transpileModule(route,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 let reads=0,creds=true,fail=false,agent=expected;
 const scope={exports:{},process:{env:{GEO_API_KEY:'fixture'}},require:name=>{
  if(name==='next/server')return {NextResponse:{json:(body,options={})=>({body,status:options.status||200,headers:options.headers})}};
  if(name==='@/lib/content-store')return {getContent:async()=>{reads++;if(fail)throw Error('storage down');return {agent,private_history:['not returned']};},setContent:assert.fail};
  if(name==='@/lib/storage-mode')return {getSupabaseCredentials:()=>creds?{url:'fixture',key:'fixture'}:null};
  if(name==='@/lib/geo-growth-context')return {reconcileGrowthGoals:assert.fail};
  return {};
 }};
 vm.runInNewContext(code,scope);
 const req=key=>({headers:{get:()=>key}});
 assert.equal((await scope.exports.GET(req('wrong'))).status,401);assert.equal(reads,0);
 assert.equal((await scope.exports.GET(req(''))).status,401);assert.equal(reads,0);
 creds=false;assert.equal((await scope.exports.GET(req('fixture'))).status,503);assert.equal(reads,0);creds=true;
 const saved=await scope.exports.GET(req('fixture'));assert.equal(saved.status,200);assert.equal(saved.headers['Cache-Control'],'no-store');
 assert.equal(JSON.stringify(saved.body),JSON.stringify({ok:true,agent:expected}));assert.equal(reads,1);
 agent={lastRun:'',status:'idle',lastResult:''};assert.equal((await scope.exports.GET(req('fixture'))).status,404);
 fail=true;assert.equal((await scope.exports.GET(req('fixture'))).status,503);
 console.log('PASS exact authenticated dashboard report readback, one POST only, bounded GET, no stale/newer/partial acknowledgement or anonymous leakage');
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
const assert=require('node:assert/strict');
const q=require('../src/lib/geo-gemini-quota-evidence.cjs');
(async()=>{
 assert.equal(q.observed.models[0].rpd,500);
 assert.deepEqual(q.ceiling(q.observed.models[0]),{rpm:12,tpm:200000,rpd:400});
 assert.equal(q.pacificDay(new Date('2026-12-04T07:59:59Z')),'2026-12-03');
 assert.equal(q.pacificDay(new Date('2026-12-04T08:00:00Z')),'2026-12-04');
 assert.equal(q.pacificDay(new Date('2026-07-01T07:00:00Z')),'2026-07-01');
 const calls=[];
 const r=await q.inspectGemini({env:{GEMINI_API_KEY:'fixture-only'},fetchFn:async(url,opt)=>{
  calls.push(url);assert.equal(opt.method,'GET');assert.equal(opt.headers['x-goog-api-key'],'fixture-only');assert(!url.includes('fixture-only'));
  return {ok:true,json:async()=>({name:'models/'+url.split('/').pop(),supportedGenerationMethods:['generateContent']})};
 }});
 assert.equal(r.status,'metadata_confirmed');assert.equal(r.authorized,false);assert.equal(r.balance_evidence,'unknown');assert.equal(r.inference_requests,0);assert.equal(calls.length,2);
 assert(!JSON.stringify(r).includes('fixture-only'));
 const fail=await q.inspectGemini({env:{GEMINI_API_KEY:'fixture-only'},fetchFn:async()=>({ok:false,status:403})});
 assert.equal(fail.authorized,false);assert.equal(fail.status,'partial_or_unavailable');
 const missing=await q.inspectGemini({env:{},fetchFn:assert.fail});assert.equal(missing.status,'not_configured');
 console.log('PASS Gemini owner quota inventory, 20% policy reserve, Pacific reset, read-only model metadata, no inference or authorization');
})().catch(e=>{console.error(e);process.exitCode=1});

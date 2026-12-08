'use strict';
const assert=require('node:assert/strict');
const {runPublishedBatch,validPublishedTargets,visibleSelection}=require('../.published-batch-test-build/admin-published-batch.js');
(async()=>{
 const a={kind:'editorial',id:'guide-a'},b={kind:'faq',question:'سؤال'},c={kind:'editorial',id:'guide-c'};
 assert(validPublishedTargets([a,b,c]));assert(!validPublishedTargets([a,a]));assert(!validPublishedTargets([]));assert(!validPublishedTargets([{kind:'faq',question:'',other:1}]));
 assert.deepEqual(visibleSelection(['editorial:guide-a','faq:سؤال'],['editorial:guide-a','editorial:guide-c']),['editorial:guide-a']);
 let calls=[];
 const write=async(patch,version)=>{calls.push({patch,version});return 'v'+(calls.length+1)};
 let result=await runPublishedBatch('review',[a,b],'v1',write);
 assert.deepEqual(calls,[{patch:{markPublishedBatch:[a,b]},version:'v1'}]);
 assert(result.every(x=>x.status==='saved'));
 calls=[];result=await runPublishedBatch('delete',[a,b,c],'v1',async(patch,version)=>{
  calls.push({patch,version});return calls.length===2?null:'v2';
 });
 assert.deepEqual(calls.map(x=>x.version),['v1','v2']);assert(calls.every(x=>x.patch.deleteGeoContent.publishedOnly===true));
 assert.deepEqual(result.map(x=>x.status),['saved','unconfirmed','skipped']);
 calls=[];result=await runPublishedBatch('delete',[a,b],'v1',async(patch,version)=>{calls.push({patch,version});return 'v2'},()=>{},()=>calls.length===0);
 assert.deepEqual(result.map(x=>x.status),['saved','skipped']);
 assert.equal(calls.length,1);
 result=await runPublishedBatch('review',[a,b],'v1',async()=>null);assert(result.every(x=>x.status==='unconfirmed'));
 result=await runPublishedBatch('delete',[a,b],'',async()=>assert.fail());assert(result.every(x=>x.status==='skipped'));
 console.log('PASS mixed published targets, filtered selection, atomic review, serial revision chain, stop on failure and cancellation');
})().catch(e=>{console.error(e);process.exitCode=1});

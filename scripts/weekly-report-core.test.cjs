'use strict';
const assert=require('node:assert/strict');
const {weekKey,buildReport}=require('./weekly-report-core.cjs');
assert.equal(weekKey(new Date('2026-11-21T20:59:59Z')),'2026-11-15');
assert.equal(weekKey(new Date('2026-11-21T21:00:00Z')),'2026-11-22');
const report=buildReport({now:new Date('2026-11-23T20:00:00Z'),content:{updatedAt:'2026-11-23T19:00:00Z',drafts:[{status:'approved'},{status:'rejected'}],editorialItems:[{status:'pending'}]}});
assert.equal(report.week,'2026-11-22');
assert.equal(report.faqDrafts.approved,1);
assert.equal(report.editorial.pending,1);
assert.equal(report.metrics.gsc,null);
assert.equal(report.health.length,6);
assert.equal(report.deliveryStatus,'generated_not_verified');
assert.equal(buildReport({content:{}}).faqDrafts.approved,null);
assert.throws(()=>buildReport({content:null}),/required/);
console.log('Phase 8 core weekly report contracts passed');

const {validWeek,generateReport,readWeek,persistWeek}=require('./weekly-report-core.cjs');
(async()=>{
 const now=new Date('2026-12-09T00:00:00Z'),clock=()=>new Date('2026-12-09T00:01:00Z');
 assert(validWeek('2026-12-06'));assert(!validWeek('2026-12-07'));assert(!validWeek('2026-02-30'));
 const content={updatedAt:now.toISOString(),drafts:[],editorialItems:[]};
 const partial=await generateReport({now,getContent:async()=>content,read:async()=>{throw Error('unavailable')},business:{version:1,status:'partial',published_events_28d:0,documented_ai_samples_28d:0}});
 assert.equal(partial.metrics.gsc,null);assert.equal(partial.metrics.publishedLinks.published,0);assert.equal(partial.metrics.aiVisibility.sampleSize,0);assert.equal(partial.metrics.opportunities,null);
 let row=null,posts=0,patches=0,generated=0,failPatch=false;
 const read=async(suffix,opts={})=>{
  if(opts.method==='POST'){posts++;if(row)return [];row={...JSON.parse(opts.body),verified_at:null};return [row];}
  if(opts.method==='PATCH'){patches++;if(failPatch)throw Error('patch failed');if(row.verified_at)return [];row={...row,...JSON.parse(opts.body)};return [row];}
  return row?[row]:[];
 };
 const generate=async(at)=>{generated++;return buildReport({now:at,content});};
 const options={read,generate,now,clock};
 failPatch=true;await assert.rejects(()=>persistWeek(options),/patch failed/);
 assert.equal(posts,1);assert.equal(row.verified_at,null);
 failPatch=false;const recovered=await persistWeek(options);assert(recovered.idempotent);assert(recovered.saved.verified_at);assert.equal(generated,1);
 const same=await persistWeek(options);assert(same.idempotent);assert.equal(posts,1);assert.equal(patches,2);assert.equal(generated,1);
 assert.deepEqual(await readWeek(read,'2026-12-06'),same.saved);
 await assert.rejects(()=>readWeek(read,'2026-12-07'),/invalid_week/);
 row={...row,report:{...row.report,week:'2026-12-13'}};
 await assert.rejects(()=>persistWeek(options),/weekly_record_invalid/);
 console.log('PASS weekly persistence, verified readback, partial sources, recovery, duplicate protection and Riyadh week validation');
})().catch(e=>{console.error(e);process.exitCode=1});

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

{
 const {window,summarize}=require('../src/lib/geo-business-evidence.cjs');
 const now=Date.parse('2026-12-09T00:00:00Z'),day=86400000,end=now-3*day;
 const dates=Array.from({length:28},(_,i)=>new Date(end-(27-i)*day).toISOString().slice(0,10));
 const totals=dates.map(metric_date=>({metric_date,clicks:1,impressions:5}));
 const coverage=dates.map(metric_date=>({metric_date,status:'success_with_data'}));
 assert.equal(window(totals,coverage,end).complete,true);
 assert.equal(window(totals,coverage.map((r,i)=>i===0?{...r,status:'success_no_data'}:r),end).complete,false);
 assert.equal(window(totals.slice(1),coverage,end).complete,false);
 assert.equal(window(totals.slice(1),coverage.map((r,i)=>i===0?{...r,status:'success_no_data'}:r),end).complete,true);
 const input={slot:new Date(now).toISOString(),totals,coverage,publications:[],leads:[],ai:[]};
 const epoch=days=>[{id:1,lead_tracking_started_at:new Date(now-days*day).toISOString()}];
 const partial=summarize({...input,epochs:epoch(20)});
 assert.equal(partial.recorded_leads_28d,0);assert.equal(partial.lead_tracking.status,'partial_window');assert.equal(partial.lead_tracking.covered_days,20);
 assert.equal(summarize({...input,epochs:epoch(30)}).lead_tracking.status,'complete_window');
 assert.equal(summarize({...input,epochs:[]}).lead_tracking.status,'unavailable');
 assert.equal(summarize({...input,epochs:epoch(-1)}).lead_tracking.status,'unavailable');
 assert.equal(summarize({...input,epochs:epoch(20),leads:[{event_id:'x',occurred_at:new Date(now-21*day).toISOString()}]}).lead_tracking.status,'unavailable');
 console.log('PASS verified lead tracking coverage, missing epoch, inconsistent dates and contradictory finalized GSC receipts');
}

{
 const {remainingWork}=require('./weekly-report-core.cjs');
 const now=new Date('2026-12-09T00:00:00Z');
 const row={entity_id:'2026-12-08T21:00:00Z',created_at:'2026-12-08T21:04:36.589Z',metadata:{run_id:'fixture',audit:{status:'saved_partial_audit',remaining:371},review:{translation:{status:'translations_saved',remainingMissing:296},goal_progress:{status:'checked',active:289,portfolio_saved:true,portfolio:{reviewed:289,needs_scope:284},scope_receipt_status:'available',scope_prepared:20,work_packages:{packages:16}}}}};
 const result=remainingWork([row],now);
 assert.equal(result.translation_remaining,296);assert.equal(result.audit_remaining,371);assert.equal(result.goals_open,289);assert.equal(result.goals_need_scope,284);assert.equal(result.prepared_scopes,20);assert.equal(result.work_packages,16);assert.equal(result.stale,false);
 const fail=structuredClone(row);fail.metadata.audit={status:'audit_unavailable',remaining:0};fail.metadata.review.translation={status:'save_unconfirmed',remainingMissing:0};fail.metadata.review.goal_progress.portfolio_saved=false;
 const unavailable=remainingWork([fail],now);
 assert.equal(unavailable.translation_remaining,null);assert.equal(unavailable.audit_remaining,null);assert.equal(unavailable.goals_open,null);
 assert.equal(remainingWork([row],new Date('2026-12-09T06:00:00Z')).stale,true);
 assert.equal(remainingWork([row],new Date('2026-12-08T21:00:00Z')),null);
 assert.equal(remainingWork([row,row],now),null);assert.equal(remainingWork([],now),null);
 console.log('PASS remaining-work metrics from persisted central receipt, missing stages not zero, stale and future receipt guards');
}

{
 const {riyadhWeek,savedSnapshot}=require('../src/lib/weekly-report-view.cjs');
 for(const iso of ['2026-11-21T20:59:59Z','2026-11-21T21:00:00Z','2026-12-31T21:00:00Z']){
  const date=new Date(iso);
  assert.equal(riyadhWeek(date),weekKey(date));
 }
 const week='2026-12-13', generated='2026-12-13T06:00:06.736Z', verified='2026-12-13T06:00:13.808Z';
 const report={schemaVersion:1,week,generatedAt:generated,metrics:{remainingWork:{stale:true,translation_remaining:null}}};
 const saved={week_key:week,generated_at:generated,verified_at:verified,report};
 assert.deepEqual(savedSnapshot({saved},week),{kind:'verified',report,verifiedAt:verified});
 assert.deepEqual(savedSnapshot({saved:null},week),{kind:'missing'});
 assert.deepEqual(savedSnapshot({saved:{...saved,verified_at:null}},week),{kind:'pending'});
 for(const row of [undefined,{...saved,week_key:'2026-12-20'},{...saved,generated_at:'bad'},{...saved,verified_at:'bad'},{...saved,verified_at:'2026-12-12T23:00:00Z'},{...saved,report:{...report,week:'2026-12-20'}},{...saved,report:{...report,schemaVersion:2}},{...saved,report:{...report,generatedAt:verified}}]){
  assert.deepEqual(savedSnapshot({saved:row},week),{kind:'invalid'});
 }
 console.log('PASS saved weekly view: Riyadh week boundaries, verified, missing, pending and invalid snapshots');
}

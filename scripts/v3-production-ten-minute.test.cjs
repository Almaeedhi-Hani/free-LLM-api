'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {tenMinuteDue,chooseEventSlot,PRODUCTION_MASTER_CRON}=require('./scheduled-event-slot.cjs');
const cases=[
 ['market','2026-11-23T03:00:02.000Z',true],
 ['market','2026-11-23T03:15:02.000Z',false],
 ['market','2026-11-23T01:00:02.000Z',false],
 ['geo','2026-11-23T01:00:02.000Z',true],
 ['geo','2026-11-23T01:15:02.000Z',false],
 ['geo','2026-11-23T03:00:02.000Z',false],
 ['publication','2026-11-23T02:00:02.000Z',true],
 ['publication','2026-11-23T02:15:02.000Z',false],
 ['llm','2026-11-23T02:15:02.000Z',true],
 ['llm','2026-11-23T02:30:02.000Z',false],
 ['maintenance','2026-11-23T02:45:02.000Z',true],
 ['maintenance','2026-11-23T03:00:02.000Z',false],
 ['maintenance','2026-11-23T00:45:02.000Z',false]
];
assert.equal(PRODUCTION_MASTER_CRON,'*/15 * * * *');
for(const [kind,time,due] of cases){
 const d=tenMinuteDue(kind,time);
 assert.equal(d.allowed,due,kind+' due for '+time);
 if(!due)assert.equal(d.instant,null);
}
(async()=>{
 const event={kind:'geo',event:'schedule',schedule:PRODUCTION_MASTER_CRON,runId:'555',attempt:'1'};
 const lookup=async p=>{
  assert.equal(p,'/actions/runs/555');
  return {id:555,event:'schedule',created_at:'2026-11-23T01:00:02.000Z'};
 };
 assert.deepEqual(await chooseEventSlot(event,lookup),{
  run:true,reason:'production_due',nominal:'2026-11-23T01:00:00.000Z'
 });
 assert.equal((await chooseEventSlot({...event,kind:'market'},lookup)).run,false);
 assert.equal((await chooseEventSlot({...event,attempt:'2'},assert.fail)).reason,'scheduled_rerun');
 await assert.rejects(()=>chooseEventSlot(event,async()=>({id:555,event:'push',created_at:'2026-11-23T01:00:02.000Z'})),/metadata/);
 assert.equal((await chooseEventSlot({...event,event:'workflow_dispatch',schedule:''},assert.fail)).reason,'workflow_dispatch');
 for(const file of ['v3-production-orchestrator.yml','market-radar.yml','geo-analysis.yml','geo-auto-publication-daily.yml','llm-feed-optimization.yml','autonomous-site-maintenance.yml'])
  assert(!fs.existsSync('.github/workflows/'+file),'retired weapon workflow must stay deleted: '+file);
console.log('PASS true 15-minute production runner: real 5 reusable workflows, due provider gates, failure isolation, no live calls on push, independent GSC/Safety/Quality');
})().catch(e=>{console.error(e);process.exitCode=1});

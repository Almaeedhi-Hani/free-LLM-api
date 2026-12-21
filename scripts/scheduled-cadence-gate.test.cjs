'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {shouldRun,SWITCH_UTC}=require('./scheduled-cadence-gate.cjs');
const d=(s)=>new Date(s);
assert.equal(SWITCH_UTC,'2026-11-21T21:00:00.000Z','Sunday 22 Nov 00:00 KSA');
assert(shouldRun({now:d('2026-11-18T17:00:00Z'),slot:'even'}),'Wednesday 20:00 KSA');
assert(shouldRun({now:d('2026-11-18T18:00:00Z'),slot:'odd'}),'Wednesday 21:00 KSA');
assert(shouldRun({now:d('2026-11-21T19:00:00Z'),slot:'even'}),'Saturday 22:00 KSA');
assert(shouldRun({now:d('2026-11-21T20:00:00Z'),slot:'odd'}),'Saturday 23:00 KSA');
assert(!shouldRun({now:d('2026-11-21T20:00:00Z'),slot:'even'}),'Saturday wrong slot');
assert(shouldRun({now:d(SWITCH_UTC),slot:'even'}),'Sunday 00:00 KSA');
assert(!shouldRun({now:d('2026-11-21T23:00:00Z'),slot:'even'}),'Sunday 02:00 KSA skip');
assert(shouldRun({now:d('2026-11-22T01:00:00Z'),slot:'even'}),'Sunday 04:00 KSA');
assert(shouldRun({now:d('2026-11-21T22:00:00Z'),slot:'odd'}),'Sunday 01:00 KSA');
assert(!shouldRun({now:d('2026-11-22T00:00:00Z'),slot:'odd'}),'Sunday 03:00 KSA skip');
assert(shouldRun({now:d('2026-11-22T02:00:00Z'),slot:'odd'}),'Sunday 05:00 KSA');
assert(shouldRun({now:d('2026-11-29T13:00:00Z'),slot:'even'}),'four-hour mode persists');
assert(shouldRun({now:d('2026-11-25T05:00:00Z'),slot:'even',event:'workflow_dispatch'}),'manual may override cadence');
assert(shouldRun({now:d('2026-11-25T05:00:00Z'),slot:'even',event:'push'}),'workflow-file rollout may override');
assert.throws(()=>shouldRun({slot:'foo'}),/Invalid cadence slot/);
const retiredWorkflows=['v3-production-orchestrator.yml', 'geo-analysis.yml', 'geo-auto-publication-daily.yml', 'market-radar.yml', 'autonomous-site-maintenance.yml', 'llm-feed-optimization.yml'];
for(const f of retiredWorkflows) assert(!fs.existsSync('.github/workflows/'+f),'Retired weapon workflow must stay deleted: '+f);
for(const r of ['cron-agent','cron-central','cron-market','cron-unified','geo/auto-publication','geo/worker-notify']){
  const src=fs.readFileSync('src/app/api/'+r+'/route.ts','utf8');
  assert(src.includes('automation_retired')&&src.includes('status: 410'),'Retired route must stay 410: '+r);
}
require('./gsc-scheduled-slot.test.cjs');
console.log('PASS cadence gate units; retired weapon workflows stay deleted');

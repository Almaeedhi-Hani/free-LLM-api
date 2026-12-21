'use strict';
// Weapon retired 2026-12-20 (PR #635): GEO/publisher/radar workflows stay deleted.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const retiredWorkflows=['v3-production-orchestrator.yml', 'geo-analysis.yml', 'geo-auto-publication-daily.yml', 'market-radar.yml', 'autonomous-site-maintenance.yml', 'llm-feed-optimization.yml'];
for(const f of retiredWorkflows) assert(!fs.existsSync('.github/workflows/'+f),'Retired weapon workflow must stay deleted: '+f);
for(const r of ['cron-agent','cron-central','cron-market','cron-unified','geo/auto-publication','geo/worker-notify']){
  const src=fs.readFileSync('src/app/api/'+r+'/route.ts','utf8');
  assert(src.includes('automation_retired')&&src.includes('status: 410'),'Retired route must stay 410: '+r);
}
assert(fs.existsSync('.github/workflows/gsc-daily-sync.yml'),'GSC sync check workflow kept');
console.log('PASS secret weapon retired: GEO/publisher/radar workflows deleted, routes 410');

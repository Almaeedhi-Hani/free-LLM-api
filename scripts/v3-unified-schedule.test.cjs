'use strict';
// Weapon retired 2026-12-20 (PR #635): no orchestrator, no GitHub cron schedules.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const retiredWorkflows=['v3-production-orchestrator.yml', 'geo-analysis.yml', 'geo-auto-publication-daily.yml', 'market-radar.yml', 'autonomous-site-maintenance.yml', 'llm-feed-optimization.yml'];
for(const f of retiredWorkflows) assert(!fs.existsSync('.github/workflows/'+f),'Retired weapon workflow must stay deleted: '+f);
for(const r of ['cron-agent','cron-central','cron-market','cron-unified','geo/auto-publication','geo/worker-notify']){
  const src=fs.readFileSync('src/app/api/'+r+'/route.ts','utf8');
  assert(src.includes('automation_retired')&&src.includes('status: 410'),'Retired route must stay 410: '+r);
}
const dir='.github/workflows';
for(const f of fs.readdirSync(dir).filter(x=>/\.ya?ml$/.test(x))){
  const src=fs.readFileSync(dir+'/'+f,'utf8');
  assert(!/^  schedule:\s*$/m.test(src),'No GitHub native cron schedule may return: '+f);
}
for(const f of ['v3-phase2-safety-monitor.yml','v3-stage2-quality-watch.yml','gsc-daily-sync.yml'])
  assert(fs.existsSync(dir+'/'+f),'Independent check workflow kept: '+f);
console.log('PASS unified weapon schedule retired: orchestrator/stages deleted, no cron schedules, routes 410');

const fs=require('node:fs');const assert=require('node:assert');
// Weapon retired 2026-12-20: central cron route is a 410 stub and the
// orchestrator/radar workflows are deleted. Guard against resurrection.
const route=fs.readFileSync('src/app/api/cron-central/route.ts','utf8');
assert(route.includes('automation_retired')&&route.includes('410'),'cron-central must stay retired');
for(const f of ['v3-production-orchestrator.yml','geo-analysis.yml','geo-auto-publication-daily.yml','market-radar.yml','autonomous-site-maintenance.yml'])
 assert(!fs.existsSync('.github/workflows/'+f),'retired workflow must stay deleted: '+f);
console.log('PASS weapon retirement: central route retired, orchestrator workflows deleted');

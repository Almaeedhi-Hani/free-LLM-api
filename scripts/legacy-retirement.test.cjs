'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const nav=read('src/lib/admin/dashboard/navigation.ts');
for(const tab of ['agent','skill_development','goals','keywords','competitors','opportunities','runs','evidence'])assert(!nav.includes("key: '"+tab+"'"),'retired tab '+tab);
for(const f of ['src/components/GeoEngineMonitor.tsx','src/components/SkillDevelopment.tsx','src/components/UnifiedRunHistory.tsx','src/lib/geo-agent-orchestrator.ts','src/lib/market-intelligence.ts','scripts/install-geo-opencode.cjs','.github/workflows/v3-production-orchestrator.yml'])assert(!fs.existsSync(f),'retired '+f);
for(const path of ['cron-central','geo/auto-publication','admin/geo-engine','admin/market/radar','admin/geo-publication','admin/skill-development','admin/market/goals','admin/market/keywords','admin/weekly-report']){
 const s=read('src/app/api/'+path+'/route.ts');assert(s.includes('status: 410'));assert(!s.includes('fetch('));assert(!s.includes('@/lib/'));
}
assert(read('src/app/admin/dashboard/page.tsx').includes('<PackageRequestsAdmin'));
assert(read('src/components/ContentImpactCenter.tsx').includes('<InvestorConversionReport'));
assert(!read('src/components/ContentImpactCenter.tsx').includes('PublicationControls'));
console.log('PASS retired runtime and navigation, retained current analytics and leads');

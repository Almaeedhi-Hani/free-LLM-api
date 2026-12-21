'use strict';
// Weapon retired 2026-12-20: no auto-publication cadence; route 410, quota code kept.
const assert=require('node:assert/strict');
const fs=require('node:fs');
assert(!fs.existsSync('.github/workflows/geo-auto-publication-daily.yml'),'retired publisher workflow must stay deleted');
const route=fs.readFileSync('src/app/api/geo/auto-publication/route.ts','utf8');
assert(route.includes('automation_retired')&&route.includes('status: 410'),'auto-publication route retired 410');
const controls=['runner','policy-store','citations','official-evidence','types'].map(name=>fs.readFileSync('src/lib/geo/publication/'+name+'.ts','utf8')).join('\n');
assert(controls.includes('daily_limit')||controls.includes('maxDailyPages'),'publisher must obey database quota');
console.log('PASS GEO auto-publication retired: workflow deleted, route 410, DB quota code retained');

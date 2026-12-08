'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const route=fs.readFileSync('src/app/api/cron-central/route.ts','utf8');
const master=fs.readFileSync('.github/workflows/v3-production-orchestrator.yml','utf8');
const quality=fs.readFileSync('.github/workflows/v3-stage2-quality-watch.yml','utf8');
const radar=fs.readFileSync('.github/workflows/market-radar.yml','utf8');
assert.match(route,/timingSafeEqual/,'Signed Supabase clock required');
assert(route.includes('POST')&&route.includes('/api/cron-central')&&route.includes('createHmac'), 'Canonical HMAC method and path required');
assert.match(route,/mode==='capabilities'/,'Read-only diagnostic required');
assert.match(route,/mode==='one_test'/,'One explicit acceptance test required');
assert.match(route,/github_dispatch_token_missing/,'No successful fake all-system dispatch');
assert.match(route,/v3-production-orchestrator.yml/,'Reuse actual GitHub orchestrator, not fake success');
assert.match(route,/gsc-daily-sync.yml/,'Keep GSC collector');
assert.match(route,/v3-phase2-safety-monitor.yml/,'Keep safety watchdog');
assert.match(route,/v3-stage2-quality-watch.yml/,'Keep daily quality Evals');
assert.match(route,/threeHourSlots=\[0,3,6,9,12,15,18,21\]/,'Eight three-hour UTC slots required');
assert.match(route,/if\(m!==0\|\|!threeHourSlots.includes\(h\)\)return \[\]/,'One three-hour tick only');
assert.match(route,/\['W02','master','W04','safety','quality'\]/,'All production tasks dispatched on tick');
assert.match(route,/getUTCDay\(\)===0&&h===6/,'Sunday 09:00 Saudi weekly report');
assert.match(route,/weekly_report_readback_unverified/,'Weekly report must verify saved row');
assert.match(route,/recentRadarCompleted/,'Avoid Radar repeated provider usage');
assert.match(master,/inputs.source != 'supabase'/,'Supabase master must not duplicate Radar');
assert.match(master,/CENTRAL_SOURCE/,'Master reporting must accept centrally-owned Radar');
assert.match(master,/needs: \[production-preflight, market-radar\]/,'W01 dependency retained');
assert.match(master,/needs: \[production-preflight, geo-intelligence\]/,'W03 dependency retained');
assert.match(quality,/inputs.mode == 'live'/,'Quality must run on live scheduler dispatch');
assert.doesNotMatch(radar,/^  schedule:/m,'Native GitHub cron remains off');
for(const f of ['v3-production-orchestrator.yml','geo-analysis.yml','geo-auto-publication-daily.yml',
 'gsc-daily-sync.yml','llm-feed-optimization.yml','autonomous-site-maintenance.yml',
 'v3-stage2-quality-watch.yml','v3-phase2-safety-monitor.yml']){
 const c=fs.readFileSync('.github/workflows/'+f,'utf8');
 assert.doesNotMatch(c,/^  schedule:/m,f+' must not independently schedule');
}
console.log('PASS V3 single Supabase clock: signed bridge, real ordered master, GSC/safety/quality, quota and rollback guards');

const {centralRun,centralState,gscCoverage}=require('../src/lib/v3-central-health.cjs');
const slot='2026-11-24T21:00:00Z',at=Date.parse('2026-11-24T23:00:00Z');
const central={id:900,event:'workflow_dispatch',head_branch:'main',display_title:'Supabase central W04 '+slot,created_at:'2026-11-24T21:00:10Z',status:'completed',conclusion:'success'};
assert(centralRun(central,'W04'));
for(const patch of [{event:'push'},{event:'schedule'},{head_branch:'feature'},{display_title:'GSC sync (manual)'},{display_title:'Supabase central W04 2026-11-24T20:00:00Z'},{created_at:'2026-11-24T22:00:00Z'}])assert(!centralRun({...central,...patch},'W04'));
assert.equal(centralState([central],at,'W04').status,'healthy');
assert.equal(centralState([central,{...central,id:901,created_at:'2026-11-24T21:01:00Z',conclusion:'failure'}],at,'W04').status,'failed');
assert.equal(centralState([central],at+4*3600000,'W04').status,'stale');
assert.equal(centralState([{...central,status:'in_progress'}],at,'W04').status,'pending');
assert.equal(centralState([{...central,conclusion:'skipped'}],at,'W04').status,'unknown');
assert.equal(centralState([central],at,'master').status,'stale');
const saved={metric_date:'2026-11-21',checked_at:'2026-11-24T00:01:13Z',status:'success_with_data'};
assert.equal(gscCoverage(saved,'2026-11-24T23:59:00Z').state,'recent');
assert.equal(gscCoverage(saved,'2026-11-25T03:00:00Z').state,'pending');
assert.equal(gscCoverage(saved,'2026-11-25T06:00:00Z').state,'stale');
assert.equal(gscCoverage({...saved,status:'success_no_data'},'2026-11-24T23:59:00Z').state,'recent');
assert.equal(gscCoverage({...saved,status:'failed'},'2026-11-24T23:59:00Z').state,'failed');
assert.equal(gscCoverage({...saved,metric_date:'2026-11-23'},'2026-11-24T23:59:00Z').state,'unknown');
assert.match(route,/central_slot:slot/);
assert.match(master,/Supabase central master/);
assert.match(fs.readFileSync('.github/workflows/gsc-daily-sync.yml','utf8'),/Supabase central W04/);
console.log('PASS central source labels, latest failure, stale, pending and measured GSC daily coverage');

assert(route.includes("Number(req.headers.get('x-w02-cron-ts'))*1000"),'signed original timestamp rather than arrival minute');
assert(route.includes('radar_result_readback_unverified'),'verify actual saved Radar row');

assert(route.includes('const since=slot||'),'Radar deduplication starts at the authenticated central slot');
assert(route.includes('await callRadar(slot)'),'Current scheduled slot passed to Radar');

const admission=route.indexOf('await claimCentralSlot(slot)');
assert(admission>0&&admission<route.indexOf('runReviewEvidenceBatch().catch('),'Durable slot admission precedes model work');
assert(admission<route.indexOf('await callRadar(slot)'),'Durable slot admission precedes Radar');
assert(admission<route.indexOf('await dispatchGitHub(task,token,slot,externalWorkers)'),'Durable slot admission precedes GitHub dispatch');
assert(route.includes("status:'duplicate_or_unregistered_slot'")&&route.includes("reason:'central_claim_unconfirmed'"),'Refuse duplicate or uncertain admissions');
const recoverySql=fs.readFileSync('supabase/migrations/20261202225929_central_slot_admission_and_bounded_recovery.sql','utf8');
assert(recoverySql.includes('claimed_at IS NULL')&&recoverySql.includes('retry_request_id IS NULL'));
assert(recoverySql.includes('FOR UPDATE OF t')&&recoverySql.includes('r.status_code IN (502,503,504)'));
assert(recoverySql.includes('FROM PUBLIC, anon, authenticated, service_role')&&recoverySql.includes('TO service_role'));
assert(!recoverySql.includes('cron.alter_job'),'Prepare only; retry activation must follow a verified admission-aware deploy');
console.log('PASS central durable slot admission, bounded pre-admission recovery, service-only privileges and staged activation');

const worker=fs.readFileSync('scripts/geo-central-worker.cjs','utf8');
const notification=fs.readFileSync('src/app/api/geo/worker-notify/route.ts','utf8');
assert(route.includes("process.env.GEO_EXTERNAL_WORKERS_ENABLED==='true'")&&route.includes("mode==='tick'&&!externalWorkers?runReviewEvidenceBatch()")&&route.includes("mode==='tick'&&!externalWorkers?review.then"));
assert(route.includes("if(externalWorkers&&task==='W02')")&&route.includes("{external_workers:'true'}"));
assert(worker.includes("insertReceipt(origins,env,slot,'claim'")&&worker.includes("worker_slot_already_claimed")&&worker.includes("GITHUB_RUN_ATTEMPT!=='1'"));
assert(worker.includes("runReviewEvidenceBatch(history.repair)")&&worker.includes("runGeoTranslations(slot,history.translation,drain)")&&worker.includes("runDrainGuideConsolidation(slot)")&&worker.includes("runPostPublicationAudit(slot,history.audit,auditBudget,auditSelection)")&&worker.includes("const auditSelection=drain.active&&auditBudget===4?6:4;")&&worker.includes("const auditBudget=semanticPlan?.pending?3:4;")&&worker.includes("reconcileGrowthGoals("));
assert(worker.includes("historicalPerformance(rows,Date.parse(slot))")&&worker.includes("GEO_ADAPTIVE_PROVIDER_ROUTING_ENABLED===\'true\'")&&worker.includes("limit=32"),"Bounded historical read remains opt-in");
assert(worker.indexOf("await insertReceipt(origins,env,slot,\'claim\'")<worker.indexOf("historicalPerformance(rows,Date.parse(slot))"),"History follows durable admission");
assert(worker.indexOf("await insertReceipt(origins,env,slot,'claim'")<worker.indexOf("workers.runRadar("));
assert(notification.includes("receiptId(body.slot,'summary')")&&notification.includes("runTelegramTick(body.slot,report.review,report.audit)"));
assert(fs.readFileSync('src/lib/telegram-ops-notifier.ts','utf8').includes('storedAudit??await runPostPublicationAudit(now)'));
assert(master.includes('external_workers:')&&master.includes('--preflight')&&master.includes("if: github.event_name == 'push'"));
const {validSlot,receiptId,readyCredentials}=require('../src/lib/geo-external-worker-contract.cjs');
const slotTime='2026-12-03T18:00:00Z',slotNow=Date.parse('2026-12-03T18:10:00Z');
assert(validSlot(slotTime,slotNow));assert(!validSlot('2026-12-03T19:00:00Z',slotNow));assert(!validSlot(slotTime,slotNow+10800000));
assert.notEqual(receiptId(slotTime,'claim'),receiptId(slotTime,'summary'));
assert.equal(receiptId(slotTime,'claim'),receiptId(slotTime,'claim'));
assert.match(receiptId(slotTime,'claim'),/^[a-f0-9-]{36}$/);
assert.deepEqual(readyCredentials({GEO_API_KEY:'fixture',GEO_API_URL:'fixture'}),['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY']);
console.log('PASS staged external worker, durable receipts, no double review or Radar, no new schedule, notification reuses stored audit');

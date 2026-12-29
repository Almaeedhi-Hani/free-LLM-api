const assert=require('node:assert/strict');
const {reportFilters,summarizeReport}=require('../.investor-report-test-build/investor-report.js');
assert(reportFilters('30','ar','company-formation'));
assert(!reportFilters('365','all','all'));
assert(!reportFilters('30','all','constructor'));
const base={day:'2026-11-25',page:'company-formation',locale:'ar'};
const summary=summarizeReport({from:base.day,to:base.day,firstRecordedDay:base.day,signals:[{...base,event:'page_view',total:10},{...base,event:'whatsapp_click',total:2},{...base,event:'call_click',total:1}],requests:[{...base,total:1}]});
assert.equal(summary.contacts,3);assert.equal(summary.requests,1);assert.equal(summary.ratio,30);
assert.equal(summary.daysWithPageViews,1);
const sparse=summarizeReport({signals:[
 {...base,event:'page_view',total:5},{...base,locale:'en',event:'page_view',total:3},
 {...base,day:'2026-11-27',event:'call_click',total:1},
 {...base,day:'2026-11-29',event:'page_view',total:1},
],requests:[{...base,day:'2026-11-26',total:1}]});
assert.equal(sparse.daysWithPageViews,2,'count distinct days with views, not contact/request-only or absent days');
assert.equal(summarizeReport({signals:[],requests:[{...base,total:1}]}).daysWithPageViews,0);

assert.equal(summary.byPage['company-formation'].requests,1);
assert.equal(summarizeReport({signals:[],requests:[]}).ratio,null);
const aggregated=summarizeReport({signals:[{...base,event:'page_view',total:7},{...base,locale:'en',event:'page_view',total:5}],requests:[],aiReferrals:[{day:base.day,source:'chatgpt.com',total:4},{day:'2026-11-26',source:'chatgpt.com',total:3},{day:base.day,source:'claude.ai',total:2}]});
assert.equal(aggregated.totals.page_view,12,'SUM(total) over daily rows, not row count');
assert.equal(aggregated.aiReferrals,9,'SUM(total) for AI referrals');
assert.equal(aggregated.aiReferralsBySource['chatgpt.com'],7);
assert(reportFilters('30','zh','chinese-investor-guide'));
for(const lang of ['ur','hi','bn'])assert(reportFilters('30',lang,'corporate-bank-account'));
const byLang=summarizeReport({signals:[{day:base.day,page:'corporate-bank-account',locale:'ur',event:'page_view',total:4},{day:base.day,page:'corporate-bank-account',locale:'hi',event:'whatsapp_click',total:2},{day:base.day,page:'home',locale:'bn',event:'call_click',total:1}],requests:[{day:base.day,page:'corporate-bank-account',locale:'ur',total:1},{day:base.day,page:'packages',locale:'bn',total:2}]});
assert.equal(byLang.byLocale.ur.views,4);assert.equal(byLang.byLocale.ur.requests,1);
assert.equal(byLang.byLocale.hi.contacts,2);assert.equal(byLang.byLocale.bn.contacts,1);assert.equal(byLang.byLocale.bn.requests,2);
const mig2=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','supabase','migrations','20261229020000_investor_ur_hi_bn_analytics.sql'),'utf8');
assert(/^BEGIN;$/m.test(mig2)&&/^COMMIT;$/m.test(mig2),'ur/hi/bn migration runs in one transaction');
assert(mig2.includes("'ur','hi','bn'")&&mig2.includes('corporate-bank-account'));
assert(!mig2.includes('total=total-1')&&!mig2.includes('DELETE FROM'),'migration never zeroes or deletes customer rows');
assert(mig2.includes('localeMeasurementStart')&&mig2.includes("'ur','2026-12-29'"));
const separated=summarizeReport({signals:[{...base,event:'page_view',total:5}],testSignals:[{...base,event:'page_view',total:3},{...base,event:'whatsapp_click',total:1}],requests:[]});
assert.equal(separated.totals.page_view,5,'test events excluded from customer totals');
assert.equal(separated.testTotals.page_view,3);assert.equal(separated.testTotals.whatsapp_click,1);
const migration=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','supabase','migrations','20261229010000_chinese_guide_analytics.sql'),'utf8');
assert(!migration.includes('total=total-1'),'migration never decrements or zeroes a customer row');
assert(migration.includes('AND s.total=1'),'migration removes only rows holding exactly the documented test unit');
assert(!migration.includes('total>1'),'migration leaves possibly mixed rows completely untouched');
assert(migration.includes('NOT EXISTS'),'migration skips keys already moved to the test table');
assert(/^BEGIN;$/m.test(migration)&&/^COMMIT;$/m.test(migration),'migration runs in one transaction');
console.log('PASS investor report counters and distinct confirmed requests');

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const {weekKey}=require('./weekly-report-core.cjs');
const source=fs.readFileSync('src/app/admin/weekly-report/page.tsx','utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText;
const fields={
 translation_remaining:'الترجمات المتبقية',audit_remaining:'عناصر التدقيق المتبقية',goals_open:'الأهداف المفتوحة',
 goals_need_scope:'الأهداف التي تحتاج تحديد نطاق',prepared_scopes:'النطاقات المعدة للمراجعة',work_packages:'حزم العمل المسجلة'
};
function render(report,verified){
 const states=['',report,'',false,verified||null],exports={};let i=0;
 vm.runInNewContext(compiled,{exports,require:name=>{
  if(name==='react')return {useState:()=>[states[i++],()=>{throw Error('No render-time mutations');}]};
  if(name==='react/jsx-runtime')return require(name);
  throw Error('Unexpected UI dependency');
 }});
 const html=renderToStaticMarkup(React.createElement(exports.default));
 assert.equal(i,5);return html;
}
function check(report,verified){
 const rw=report?.metrics?.remainingWork;assert(rw,'remaining-work snapshot required');
 assert.equal(rw.source,'geo_external_worker_summary');assert(Number.isFinite(Date.parse(rw.slot)));
 assert(Number.isFinite(Date.parse(rw.saved_at)));assert.equal(typeof rw.stale,'boolean');
 const html=render(report,verified);
 for(const [key,label] of Object.entries(fields)){
  const value=rw[key];assert(value===null||Number.isSafeInteger(value)&&value>=0,'Invalid metric '+key);
  assert(html.includes('<p>'+label+'</p><strong class="text-2xl">'+(value??'غير متاح')+'</strong>'),'Missing exact rendered field '+key);
 }
 assert(html.includes(rw.slot));assert(html.includes(rw.stale?'القراءة قديمة':'قراءة محفوظة'));
 assert(html.includes('إعداد نطاق أو تسجيل حزمة لا يعني اكتمال الهدف'));
 assert(html.includes(verified?'تم التحقق من التقرير المحفوظ':'معاينة غير محفوظة في هذه الجلسة'));
 return rw;
}
const fixture={week:'2026-12-13',generatedAt:'2026-12-13T06:00:06Z',metrics:{remainingWork:{source:'geo_external_worker_summary',slot:'2026-12-13T00:00:00.000Z',saved_at:'2026-12-13T00:04:04Z',stale:true,translation_remaining:164,audit_remaining:505,goals_open:289,goals_need_scope:284,prepared_scopes:20,work_packages:16}}};
check(fixture,'2026-12-13T06:00:13Z');
check({...fixture,metrics:{remainingWork:{...fixture.metrics.remainingWork,stale:false,translation_remaining:null,audit_remaining:null}}},null);
assert(render({...fixture,metrics:{}},null).includes('لا توجد قراءة موثقة للأعمال المتبقية'));
console.log('PASS actual weekly report UI: six exact backlog values, stale/unknown, and saved versus preview status');
async function live(){
 const secret=process.env.REPORT_SECRET;
 if(!secret){console.log('LIVE_WEEKLY_REPORT_PROOF unavailable: existing report credential not configured');process.exitCode=1;return;}
 const base='https://free-llm-api-1-didl.onrender.com';
 const endpoint='/api/admin/weekly-report';
 async function get(suffix='',auth=true){
  const res=await fetch(base+endpoint+suffix,{method:'GET',redirect:'error',cache:'no-store',
   headers:auth?{'x-admin-secret':secret}:{},signal:AbortSignal.timeout(35000)});
  if(!auth){assert.equal(res.status,401,'anonymous report GET must be denied');return null;}
  if(!res.ok)throw Error('Authenticated report HTTP '+res.status);
  return res.json();
 }
 await get('',false);
 const key=weekKey(new Date());
 const {saved}=await get('?saved=1&week='+encodeURIComponent(key));
 assert(saved&&saved.week_key===key&&saved.report?.week===key&&saved.report?.schemaVersion===1,'Verified saved report absent');
 assert(Number.isFinite(Date.parse(saved.verified_at))&&Date.parse(saved.verified_at)>=Date.parse(saved.generated_at));
 assert.equal(Date.parse(saved.report.generatedAt),Date.parse(saved.generated_at));
 const snapshot=check(saved.report,saved.verified_at);
 const {report}=await get();
 assert(report?.week===key&&report.schemaVersion===1,'Live preview invalid');
 const preview=check(report,null);
 assert(Object.keys(fields).every(k=>Number.isSafeInteger(preview[k])),'Live preview backlog unavailable');
 assert.equal(preview.stale,false,'Live preview does not have fresh central receipt');
 // Re-read saved report to prove preview did not overwrite it.
 const again=(await get('?saved=1&week='+encodeURIComponent(key))).saved;
 assert.deepEqual(again,saved,'GET preview changed saved report');
 console.log('LIVE_WEEKLY_REPORT_PROOF '+JSON.stringify({week:key,verified_at:saved.verified_at,snapshot,preview,anonymous_status:401,method:'GET_only',saved_unchanged:true,rendered:true}));
}
if(process.argv.includes('--live-read-only'))live().catch(e=>{console.error('LIVE_WEEKLY_REPORT_PROOF failed:',e?.message?.slice(0,180)||'unavailable');process.exitCode=1});

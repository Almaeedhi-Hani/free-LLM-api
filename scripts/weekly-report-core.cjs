'use strict';
/** Pure, deterministic weekly snapshot. Unknown sources are never interpreted as zero. */
const TZ='Asia/Riyadh';
function weekKey(date){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const get=k=>Number(parts.find(p=>p.type===k).value);
 const utc=Date.UTC(get('year'),get('month')-1,get('day'));
 // Saudi business week starts Sunday.
 const sunday=utc-new Date(utc).getUTCDay()*86400000;
 return new Date(sunday).toISOString().slice(0,10);
}
function tally(items,status){
 if(!Array.isArray(items))return null;
 return items.filter(x=>x&&x.status===status).length;
}
function buildReport({now=new Date(),content,systems={}}){
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw new Error('Invalid report date');
 if(!content||typeof content!=='object')throw new Error('Persisted content is required');
 const keys=['GEO','GSC','Market Radar','Publishing','AI Visibility','Watchdog'];
 const health=keys.map(name=>{
   const s=systems[name];
   return {name,status:s?.status??'unavailable',lastAttempt:s?.lastAttempt??null,lastSuccess:s?.lastSuccess??null,reason:s?.reason??null,source:s?.source??null};
 });
 return {
  schemaVersion:1,week:weekKey(now),generatedAt:now.toISOString(),timezone:TZ,
  source:{kind:'persisted-content-store',updatedAt:content.updatedAt??null},
  editorial:{approved:tally(content.editorialItems,'approved'),rejected:tally(content.editorialItems,'rejected'),pending:tally(content.editorialItems,'pending')},
  faqDrafts:{approved:tally(content.drafts,'approved'),rejected:tally(content.drafts,'rejected'),pending:tally(content.drafts,'pending')},
  health,
  metrics:{gsc:null,marketRadar:null,aiVisibility:null,quotas:null,publishedLinks:null},
  warnings:['External system measurements unavailable until persisted source adapters are connected'],
  deliveryStatus:'generated_not_verified'
 };
}
// Shared by the existing authenticated admin endpoint and the trusted
// central worker. No provider calls, extra clock or schema change.
const {readImpact}=require('../src/lib/geo-business-evidence.cjs');
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function validWeek(key){
 if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))return false;
 const t=Date.parse(key+'T12:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===key&&weekKey(new Date(t))===key;
}
async function generateReport({read,getContent,now=new Date(),property='https://free-llm-api-1-didl.onrender.com/',business}){
 const content=await getContent();
 const bounded=async(suffix,limit)=>{
  try{const rows=await read(suffix);return Array.isArray(rows)&&rows.length<=limit?rows:null;}catch{return null;}
 };
 const [runs,opportunities,impact]=await Promise.all([
  bounded('analysis_runs?select=run_type,status,started_at,finished_at,error&order=started_at.desc&limit=150',150),
  bounded('opportunities?select=title,priority,status,score&order=score.desc&limit=10',10),
  business&&business.version===1?Promise.resolve(business):readImpact({slot:now.toISOString(),read,property}).catch(()=>null)
 ]);
 const systems={};
 for(const [name,aliases] of Object.entries({'GEO':['full','geo'],'Market Radar':['radar','market_radar','market-radar'],'GSC':['gsc']})){
  const matching=(runs||[]).filter(r=>aliases.includes(String(r.run_type||'').toLowerCase()));
  const last=matching[0],success=matching.find(r=>['success','completed'].includes(r.status));
  if(last)systems[name]={status:last.status,lastAttempt:last.started_at,lastSuccess:success?.finished_at??null,reason:last.error?'recorded_run_error':null,source:'analysis_runs'};
 }
 const report=buildReport({now,content,systems});
 report.sources={runs:'analysis_runs',impact:'stored_property_totals_and_confirmed_events',opportunities:'opportunities'};
 report.runSummary=runs?.slice(0,30).map(({run_type,status,started_at,finished_at,error})=>({run_type,status,started_at,finished_at,error:error?'recorded_run_error':null}))??null;
 report.metrics.gsc=impact?.current?{...impact.current,previous:impact.previous??null,comparable:impact.comparable===true,delta:impact.comparable?impact.delta:null,note:'28-day property totals; partial coverage is not a complete total.'}:null;
 report.metrics.publishedLinks=Number.isSafeInteger(impact?.published_events_28d)?{published:impact.published_events_28d,windowDays:28}:null;
 report.metrics.aiVisibility=Number.isSafeInteger(impact?.documented_ai_samples_28d)?{sampleSize:impact.documented_ai_samples_28d,cited:impact.documented_ai_cited_28d??null,windowDays:28,source:'manual_documented'}:null;
 report.metrics.leads=Number.isSafeInteger(impact?.recorded_leads_28d)?{recorded:impact.recorded_leads_28d,windowDays:28,tracking:impact.lead_tracking??{status:'unavailable',started_at:null,covered_days:null},causalProof:false}:null;
 report.metrics.opportunities=opportunities;
 report.warnings=[];
 if(!runs)report.warnings.push('Analysis run records unavailable');
 if(!report.metrics.gsc?.complete||!report.metrics.gsc?.comparable)report.warnings.push('GSC 28-day comparison incomplete or unavailable');
 if(!report.metrics.publishedLinks)report.warnings.push('Publication events unavailable');
 if(!report.metrics.aiVisibility)report.warnings.push('Documented AI observation source unavailable');
 else if(!report.metrics.aiVisibility.sampleSize)report.warnings.push('No documented AI samples recorded in this window');
 if(!report.metrics.leads)report.warnings.push('Lead event source unavailable');
 else if(report.metrics.leads.tracking.status!=='complete_window')report.warnings.push('Lead tracking does not cover a verified full 28-day window; recorded events are not all customer requests.');
 if(opportunities===null)report.warnings.push('Opportunity sample unavailable');
 report.warnings.push('Provider balances and unobserved system statuses are unavailable unless independently verified. No model requests or inferred causality.');
 return report;
}
async function readWeek(read,key){
 if(!validWeek(key))throw Error('invalid_week');
 const rows=await read('weekly_reports?'+new URLSearchParams({week_key:'eq.'+key,select:'week_key,report,generated_at,verified_at',limit:'2'}));
 if(!Array.isArray(rows)||rows.length>1)throw Error('weekly_readback_invalid');
 const row=rows[0];
 if(!row)return null;
 const generated=Date.parse(row.generated_at);
 if(row.week_key!==key||row.report?.schemaVersion!==1||row.report?.week!==key||
  !Number.isFinite(generated)||Date.parse(row.report.generatedAt)!==generated||
  weekKey(new Date(generated))!==key||
  row.verified_at!=null&&(!Number.isFinite(Date.parse(row.verified_at))||Date.parse(row.verified_at)<generated))throw Error('weekly_record_invalid');
 return row;
}
async function persistWeek({read,generate,now=new Date(),clock=()=>new Date()}){
 const key=weekKey(now);
 let row=await readWeek(read,key),idempotent=!!row;
 if(row?.verified_at)return {saved:row,idempotent:true};
 if(!row){
  const report=await generate(now);
  if(report?.schemaVersion!==1||report.week!==key||Date.parse(report.generatedAt)!==now.getTime())throw Error('weekly_generation_invalid');
  const inserted=await read('weekly_reports?on_conflict=week_key',{
   method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},
   body:JSON.stringify({week_key:key,report,generated_at:report.generatedAt})
  });
  if(!Array.isArray(inserted)||inserted.length>1||inserted.length===1&&inserted[0].week_key!==key)throw Error('weekly_insert_unconfirmed');
  idempotent=inserted.length===0;
  row=await readWeek(read,key);
  if(!row||!idempotent&&canonical(row.report)!==canonical(report))throw Error('weekly_insert_readback_failed');
  if(row.verified_at)return {saved:row,idempotent};
 }
 const snapshot=canonical(row.report),verifiedAt=clock().toISOString();
 if(Date.parse(verifiedAt)<Date.parse(row.generated_at))throw Error('weekly_clock_invalid');
 const patched=await read('weekly_reports?'+new URLSearchParams({week_key:'eq.'+key,generated_at:'eq.'+row.generated_at,verified_at:'is.null'}),{
  method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({verified_at:verifiedAt})
 });
 if(!Array.isArray(patched)||patched.length>1||patched.length===1&&patched[0].week_key!==key)throw Error('weekly_verification_unconfirmed');
 const saved=await readWeek(read,key);
 if(!saved?.verified_at||canonical(saved.report)!==snapshot||Date.parse(saved.generated_at)!==Date.parse(row.generated_at))throw Error('weekly_verification_readback_failed');
 return {saved,idempotent};
}
module.exports={weekKey,validWeek,buildReport,generateReport,readWeek,persistWeek};

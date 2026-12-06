'use strict';
// Read-only evidence from one property and finalized dates. Separate sampled
// totals from comparable complete windows; no causality or inferred leads.
const DAY=86400000, nat=v=>Number.isSafeInteger(v)&&v>=0;
const iso=t=>new Date(t).toISOString().slice(0,10);
function window(rows,coverage,end){
 const dates=Array.from({length:28},(_,i)=>iso(end-(27-i)*DAY)),set=new Set(dates);
 if(!Array.isArray(rows)||!Array.isArray(coverage)||rows.length>=1000||coverage.length>=1000)return null;
 const by=new Map(),final=new Map();
 for(const r of rows){if(!set.has(r?.metric_date))continue;if(by.has(r.metric_date)||!nat(r.clicks)||!nat(r.impressions)||r.clicks>r.impressions)return null;by.set(r.metric_date,r);}
 for(const r of coverage){if(!set.has(r?.metric_date))continue;if(final.has(r.metric_date))return null;final.set(r.metric_date,r.status);}
 let clicks=0,impressions=0,observed=0,finalized=0;
 for(const d of dates){
  const row=by.get(d),status=final.get(d);
  if(status==='success_with_data'||status==='success_no_data')finalized++;
  if(row){clicks+=row.clicks;impressions+=row.impressions;observed++;}
  else if(status==='success_no_data')observed++;
 }
 if(!nat(clicks)||!nat(impressions))return null;
 return {from:dates[0],to:dates[27],clicks,impressions,observed_days:observed,finalized_days:finalized,complete:observed===28&&finalized===28,ctr:impressions?Math.round(clicks/impressions*10000)/100:null};
}
function eventCount(rows,field,now,accept){
 if(!Array.isArray(rows)||rows.length>=1000)return null;
 const seen=new Set();let n=0;
 for(const r of rows){
  const at=Date.parse(r?.[field]),id=r?.id??r?.event_id;
  if(typeof id!=='string'||!id||seen.has(id)||!Number.isFinite(at)||at>now||at<now-28*DAY)return null;
  seen.add(id);if(accept(r))n++;
 }
 return n;
}
function summarize({slot,totals,coverage,publications,leads,ai}){
 const now=Date.parse(slot);if(!Number.isFinite(now))return {version:1,status:'unavailable'};
 const end=Math.floor(now/DAY)*DAY-3*DAY;
 const current=window(totals,coverage,end),previous=window(totals,coverage,end-28*DAY);
 const comparable=current?.complete===true&&previous?.complete===true;
 const published=eventCount(publications,'published_at',now,r=>r.status==='published');
 const requests=eventCount(leads,'occurred_at',now,()=>true);
 const documented=eventCount(ai,'observed_at',now,r=>r.verification_status==='manual_documented'&&['cited','mentioned','not_observed'].includes(r.result));
 const cited=eventCount(ai,'observed_at',now,r=>r.verification_status==='manual_documented'&&r.result==='cited');
 const status=comparable&&published!==null&&requests!==null&&documented!==null?'complete_data':'partial';
 return {version:1,status,source:'stored_property_totals_and_confirmed_events',current,previous,comparable,delta:comparable?{clicks:current.clicks-previous.clicks,impressions:current.impressions-previous.impressions}:null,published_events_28d:published,recorded_leads_28d:requests,documented_ai_samples_28d:documented,documented_ai_cited_28d:cited,causal_proof:false,added_inference_requests:0};
}
async function readImpact({slot,read,property}){
 const now=Date.parse(slot),end=Math.floor(now/DAY)*DAY-3*DAY,from=iso(end-55*DAY),to=iso(end),since=new Date(now-28*DAY).toISOString();
 const q=(table,params)=>read(table+'?'+new URLSearchParams(params).toString()).catch(()=>null);
 const p={property:'eq.'+property,and:'(metric_date.gte.'+from+',metric_date.lte.'+to+')',limit:'1000'};
 const range=field=>({and:'('+field+'.gte.'+since+','+field+'.lte.'+slot+')',limit:'1000'});
 const [totals,coverage,publications,leads,ai]=await Promise.all([
  q('gsc_daily_metrics',{...p,select:'metric_date,clicks,impressions',dimension:'eq.total'}),
  q('gsc_sync_day_outcomes',{...p,select:'metric_date,status'}),
  q('geo_publication_events',{...range('published_at'),select:'id,published_at,status'}),
  q('impact_lead_events',{...range('occurred_at'),select:'event_id,occurred_at'}),
  q('impact_ai_observations',{...range('observed_at'),select:'id,observed_at,verification_status,result'})
 ]);
 return summarize({slot,totals,coverage,publications,leads,ai});
}
module.exports={window,summarize,readImpact};

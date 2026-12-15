'use strict';

// Browser-safe Riyadh week calculation. Do not import the server report core.
function riyadhWeek(date){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const part=(type)=>Number(parts.find(p=>p.type===type).value);
 const midnight=Date.UTC(part('year'),part('month')-1,part('day'));
 return new Date(midnight-new Date(midnight).getUTCDay()*86400000).toISOString().slice(0,10);
}

function savedSnapshot(data,week){
 if(data?.saved===null)return {kind:'missing'};
 const row=data?.saved, report=row?.report;
 const generated=typeof row?.generated_at==='string'?Date.parse(row.generated_at):NaN;
 const inReport=typeof report?.generatedAt==='string'?Date.parse(report.generatedAt):NaN;
 if(row?.week_key!==week||report?.week!==week||report?.schemaVersion!==1||!Number.isFinite(generated)||generated!==inReport)return {kind:'invalid'};
 if(row.verified_at===null)return {kind:'pending'};
 const verified=typeof row.verified_at==='string'?Date.parse(row.verified_at):NaN;
 if(!Number.isFinite(verified)||verified<generated)return {kind:'invalid'};
 return {kind:'verified',report,verifiedAt:row.verified_at};
}

module.exports={riyadhWeek,savedSnapshot};

'use strict';
// Separate unresolved work from work eligible to run now. No model/network
// calls here. A new copy version resets backoff. Stable unresolved copies
// get exponential cooldown, while fresh inventory retains three of four slots.
const HOUR=3600000;
const unresolved=r=>r?.status==='uncertain'||r?.status==='source_unavailable';
function planAuditQueue(rows,records,nowMs,limit=4){
 const cap=Math.max(0,Math.min(4,Math.floor(limit)||0));
 const result={selected:[],outstanding:0,ready:0,cooling:0,freshSelected:0,retrySelected:0};
 if(!Number.isFinite(nowMs)||!Array.isArray(rows)||!Array.isArray(records))return result;
 const history=new Map();
 for(const r of records){
  const at=Date.parse(r?.checked_at);
  if(typeof r?.key!=='string'||!Number.isFinite(at)||at>nowMs)continue;
  if(!history.has(r.key))history.set(r.key,[]);
  history.get(r.key).push({r,at});
 }
 const fresh=[],retry=[],seen=new Set();
 for(const row of rows){
  if(!row||typeof row.key!=='string'||typeof row.digest!=='string'||seen.has(row.key))continue;
  seen.add(row.key);
  const past=(history.get(row.key)||[]).sort((a,b)=>b.at-a.at);
  const latest=past[0],p=latest?.r;
  if(!p||p.digest!==row.digest){
   fresh.push({row,at:0});result.outstanding++;continue;
  }
  if(unresolved(p)){
   result.outstanding++;
   let streak=0;
   const seenSlots=new Set();
   for(const h of past){
    if(h.r.digest!==row.digest||!unresolved(h.r))break;
    const slot=Math.floor(h.at/(3*HOUR));
    if(!seenSlots.has(slot)){seenSlots.add(slot);streak++;}
   }
   const base=p.status==='source_unavailable'?12:6;
   const cooldown=Math.min(48,base*2**Math.max(0,Math.min(4,streak-1)))*HOUR;
   if(nowMs-latest.at<cooldown){result.cooling++;continue;}
   retry.push({row,at:latest.at});continue;
  }
  if(!['repaired','no_issue_found'].includes(p.status)||nowMs-latest.at>=30*24*HOUR){
   result.outstanding++;fresh.push({row,at:latest.at});
  }
 }
 const order=(a,b)=>a.at-b.at||Number(!!b.row.hasImprovement)-Number(!!a.row.hasImprovement)||a.row.key.localeCompare(b.row.key);
 fresh.sort(order);retry.sort(order);
 result.ready=fresh.length+retry.length;
 // If there are fresh items, at most one unresolved retry takes priority.
 // Otherwise use the available slots on eligible retry work.
 if(cap&&retry.length&&fresh.length){result.selected.push(retry.shift().row);result.retrySelected++;}
 // One eligible route improvement gets a fresh-work slot even when the
 // other new items have never been inspected. No bypass of retry cooldown.
 if(result.selected.length<cap){
  const i=fresh.findIndex(x=>x.row.hasImprovement===true);
  if(i>=0){result.selected.push(fresh.splice(i,1)[0].row);result.freshSelected++;}
 }
 while(result.selected.length<cap&&fresh.length){result.selected.push(fresh.shift().row);result.freshSelected++;}
 while(result.selected.length<cap&&retry.length){result.selected.push(retry.shift().row);result.retrySelected++;}
 return result;
}
module.exports={planAuditQueue};

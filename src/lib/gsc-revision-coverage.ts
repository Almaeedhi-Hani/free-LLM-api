const DAY=86400000;
type Revision={id:string;target_path:string;published_at:string;status?:string};
export type RevisionCoverageContext={dayOutcomes?:readonly {metric_date:string;status:string}[];revisions?:readonly Revision[]};
export type RevisionCoverage={before:{expected:number;observed:number;finalized:number|null};after:{expected:number;observed:number;finalized:number|null};overlapping_revisions:number|null};
const dayOf=(t:string)=>{const n=Date.parse(t);return Number.isFinite(n)?Math.floor(n/DAY)*DAY:NaN};
const iso=(t:number)=>new Date(t).toISOString().slice(0,10);
const path=(v:string)=>v.replace(/\/$/,'')||'/';
/** Separate finalized collection days from actual page observations. */
export function revisionCoverage(event:Revision,rows:readonly {metric_date:string}[],days:number,context:RevisionCoverageContext):RevisionCoverage{
 const start=dayOf(event.published_at);
 const dates=(from:number,to:number)=>Array.from({length:to-from+1},(_,i)=>iso(start+(from+i)*DAY));
 const before=dates(-days,-1),after=dates(1,days);
 const observed=new Set(rows.map(r=>r.metric_date));
 const finalized=new Set((context.dayOutcomes||[]).filter(d=>d.status==='success_with_data'||d.status==='success_no_data').map(d=>d.metric_date));
 const period=(ds:string[])=>({expected:ds.length,observed:ds.filter(d=>observed.has(d)).length,finalized:context.dayOutcomes?ds.filter(d=>finalized.has(d)).length:null});
 const overlap=context.revisions?context.revisions.filter(e=>e.id!==event.id&&path(e.target_path)===path(event.target_path)&&Number.isFinite(dayOf(e.published_at))&&dayOf(e.published_at)>=start-days*DAY&&dayOf(e.published_at)<=start+days*DAY).length:null;
 return {before:period(before),after:period(after),overlapping_revisions:overlap};
}
export function finalizedWindows(c:RevisionCoverage){return c.before.finalized===c.before.expected&&c.after.finalized===c.after.expected}
export function rankableWindows(c:RevisionCoverage){return finalizedWindows(c)&&c.before.observed===c.before.expected&&c.after.observed===c.after.expected&&c.overlapping_revisions===0}

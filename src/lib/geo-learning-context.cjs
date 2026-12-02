'use strict';
// Existing stored outcomes only. No raw reviewer text, provider output,
// personal information, inferred causation, additional network/model calls.
const PERIOD=10800000;
const normalizeTitle=v=>String(v||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();
function sameGoal(a,b){
 return !!normalizeTitle(a?.title)&&normalizeTitle(a.title)===normalizeTitle(b?.title)&&(a.related_opportunity_id||null)===(b?.related_opportunity_id||null);
}
function measurable(g){
 const m=g?.success_metrics;
 return Array.isArray(m)&&m.length===1&&m[0]?.metric==='publish_linked_content'&&m[0]?.target==='1'&&typeof m[0]?.measurement==='string'&&m[0].measurement.startsWith('/');
}
function focusGoals(rows,nowMs,limit=3){
 const unique=rows.filter((g,i)=>!rows.slice(0,i).some(a=>sameGoal(a,g)));
 const rotate=list=>{if(!list.length)return [];const i=Math.max(0,Math.floor(nowMs/PERIOD))%list.length;return [...list.slice(i),...list.slice(0,i)]};
 return [...rotate(unique.filter(measurable)),...rotate(unique.filter(g=>!measurable(g)))].slice(0,limit);
}
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
function learningSnapshot(content,{nowMs,goals,opportunities,live,pending}){
 const t=content?.geoTranslationProgress;
 const tick=typeof t?.tick==='string'&&/^\d{1,10}$/.test(t.tick)?Number(t.tick)*PERIOD:null;
 const fresh=tick!==null&&tick<=nowMs&&nowMs-tick<86400000;
 const last=fresh?t.last:null;
 const records=Array.isArray(content?.geoPostPublicationAudit?.records)?content.geoPostPublicationAudit.records:null;
 const recent=records?.filter(r=>{const ts=Date.parse(r?.checked_at);return Number.isFinite(ts)&&ts<=nowMs&&nowMs-ts<86400000});
 // Sitewide historical processing counts are clearly distinguished from the
 // current locale's inventory, and from factual verification or traffic.
 return {active_goals:goals.length,measurable_goals:goals.filter(measurable).length,active_opps:opportunities.length,live_ed:count(live),pending_ed:count(pending),
  site_translation_24h:last?[count(last.created),count(last.updated),count(last.remainingMissing??last.missing)]:null,
  site_audit_24h:recent?[recent.length,recent.filter(r=>r.status==='uncertain'||r.status==='source_unavailable').length,recent.filter(r=>r.status==='repaired').length]:null};
}
module.exports={sameGoal,measurable,focusGoals,learningSnapshot};

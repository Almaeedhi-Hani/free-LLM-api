'use strict';
// Admission controls new work only; never remove existing content, goals or evidence.
const {actionableTarget}=require('./geo-task-contract.cjs');
const {inventory}=require('./geo-net-backlog.cjs');
const SLOT=10800000,nat=v=>Number.isSafeInteger(v)&&v>=0;
function pressure(rows,now){
 if(!Array.isArray(rows)||rows.length>=32||!Number.isFinite(now))return null;
 const valid=rows.filter(r=>{
  const s=Date.parse(r?.entity_id),a=Date.parse(r?.created_at);
  return Number.isFinite(s)&&s%SLOT===0&&Number.isFinite(a)&&s<=a&&a<s+SLOT&&a<=now&&now-s<2*SLOT;
 }).sort((a,b)=>Date.parse(b.entity_id)-Date.parse(a.entity_id)||Date.parse(a.created_at)-Date.parse(b.created_at));
 const row=valid[0];if(!row)return null;
 const m=row.metadata,b=m?.review?.skill_learning?.backlog,t=m?.review?.translation,a=m?.audit;
 if(b?.version!==1||b.status!=='observed'||t?.storageConfirmed!==true||!['saved_skill_audit','saved_partial_audit','nothing_due'].includes(a?.status))return null;
 // Separate the latest durable inventory from the completeness of the
 // 24h observation window. A missing summary must not reopen admissions
 // when a fresh, independently storage-confirmed inventory is above target.
 const translation=inventory(m,'translation'),audit=inventory(m,'audit');
 if(translation===null||audit===null)return null;
 // Divergence is a separate queue, not a missing route. Prefer the exact
 // post-cycle inventory; an older receipt with no updates is only a
 // conservative admission signal, never proof of completed reconciliation.
 const divergent=nat(t.remainingDivergent)?t.remainingDivergent:t.updated===0&&nat(t.divergent)?t.divergent:null;
 if(divergent!==null&&divergent>=50)return {version:1,slot:row.entity_id,active:true,basis:'confirmed_inventory',translation_change:null,audit_change:null,translation_remaining:translation,audit_remaining:audit,divergent_remaining:divergent};
 const validWindow=(w,n)=>w&&w.to===row.entity_id&&Date.parse(w.to)-Date.parse(w.from)===86400000&&nat(w.closing)&&w.closing===n&&w.expected_cycles===8&&nat(w.observed_cycles)&&w.observed_cycles>=1&&w.observed_cycles<=8&&
   (w.opening===null?w.net_change===null:nat(w.opening)&&w.net_change===w.closing-w.opening);
 const tw=b.translation?.last_24h,aw=b.audit?.last_24h;
 if(!validWindow(tw,translation)||!validWindow(aw,audit))return null;
 const complete=tw.observed_cycles===8&&aw.observed_cycles===8&&nat(tw.opening)&&nat(aw.opening);
 if(!complete){
  if(translation<50&&audit<50)return null; // Unknown trend, not proof of exit.
  return {version:1,slot:row.entity_id,active:true,basis:'confirmed_inventory',translation_change:null,audit_change:null,translation_remaining:translation,audit_remaining:audit};
 }
 // Exit only on measured below-target inventories and non-growing trends.
 const active=tw.net_change>0||aw.net_change>0||translation>=50||audit>=50;
 return {version:1,slot:row.entity_id,active,basis:'complete_window',translation_change:tw.net_change,audit_change:aw.net_change,translation_remaining:translation,audit_remaining:audit};
}
function activePressure(p){
 if(p?.version!==1||p.active!==true||!nat(p.translation_remaining)||!nat(p.audit_remaining))return false;
 const aboveTarget=p.translation_remaining>=50||p.audit_remaining>=50||(nat(p.divergent_remaining)&&p.divergent_remaining>=50);
 if(p.basis==='confirmed_inventory')return p.translation_change===null&&p.audit_change===null&&aboveTarget;
 return (p.basis===undefined||p.basis==='complete_window')&&Number.isSafeInteger(p.translation_change)&&Number.isSafeInteger(p.audit_change)&&(p.translation_change>0||p.audit_change>0||aboveTarget);
}
// The existing central worker has a 3-request review, 4-request translation,
 // and 4-request audit envelope. Only an explicitly idle review may release
 // its allocation; no use of a failed or unconfirmed request as spare quota.
function allocation(p,review){
 const active=activePressure(p);
 const spare=active&&review?.status==='idle'&&review.processed===0&&review.ready===0?3:0;
 return {version:1,active,translation_cap:4+spare,translation_selection:active?(spare?12:9):6,review_reallocated:spare,audit_cap:4,research_cap:active?3:10,central_cap:11};
}
function matchesGoal(item,lang,evidence){
 const goal=actionableTarget(evidence,lang);
 if(!goal||item?.lang!==lang||!Array.isArray(item.evidence_ids)||!item.evidence_ids.includes(goal.goal_id))return false;
 const prefix=lang==='ar'?'':'/'+lang;
 const path=item.kind==='service'?prefix+'/services/'+item.target:item.kind==='packages'&&item.target==='/packages'?prefix+'/packages':(item.kind==='guide'||item.kind==='comparison')&&typeof item.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)&&item.target===item.slug?prefix+'/insights/'+item.slug:null;
 return path===goal.target;
}
function admit(result,evidenceByLocale,p){
 if(!activePressure(p))return {result,policy:'normal',deferred:{goals:0,drafts:0,editorial_actions:0}};
 // Retain research opportunities, but do not admit unrelated new tasks while
 // the measured work inventory is increasing. Allow one exact existing goal.
 const allowed=(result.editorial_actions||[]).filter(x=>matchesGoal(x,x.lang,evidenceByLocale[x.lang])).slice(0,1);
 const deferred={goals:result.goals.length,drafts:result.drafts.length,editorial_actions:result.editorial_actions.length-allowed.length};
 return {result:{...result,goals:[],drafts:[],editorial_actions:allowed},policy:'existing_goal_only',deferred};
}
module.exports={pressure,activePressure,allocation,matchesGoal,admit};

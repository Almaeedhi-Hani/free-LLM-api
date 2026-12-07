'use strict';
// Admission controls new work only; never remove existing content, goals or evidence.
const {actionableTarget}=require('./geo-task-contract.cjs');
const SLOT=10800000,nat=v=>Number.isSafeInteger(v)&&v>=0;
function pressure(rows,now){
 if(!Array.isArray(rows)||rows.length>=32||!Number.isFinite(now))return null;
 const valid=rows.filter(r=>{
  const s=Date.parse(r?.entity_id),a=Date.parse(r?.created_at);
  return Number.isFinite(s)&&s%SLOT===0&&Number.isFinite(a)&&s<=a&&a<s+SLOT&&a<=now&&now-s<2*SLOT;
 }).sort((a,b)=>Date.parse(b.entity_id)-Date.parse(a.entity_id)||Date.parse(a.created_at)-Date.parse(b.created_at));
 const row=valid[0];if(!row)return null;
 const m=row.metadata,b=m?.review?.skill_learning?.backlog,t=m?.review?.translation,a=m?.audit;
 if(b?.version!==1||b.status!=='observed'||t?.storageConfirmed!==true||!['saved_skill_audit','saved_partial_audit'].includes(a?.status))return null;
 const validWindow=(w,n)=>w&&w.to===row.entity_id&&Date.parse(w.to)-Date.parse(w.from)===86400000&&nat(w.opening)&&nat(w.closing)&&w.closing===n&&w.net_change===w.closing-w.opening&&w.expected_cycles===8&&w.observed_cycles===8;
 const tw=b.translation?.last_24h,aw=b.audit?.last_24h;
 if(!validWindow(tw,t.remainingMissing)||!validWindow(aw,a.remaining))return null;
 // Exit only after both measured inventories are below the approved target
 // and neither is growing. Never infer that unavailable evidence means zero.
 const active=tw.net_change>0||aw.net_change>0||tw.closing>=50||aw.closing>=50;
 return {version:1,slot:row.entity_id,active,translation_change:tw.net_change,audit_change:aw.net_change,translation_remaining:tw.closing,audit_remaining:aw.closing};
}
function activePressure(p){
 return p?.version===1&&p.active===true&&Number.isSafeInteger(p.translation_change)&&Number.isSafeInteger(p.audit_change)&&nat(p.translation_remaining)&&nat(p.audit_remaining)&&(p.translation_change>0||p.audit_change>0||p.translation_remaining>=50||p.audit_remaining>=50);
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

'use strict';
// A recorded publication is a milestone, not proof of regulatory verification,
// conversion or ranking. Never infer a relationship from similar titles.
const METRIC='publish_linked_content';
const route=p=>typeof p==='string'&&p.startsWith('/')?(p.replace(/\/$/,'')||'/'):null;
function linkedMilestones(goal,items,events){
 const created=Date.parse(goal.created_at),key='goal_'+goal.id;
 const empty={linked_pending:0,linked_published:0,publication_events:0,paths:[],measurable:false,completion_event:null};
 if(!Number.isFinite(created)||typeof goal.id!=='string')return empty;
 const m=goal.success_metrics;
 const target=Array.isArray(m)&&m.length===1&&m[0]?.metric===METRIC&&m[0]?.target==='1'?route(m[0].measurement):null;
 const linked=items.filter(i=>i.evidence_ids?.includes(key)&&Number.isFinite(Date.parse(i.createdAt||''))&&Date.parse(i.createdAt)>=created);
 const pending=linked.filter(i=>i.status==='pending');
 const live=linked.filter(i=>i.status==='approved'&&i.path);
 const proof=events.filter(e=>e.status==='published'&&!e.rolled_back_at&&Number.isFinite(Date.parse(e.published_at))&&Date.parse(e.published_at)>=created&&e.after_item?.id===e.item_id&&e.after_item?.lang===e.language&&e.after_item?.status==='approved'&&e.after_item?.evidence_ids?.includes(key)&&live.some(i=>i.id===e.item_id&&i.lang===e.language&&route(i.path)===route(e.target_path)));
 const ids=new Set(proof.map(e=>e.item_id));
 // Upgraded legacy goals need a NEW publication event after activation.
 // Earlier linked publications remain progress, never retrospective closure.
 const activated=m?.[0]?.activated_at===undefined?created:Date.parse(m[0].activated_at);
 const matching=target&&Number.isFinite(activated)?proof.find(e=>route(e.target_path)===target&&Date.parse(e.published_at)>=Math.max(created,activated)):null;
 return {linked_pending:pending.length,linked_published:ids.size,publication_events:new Set(proof.map(e=>e.id)).size,paths:[...new Set(proof.map(e=>e.target_path))].sort(),measurable:!!target,completion_event:matching||null};
}
module.exports={linkedMilestones};

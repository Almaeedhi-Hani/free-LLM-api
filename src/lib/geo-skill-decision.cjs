'use strict';
// Administrative decisions are receipts only. Never execute stored patch text,
// alter the skill catalog, dispatch workflows or authorize publication here.
const {createHash}=require('node:crypto');
const {PATCH}=require('./geo-skill-trial.cjs');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const ACTION='geo_skill_owner_decision', ENTITY='skill_experiment';
const decisions=['approve','reject','withdraw','request_rollback'];
const fresh=(row,now)=>{const slot=Date.parse(row?.entity_id),at=Date.parse(row?.created_at);return Number.isFinite(slot)&&Number.isFinite(at)&&slot%10800000===0&&at>=slot&&at<slot+10800000&&at<=now&&now-slot<=7*3600000;};
function cohort(x){
 if(!x||!['cycles','selected','ready','resolved','requests'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0&&x[k]<=1000)||x.resolved>x.ready||x.ready>x.selected)return null;
 return {cycles:x.cycles,selected:x.selected,ready:x.ready,resolved:x.resolved,requests:x.requests,rate:x.ready?Math.round(x.resolved/x.ready*1000)/10:null};
}
function inspect(row,now=Date.now()){
 if(!fresh(row,now))return null;
 const learning=row.metadata?.review?.skill_learning,e=learning?.audit_experiment,c=e?.ledger?.candidate_receipt?.candidate,t=e?.ledger?.candidate_receipt,p=e?.proposal;
 const active=learning?.catalog?.find(x=>x?.name==='evidence-verification')?.sha256;
 if(e?.version!==1||t?.version!==1||t.status!=='contract_passed_review_required'||t.approved!==false||t.activated!==false||c?.id!=='audit-evidence-verdict-v1'||c.skill!=='evidence-verification'||c.patch!==PATCH||c.contract_passed!==true||!sha(c.base_sha256)||!sha(c.candidate_sha256)||!sha(c.policy_sha256)||c.base_sha256===c.candidate_sha256||p?.id!==c.id||p.base!==c.base_sha256||p.candidate!==c.candidate_sha256||e.rollback_sha256!==p.base||!sha(active)||!Array.isArray(e.ledger.frozen)||e.ledger.frozen.length<3||e.ledger.frozen.length>4||new Set(e.ledger.frozen).size!==e.ledger.frozen.length)return null;
 const check=x=>x?.passed===27&&x.total===27&&JSON.stringify(x.locales)===JSON.stringify(['ar','en','zh']);
 if(!check(c.baseline)||!check(c.trial))return null;
 const baseline=cohort(e.baseline),after=cohort(e.after);
 const samples=e.ledger.samples;
 if(!baseline||!after||baseline.cycles!==e.ledger.frozen.length||!Array.isArray(samples)||samples.length>8)return null;
 const frozen=e.ledger.frozen.map(s=>samples.find(x=>x?.slot===s&&x.skill===p.base));
 if(frozen.some(x=>!x||!sha(x.other)||typeof x.profile!=='string'||x.profile.length>1024)||new Set(frozen.map(x=>x.other+'|'+x.profile)).size!==1)return null;
 const scope=hash([c.id,p.base,p.candidate,c.policy_sha256,e.ledger.frozen,frozen[0].other,frozen[0].profile]);
 return {scope,proposal:c.id,skill:c.skill,base:p.base,candidate:p.candidate,active,slot:row.entity_id,status:e.status,baseline,after,contract:{passed:27,total:27},patch:PATCH,model_behavior_tested:t.model_behavior_tested===true,canApprove:e.status==='baseline_ready_review_required'&&e.baseline_frozen===true&&active===p.base,canRollback:active===p.candidate};
}
function recordId(scope,phase){
 const v=hash([ACTION,scope,phase]);
 return v.slice(0,8)+'-'+v.slice(8,12)+'-4'+v.slice(13,16)+'-8'+v.slice(17,20)+'-'+v.slice(20,32);
}
function history(rows){
 if(!Array.isArray(rows)||rows.length>=100)throw Error('decision_history_unavailable');
 return rows.filter(r=>r?.actor==='admin'&&r.action===ACTION&&r.entity_type===ENTITY&&r.metadata?.version===1&&sha(r.entity_id)&&r.metadata.scope===r.entity_id&&decisions.includes(r.metadata.decision)&&r.metadata.activation_authorized===false&&r.id===recordId(r.entity_id,['approve','reject'].includes(r.metadata.decision)?'initial':r.metadata.decision)&&Number.isFinite(Date.parse(r.created_at))).map(r=>({id:r.id,scope:r.entity_id,decision:r.metadata.decision,proposal:r.metadata.proposal,createdAt:r.created_at}));
}
function allowed(view,records){
 if(!view)return [];
 const own=records.filter(r=>r.scope===view.scope),initial=own.find(r=>['approve','reject'].includes(r.decision));
 if(!initial)return view.canApprove?['approve','reject']:view.canRollback?['request_rollback']:[];
 if(initial.decision==='approve'&&!own.some(r=>r.decision==='withdraw')&&view.active===view.base)return ['withdraw'];
 return view.canRollback&&!own.some(r=>r.decision==='request_rollback')?['request_rollback']:[];
}
function makeRecord(view,records,request){
 if(!view||request?.confirm!=='RECORD_SKILL_DECISION'||request.scope!==view.scope||!allowed(view,records).includes(request.decision))return null;
 const decision=request.decision;
 return {id:recordId(view.scope,['approve','reject'].includes(decision)?'initial':decision),action:ACTION,entity_type:ENTITY,entity_id:view.scope,actor:'admin',metadata:{version:1,scope:view.scope,proposal:view.proposal,decision,base_sha256:view.base,candidate_sha256:view.candidate,observed_slot:view.slot,activation_authorized:false,execution:'reviewed_repository_change_required'}};
}
module.exports={ACTION,inspect,history,allowed,makeRecord};

'use strict';
// Central budget accounting. Unknown consumption reserves the entire stage
// allocation; it is never reported as actual usage or recycled as spare.
const CAP=11;
const nat=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
function metered(value,attempts,max){
 if(!nat(value,max)||!Array.isArray(attempts)||attempts.some(a=>!nat(a?.inference_requests,max)))return null;
 return attempts.reduce((n,a)=>n+a.inference_requests,0)===value?value:null;
}
function budget(report,drain,auditCap,semanticPending){
 const review=report?.review,translation=review?.translation,audit=report?.audit,semantic=review?.skill_learning?.semantic_trial;
 const idle=review?.status==='idle'&&review.processed===0&&review.ready===0;
 const tc=idle&&drain?.active===true&&drain.review_reallocated===3&&drain.translation_cap===7?7:4;
 const rc=idle?0:3;
 const ac=semanticPending===true?3:4,sc=semanticPending===true?1:0;
 if(auditCap!==ac||drain?.translation_cap!==tc||drain?.central_cap!==CAP||rc+tc+ac+sc>CAP)return {version:1,cap:CAP,research_cap:0,status:'allocation_unverified'};
 // A confirmed empty result is not a saved translation, but its exact metered
 // requests are still consumption. Never recycle an unknown or inconsistent
 // stage, and retain the shared cap regardless of content yield.
 const empty=translation?.status==='no_usable_proposals'&&translation.created===0&&translation.updated===0&&translation.accepted===0&&nat(translation.selected,12)&&translation.selected>0&&nat(translation.remainingMissing,1000000)&&Array.isArray(translation.providerAttempts)&&translation.providerAttempts.some(a=>nat(a?.inference_requests,tc)&&a.inference_requests>0);
 const tv=translation?.storageConfirmed===true&&(translation.status==='translations_saved'||empty)?metered(translation.requests,translation.providerAttempts,tc):translation?.status==='nothing_due'&&translation.requests===0&&translation.selected===0?0:null;
 const av=['saved_skill_audit','saved_partial_audit'].includes(audit?.status)&&audit.audit_quality?.confirmed===true&&audit.audit_quality.requests===audit.requests?metered(audit.requests,audit.providerAttempts,ac):audit?.status==='nothing_due'&&audit.requests===0&&audit.selected===0?0:null;
 // Review has an alternative shadow-model lane; until both counts are
 // available, only explicitly idle review releases its allocation.
 const sv=sc===0?0:semantic?.status==='sampled'&&semantic.requests===1?1:null;
 const known={review:idle?0:null,translation:tv,audit:av,semantic:sv};
 const charged={review:rc,translation:tv??tc,audit:av??ac,semantic:sv??sc};
 const reserved=Object.values(charged).reduce((n,v)=>n+v,0);
 return {version:1,cap:CAP,known,charged,reserved,research_cap:Math.max(0,Math.min(drain.active?3:10,CAP-reserved)),status:'bounded'};
}
function researchCap(env){
 if(env?.GEO_CENTRAL_BUDGET_REQUIRED!=='true')return null;
 const raw=env.GEO_CENTRAL_RESEARCH_CAP;
 return typeof raw==='string'&&/^(?:[0-9]|10)$/.test(raw)?Number(raw):0;
}
module.exports={budget,researchCap};

'use strict';
// Human review tooling, never invoked by a scheduled worker. It constructs
// only a fixed local candidate/revert, not arbitrary instructions from a DB.
const {skillVersion}=require('./geo-skill-learning.cjs');
const {PATCH}=require('./geo-skill-trial.cjs');
function prepareReview({experiment,trial,raw,policy,action}){
 if(typeof raw!=='string'||typeof policy!=='string'||raw.length>16000||policy.length>16000)return {status:'source_unavailable'};
 const p=experiment?.ledger?.proposal,c=trial?.candidate;
 if(experiment?.version!==1||experiment?.ledger?.version!==1||p?.id!=='audit-evidence-verdict-v1'||!experiment.baseline_frozen||!Array.isArray(experiment.ledger.frozen)||experiment.ledger.frozen.length<3)return {status:'baseline_not_ready'};
 if(c?.id!==p.id||c.skill!=='evidence-verification'||c.contract_passed!==true||c.base_sha256!==p.base||c.candidate_sha256!==p.candidate||c.policy_sha256!==skillVersion(policy)||c.patch!==PATCH)return {status:'candidate_identity_mismatch'};
 let next;
 if(action==='trial'){
  if(experiment.status!=='baseline_ready_review_required'||skillVersion(raw)!==p.base||raw.includes(PATCH))return {status:'trial_not_ready'};
  next=raw.replace(/^## Output(?: specification)?\s*$/im,m=>PATCH+'\n'+m);
  if(skillVersion(next)!==p.candidate)return {status:'candidate_hash_mismatch'};
 }else if(action==='rollback'){
  if(experiment.recommendation!=='request_revert_to_base_hash'||skillVersion(raw)!==p.candidate||!raw.includes(PATCH+'\n'))return {status:'rollback_not_ready'};
  next=raw.replace(PATCH+'\n','');
  if(skillVersion(next)!==p.base)return {status:'base_hash_mismatch'};
 }else return {status:'unknown_action'};
 return {status:'human_review_required',action,path:'.opencode/skills/evidence-verification/SKILL.md',before_sha256:skillVersion(raw),after_sha256:skillVersion(next),content:next,approved:false,activated:false,added_inference_requests:0};
}
module.exports={prepareReview};

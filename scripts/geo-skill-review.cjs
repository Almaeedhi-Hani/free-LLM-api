'use strict';
// Explicit operator command, never called from scheduled production analysis.
// Read one protected worker receipt from stdin and emit a review artifact.
// No writes, inference, secrets, or automatic approval/activation.
const fs=require('node:fs'),path=require('node:path');
const {prepareReview}=require('../src/lib/geo-skill-review.cjs');
function main(){
 const action=process.argv[2];
 if(!['trial','rollback'].includes(action)||process.argv.length!==3)throw Error('usage: node scripts/geo-skill-review.cjs trial|rollback < protected-worker-receipt.json');
 const bytes=fs.readFileSync(0);
 if(bytes.length>512000)throw Error('receipt_too_large');
 const data=JSON.parse(bytes.toString('utf8'));
 const learning=data?.metadata?.review?.skill_learning;
 const exp=learning?.audit_experiment;
 const trial=exp?.ledger?.candidate_receipt||learning?.improvement_trial;
 const root=path.join(__dirname,'..','.opencode','skills');
 const raw=fs.readFileSync(path.join(root,'evidence-verification','SKILL.md'),'utf8');
 const policy=fs.readFileSync(path.join(root,'skill-improvement','SKILL.md'),'utf8');
 const result=prepareReview({experiment:exp,trial,raw,policy,action});
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
 if(result.status!=='human_review_required')process.exitCode=1;
}
if(require.main===module){try{main()}catch(e){console.error('Skill review preparation failed:',e.message);process.exitCode=1;}}
module.exports={main};

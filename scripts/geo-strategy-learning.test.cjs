'use strict';
const assert=require('node:assert/strict');
const {buildStrategy,strategyText,REVISION,TRANSLATION_RULE}=require('../src/lib/geo-strategy-learning.cjs');
const slot='2026-12-06T06:00:00Z';
const m=(saved,revision)=>({review:{translation:{storageConfirmed:true,created:saved,updated:0,selected:6,requests:4,strategy_revision:revision},skill_learning:{version:1,history_available:true,expected_cycles:4,current:{cycles:4,translations:{known:4,value:11},translation_selected:{known:4,value:24},translation_requests:{known:4,value:16}},proposals:[{reason:'translation_slot_missing',cycles:3}],skill_usage:{loads:8,unnamed_loads:2}},goal_progress:{portfolio_saved:true,portfolio:{actionable:1,reviewed:289,needs_scope:284}}},audit:{status:'saved_partial_audit',reviewed:4,repaired:0,uncertain:3}});
const row=(s,metadata)=>({entity_id:s,created_at:s.replace(':00:00Z',':01:00Z'),metadata});
const history=[row('2026-12-05T15:00:00Z',m(1)),row('2026-12-05T18:00:00Z',m(2)),row('2026-12-05T21:00:00Z',m(2)),row('2026-12-06T00:00:00Z',m(4,REVISION)),row('2026-12-06T03:00:00Z',m(4,REVISION))];
const s=buildStrategy({slot,current:m(5,REVISION),history,historyAvailable:true});
assert.equal(s.level,3);assert.equal(s.metrics.translation_completion,45.8);assert.equal(s.metrics.named_loads,75);assert.equal(s.translation_experiment.baseline.cycles,3);assert.equal(s.translation_experiment.after.cycles,3);
assert(s.decisions.some(x=>x.status==='observed_improvement'));assert.equal(s.levels[3].status,'pending');assert.equal(s.added_inference_requests,0);
assert(strategyText(s).includes('تحسن مرصود'));assert(TRANSLATION_RULE.includes('field_lengths'));
const incomplete=buildStrategy({slot,current:m(5,REVISION),history:history.slice(0,2),historyAvailable:true});
assert.equal(incomplete.level,2);assert.equal(incomplete.translation_experiment.comparable,false);
assert.equal(buildStrategy({slot,current:{},history:[]}).level,null);
const blocked=buildStrategy({slot,current:m(0,REVISION),history,historyAvailable:false});assert.equal(blocked.translation_experiment.observed_improvement,false);
console.log('PASS evidence-based maturity, bounded approved translation experiment, comparable observations, unknown data and strategic recommendations');

const previousSlot='2026-12-06T06:00:00Z';
const nextSlot='2026-12-06T09:00:00Z';
const previousState=m(5,REVISION);
previousState.review.strategy_learning=s;
const next=m(4,REVISION);
next.review.goal_progress={status:'unavailable'};
next.audit={status:'audit_unavailable',reviewed:0,repaired:0,uncertain:0};
next.review.skill_learning.proposals=[];
const tracked=buildStrategy({slot:nextSlot,current:next,history:[...history,row(previousSlot,previousState)],historyAvailable:true});
const stale=tracked.decisions.find(d=>d.id==='goal-scope');
assert(stale);assert.equal(stale.status,'awaiting_observation');assert.equal(stale.current,null);assert.equal(stale.last_value,284);assert.equal(stale.first_seen,previousSlot);assert.equal(stale.observations,1);
assert(strategyText(tracked,'memory').includes('آخر قيمة مرصودة: 284'));
const nextObserved=m(4,REVISION);
nextObserved.review.goal_progress.portfolio.needs_scope=280;
const continued=buildStrategy({slot:nextSlot,current:nextObserved,history:[...history,row(previousSlot,previousState)],historyAvailable:true}).decisions.find(d=>d.id==='goal-scope');
assert.equal(continued.baseline,284);assert.equal(continued.current,280);assert.equal(continued.observations,2);assert.equal(continued.first_seen,previousSlot);
assert.equal(continued.status,'review_required');
console.log('PASS persistent recommendation history and no fabricated resolution on missing observations');

const zero=m(4,REVISION);zero.review.goal_progress.portfolio.needs_scope=0;zero.audit.uncertain=0;zero.audit.repaired=2;
const zeroState=buildStrategy({slot:nextSlot,current:zero,history:[...history,row(previousSlot,previousState)],historyAvailable:true});
assert.equal(zeroState.decisions.find(d=>d.id==='goal-scope').current,0);
assert.equal(zeroState.decisions.find(d=>d.id==='audit-evidence').current,0);
assert.equal(zeroState.decisions.find(d=>d.id==='goal-scope').status,'review_required');
console.log('PASS confirmed zero is a new observation, not a missing measurement or automatic closure');

const routed=m(6,REVISION);
routed.review.translation.routing_revision='validated-yield-v1';
const mixed=buildStrategy({slot,current:routed,history,historyAvailable:true});
assert.equal(mixed.level,2);
assert.equal(mixed.translation_experiment.comparable,false);
assert.equal(mixed.translation_experiment.after.cycles,2);
assert.equal(mixed.translation_experiment.routing_changed,true);
console.log('PASS routing changes cannot establish improvement of the previous translation intervention');

const changedPrompt=m(6,REVISION);
changedPrompt.review.translation.prompt_revision='localization-only-v2';
const promptMixed=buildStrategy({slot,current:changedPrompt,history,historyAvailable:true});
assert.equal(promptMixed.level,2);
assert.equal(promptMixed.translation_experiment.comparable,false);
assert.equal(promptMixed.translation_experiment.after.cycles,2);
assert.equal(promptMixed.translation_experiment.prompt_changed,true);
console.log('PASS prompt changes cannot establish improvement of the earlier translation intervention');

{
 const {SKILLS,skillVersion}=require('../src/lib/geo-skill-learning.cjs');
 const catalog=SKILLS.map(name=>({name,sha256:skillVersion(name)}));
 const modern=(saved,retry)=>{const x=m(saved,REVISION),t=x.review.translation;
 Object.assign(t,{prompt_revision:'localization-bounds-v3',routing_revision:'validated-yield-v1',transport_revision:'drain-direct-with-skills-v1',request_budget:7,drain_selection_cap:12,selectedWithInference:6,selectedWithoutInference:0,providerAttempts:[{provider:'groq',model:'openai/gpt-oss-20b',engine:'direct_api',inference_requests:4}],...(retry?{retry_revision:'compact-partial-retry-v1'}:{})});
 x.review.skill_learning.catalog=catalog;return x;};
 const h=[row('2026-12-05T15:00:00Z',modern(2,false)),row('2026-12-05T18:00:00Z',modern(2,false)),row('2026-12-05T21:00:00Z',modern(2,false)),row('2026-12-06T00:00:00Z',modern(4,true)),row('2026-12-06T03:00:00Z',modern(4,true))];
 const r=buildStrategy({slot,current:modern(4,true),history:h,historyAvailable:true});
 assert.equal(r.translation_retry_experiment.comparable,true);assert.equal(r.translation_retry_experiment.observed_improvement,true);assert.equal(r.translation_retry_experiment.baseline.cycles,3);assert.equal(r.translation_retry_experiment.after.cycles,3);assert.equal(r.level,2);assert.equal(r.translation_retry_experiment.causal_proof,false);
 const different=modern(4,true);different.review.translation.providerAttempts[0].model='other-model';
 assert.equal(buildStrategy({slot,current:different,history:h,historyAvailable:true}).translation_retry_experiment.comparable,false);
 const changed=modern(4,true);changed.review.translation.request_budget=4;assert.equal(buildStrategy({slot,current:changed,history:h,historyAvailable:true}).translation_retry_experiment.comparable,false);
 const incomplete=modern(4,true);incomplete.review.translation.selectedWithoutInference=1;assert.equal(buildStrategy({slot,current:incomplete,history:h,historyAvailable:true}).translation_retry_experiment.profile,null);
 assert.equal(buildStrategy({slot,current:modern(4,true),history:h,historyAvailable:false}).translation_retry_experiment.comparable,false);
 assert(strategyText(r).includes('تجربة إعادة محاولة الترجمة'));
 console.log('PASS separate compact retry cohorts, strict provider/model/catalog and allocation comparability, no automatic maturity promotion');
}

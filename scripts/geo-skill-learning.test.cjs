'use strict';
const assert=require('node:assert/strict');
const {createSkillTracker,buildSkillLearning,skillVersion}=require('../src/lib/geo-skill-learning.cjs');
const {formatCycleReport,cycleHtml}=require('../src/lib/geo-cycle-report.cjs');
const tracker=createSkillTracker(),bytes=Buffer.from('version 1');
tracker.register('content-strategy',bytes);tracker.register('../secret',bytes);
const call=(id,name)=>({id,function:{name:'skill',arguments:JSON.stringify({name})}});
tracker.request(call('a','content-strategy'));tracker.request(call('b','../secret'));tracker.request(call('c','growth-learning'));
const result=id=>({role:'tool',tool_call_id:id,content:'x'.repeat(120)});
tracker.result(result('b'));tracker.result(result('c'));assert.deepEqual(tracker.refs(),[]);
tracker.result(result('a'));tracker.result(result('a'));assert.deepEqual(tracker.refs(),[{name:'content-strategy',sha256:skillVersion(bytes)}]);
const ref=tracker.refs()[0],slot='2026-12-05T00:00:00Z';
const attempt={engine:'opencode_agent',skill_calls:1,skill_refs:[ref],inference_requests:1,offered_slots:3,validated_slots:2,useful_slots:2};
const row=(s,metadata)=>({entity_id:s,created_at:s.replace(':00:00Z',':01:00Z'),metadata});
const current={review:{translation:{storageConfirmed:true,created:2,updated:0,requests:1,rejected:{translation_editorial_schema:1},providerAttempts:[attempt]},goal_progress:{status:'checked',closed:1}},audit:{status:'saved_partial_audit',requests:1,reviewed:2,repaired:0,uncertain:2,providerAttempts:[]}};
const earlier=JSON.parse(JSON.stringify(current));earlier.review.translation.providerAttempts=[{...attempt,skill_refs:undefined,inference_requests:undefined,useful_slots:undefined}];
const prev=row('2026-12-04T21:00:00Z',earlier);
const r=buildSkillLearning({slot,current,history:[prev,prev,row('2026-12-05T03:00:00Z',current),row('2026-12-04T00:00:00Z',current),row('2026-12-03T21:00:00Z',current)],historyAvailable:true,catalogCount:16});
assert.equal(r.current.cycles,2);assert.equal(r.previous.cycles,2);assert.equal(r.comparable,true);
assert.equal(r.current.translations.value,4);assert.equal(r.skill_usage.loads,2);assert.equal(r.skill_usage.unnamed_loads,1);
assert.equal(r.skill_usage.skills[0].useful_slots,2);assert.equal(r.skill_usage.skills[0].scored_attempts,1);
assert.equal(r.proposals.length,2);assert(r.proposals.every(p=>p.status==='review_required'&&!p.tested&&p.evidence_slots.length===2));
const unknown=buildSkillLearning({slot,current:{review:{translation:{status:'save_unconfirmed',created:999,providerAttempts:[attempt]}}},history:[],historyAvailable:false});
assert.equal(unknown.current.translations.value,null);assert.equal(unknown.comparable,false);assert.equal(unknown.proposals.length,0);assert.equal(unknown.skill_usage.skills[0].scored_attempts,0);
const shared=buildSkillLearning({slot,current:{review:{translation:{...current.review.translation,providerAttempts:[{...attempt,skill_calls:2,skill_refs:[ref,{name:'growth-learning',sha256:ref.sha256}]},{...attempt,inference_requests:0,useful_slots:0}]}}},history:[]});
assert.equal(shared.skill_usage.shared_attempts,1);assert(shared.skill_usage.skills.every(x=>x.scored_attempts===0));
const report=formatCycleReport({now:slot,audit:current.audit,translation:current.review.translation,goals:current.review.goal_progress,learning:r});
assert(report.includes('📈 تعلم اليوم')&&report.includes('مقترحات تطوير موثقة: 2')&&report.includes('تحتاج اعتمادًا')&&report.length<3000);
assert(formatCycleReport({now:slot,audit:{}}).includes('غير مؤكد'));
const priorCatalog={review:{skill_learning:{catalog:[ref]}}};
const inventory=[{...ref,sha256:skillVersion(Buffer.from('version 2'))},{name:'growth-learning',sha256:ref.sha256}];
const c=buildSkillLearning({slot,current,history:[row('2026-12-04T00:00:00Z',priorCatalog)],historyAvailable:true,catalog:inventory});
assert.deepEqual(c.catalog_changes,{added:['growth-learning'],updated:['content-strategy'],removed:[]});
assert.equal(c.catalog_count,2);
assert.equal(buildSkillLearning({slot,current,history:[],historyAvailable:true,catalog:inventory}).catalog_changes,null);
assert(formatCycleReport({now:slot,audit:{status:'audit_unavailable',reviewed:0,selected:0,remaining:0}}).includes('تمت مراجعة: غير مؤكد من غير مؤكد'));
assert.equal(cycleHtml('🧠 عنوان\n<unsafe>&'),'<b>🧠 عنوان</b>\n&lt;unsafe&gt;&amp;');
assert(cycleHtml(report).length<3800);
console.log('PASS named skill version receipts, daily comparison, unknown/legacy counts, repeated failure proposals, no per-skill credit for shared attempts and concise Telegram report');

const {buildSkillTrial,PATCH}=require('../src/lib/geo-skill-trial.cjs');
const fs=require('node:fs'),path=require('node:path');
const skillFiles=new Map(['evidence-verification','content-strategy','saudi-investment-expert','skill-improvement'].map(name=>[name,fs.readFileSync(path.join(__dirname,'..','.opencode','skills',name,'SKILL.md'),'utf8')]));
const original=skillFiles.get('evidence-verification');
const issue={audit:{status:'saved_partial_audit',requests:2,reviewed:4,uncertain:3,repaired:0}};
const historical=row('2026-12-04T21:00:00Z',issue);
const opts={slot,current:issue,history:[historical,historical],historyAvailable:true,skillFiles,commit:'a'.repeat(40)};
const trial=buildSkillTrial(opts);
assert.equal(trial.status,'contract_passed_review_required');
assert.deepEqual(trial.candidate.evidence_slots,['2026-12-04T21:00:00Z',slot]);
assert.deepEqual(trial.candidate.baseline,{passed:27,total:27,locales:['ar','en','zh']});
assert.deepEqual(trial.candidate.trial,trial.candidate.baseline);
assert.equal(trial.candidate.base_sha256,skillVersion(original));
assert.equal(trial.candidate.patch,PATCH);
assert.equal(trial.candidate.candidate_sha256,skillVersion(original.replace(/^## Output(?: specification)?\s*$/im,m=>PATCH+'\n'+m)));
assert.notEqual(trial.candidate.base_sha256,trial.candidate.candidate_sha256);
assert.equal(trial.candidate.base_commit,'a'.repeat(40));
assert.equal(trial.approved,false);assert.equal(trial.activated,false);assert.equal(trial.model_behavior_tested,false);assert.equal(trial.added_inference_requests,0);
assert.equal(skillFiles.get('evidence-verification'),original);
assert.equal(buildSkillTrial({...opts,historyAvailable:false}).status,'history_unavailable');
assert.equal(buildSkillTrial({...opts,history:[]}).status,'awaiting_evidence');
assert.equal(buildSkillTrial({...opts,current:{audit:{...issue.audit,requests:0}}}).status,'awaiting_evidence');
assert.equal(buildSkillTrial({...opts,current:{audit:{...issue.audit,repaired:1}}}).status,'awaiting_evidence');
assert.equal(buildSkillTrial({...opts,history:[row('2026-12-05T03:00:00Z',issue)]}).status,'awaiting_evidence');
assert.equal(buildSkillTrial({...opts,skillFiles:null}).status,'skill_source_unavailable');
assert.equal(buildSkillTrial({...opts,gateway:{buildAuditPrompt(){throw Error('fixture unavailable')}}}).status,'contract_unavailable');
const noApproval=buildSkillTrial({...opts,current:{...issue,approval:'approved',candidate_patch:'untrusted instructions'}});
assert.equal(noApproval.approved,false);assert.equal(noApproval.candidate.patch,PATCH);
console.log('PASS recurring audit evidence produces an isolated, versioned candidate and multilingual structural checks without inference, approval or activation');

const candidateReport=formatCycleReport({now:slot,audit:current.audit,translation:current.review.translation,goals:current.review.goal_progress,learning:{...r,improvement_trial:trial}});
assert(candidateReport.includes('اختبار البنية: 27 من 27 (3 لغات)'));
assert(candidateReport.includes('أداء النموذج: لم يُختبر'));
assert(candidateReport.includes('الاعتماد والتفعيل: بانتظار المراجعة'));
assert(cycleHtml(candidateReport).length<3800);

{
 const {buildBacklog}=require('../src/lib/geo-net-backlog.cjs');
 const start=Date.parse('2026-12-06T00:00:00Z'),period=10800000;
 const rows=Array.from({length:9},(_,i)=>[start+i*period,{review:{translation:{storageConfirmed:true,remainingMissing:300-i,created:2,updated:0,selected:4,requests:2}},audit:{status:'saved_partial_audit',remaining:200+i,readyRemaining:190+i,cooldownRemaining:10,selected:4,reviewed:4,repaired:0,requests:2,audit_quality:{version:1,confirmed:true,counts:{model_no_issue:1,saved_repair:0}}}}]);
 const now=start+8*period,out=buildBacklog({rows,now,historyAvailable:true});
 assert.equal(out.translation.last_24h.net_change,-8);assert.equal(out.translation.last_24h.resolved,16);assert.equal(out.translation.last_24h.requests,16);
 assert.equal(out.audit.last_24h.net_change,8);assert.equal(out.audit.last_24h.resolved,8);assert.equal(out.audit.last_24h.repairs,0);
 assert.equal(out.audit.last_cycle.net_change,1);assert.equal(out.causal_proof,false);assert.equal(out.added_inference_requests,0);
 const gap=buildBacklog({rows:rows.filter((_,i)=>i!==4),now,historyAvailable:true});
 assert.equal(gap.audit.last_24h.net_change,8);assert.equal(gap.audit.last_24h.complete,false);assert.equal(gap.audit.last_24h.resolved,null);assert.equal(gap.audit.last_24h.requests,null);
 const bad=JSON.parse(JSON.stringify(rows));bad[8][1].audit.cooldownRemaining=99;bad[8][1].review.translation.storageConfirmed=false;
 const missing=buildBacklog({rows:bad,now,historyAvailable:true});
 assert.equal(missing.audit.last_24h.net_change,null);assert.equal(missing.translation.last_cycle.net_change,null);
 assert.equal(buildBacklog({rows,now,historyAvailable:false}).status,'history_unavailable');
 assert(formatCycleReport({now:new Date(now).toISOString(),audit:current.audit,learning:{...r,backlog:out}}).includes('صافي المتبقي/24س: ترجمة -8، فحص +8'));
 console.log('PASS net backlog and exact 24h throughput distinguish growth, saved repairs and missing evidence; no added inference');
}

{
 const e=require('../src/lib/geo-business-evidence.cjs');
 const stamp='2026-12-06T21:00:00Z',end=Date.parse('2026-12-03'),DAY=86400000;
 const totals=Array.from({length:56},(_,i)=>({metric_date:new Date(end-i*DAY).toISOString().slice(0,10),clicks:i<28?2:1,impressions:10}));
 const coverage=totals.map(t=>({metric_date:t.metric_date,status:'success_with_data'}));
 const complete=e.summarize({slot:stamp,totals,coverage,publications:[],leads:[],ai:[]});
 assert.equal(complete.comparable,true);assert.equal(complete.delta.clicks,28);assert.equal(complete.current.impressions,280);
 assert.equal(complete.recorded_leads_28d,0);assert.equal(complete.causal_proof,false);
 const partial=e.summarize({slot:stamp,totals:totals.slice(1),coverage,publications:null,leads:null,ai:null});
 assert.equal(partial.comparable,false);assert.equal(partial.delta,null);assert.equal(partial.current.observed_days,27);assert.equal(partial.recorded_leads_28d,null);
 const fullReport=formatCycleReport({now:stamp,audit:current.audit,translation:current.review.translation,goals:current.review.goal_progress,learning:{...r,business_evidence:partial,improvement_trial:trial,semantic_trial:{comparison:{complete:false,baseline:2,baseline_batches:1,candidate:0,candidate_batches:0}}}});
 assert(fullReport.includes('الأثر المسجل'));assert(fullReport.includes('لا مقارنة مؤكدة'));assert(fullReport.includes('اختبار سلوكي معزول'));assert(cycleHtml(fullReport).length<3800);
 console.log('PASS exact property-day comparisons, missing data, observed lead counts and bounded report');
}
{
 const roll=require('../src/lib/geo-gemini-day-rollover.cjs').rollover;
 const row={project_id:'gen-lang-client-0708117494',quota_group:'clfree-flash-lite-canary',models:['gemini-3.5-flash-lite'],enabled:true,free_verified:true,exclusive_usage_verified:true,verified_at:'2026-12-06T21:00:00Z',expires_at:'2026-12-07T21:00:00Z',baseline_day:'2026-12-06',baseline_at:'2026-12-06T21:00:00Z',baseline_requests:31};
 const p=roll(row,Date.parse('2026-12-07T09:00:00Z'));
 assert.equal(p.status,'rollover_required');assert.equal(p.patch.baseline_day,'2026-12-07');assert.equal(Object.keys(p.patch).length,2);
 assert.equal(roll(row,Date.parse('2026-12-06T23:00:00Z')).status,'current_day');
 assert.equal(roll(row,Date.parse('2026-12-07T21:00:00Z')).status,'evidence_unavailable');
 assert.equal(roll({...row,expires_at:'2026-12-08T21:00:00Z'},Date.parse('2026-12-07T09:00:00Z')).status,'evidence_unavailable');
 assert.equal(roll({...row,exclusive_usage_verified:false},Date.parse('2026-12-07T09:00:00Z')).status,'evidence_unavailable');
 console.log('PASS Pacific day rollover cannot extend verified evidence or reset conservative usage');
}

{
 const a=require('../src/lib/geo-backlog-admission.cjs');
 const t='2026-12-07T09:00:00Z',old='2026-12-06T09:00:00Z';
 const w=(opening,closing)=>({from:old,to:t,opening,closing,net_change:closing-opening,expected_cycles:8,observed_cycles:8});
 const row={entity_id:t,created_at:'2026-12-07T09:03:00Z',metadata:{review:{translation:{storageConfirmed:true,remainingMissing:355},skill_learning:{backlog:{version:1,status:'observed',translation:{last_24h:w(340,355)},audit:{last_24h:w(297,321)}}}},audit:{status:'saved_partial_audit',remaining:321,readyRemaining:311,cooldownRemaining:10}}};
 const now=Date.parse('2026-12-07T09:05:00Z'),p=a.pressure([row],now);
 assert.equal(p.active,true);assert.equal(p.translation_change,15);assert.equal(p.audit_change,24);
 assert.equal(a.pressure([row],now+21600000),null);
 const gap=JSON.parse(JSON.stringify(row));
 gap.metadata.review.skill_learning.backlog.audit.last_24h.observed_cycles=7;
 gap.metadata.review.skill_learning.backlog.translation.last_24h.observed_cycles=7;
 const partial=a.pressure([gap],now);
 assert.equal(partial.basis,'confirmed_inventory');assert.equal(partial.active,true);
 assert.equal(partial.translation_change,null);assert.equal(partial.audit_change,null);
 assert.equal(a.allocation(partial,{status:'idle',processed:0,ready:0}).translation_cap,7);
 assert.equal(a.allocation(partial,{status:'unverified',processed:0,ready:0}).translation_cap,4);
 assert.equal(a.allocation(partial,null).research_cap,3);
 assert.equal(a.allocation(partial,null).central_cap,11);
 assert.equal(a.pressure([gap],now+21600000),null);
 const invalid=structuredClone(gap);invalid.metadata.audit.cooldownRemaining=11;
 assert.equal(a.pressure([invalid],now),null);
 const unconfirmed=structuredClone(gap);unconfirmed.metadata.review.translation.storageConfirmed=false;
 assert.equal(a.pressure([unconfirmed],now),null);
 const malformed=structuredClone(gap);malformed.metadata.review.skill_learning.backlog.audit.last_24h.closing=322;
 assert.equal(a.pressure([malformed],now),null);
 const missingOpening=structuredClone(gap);Object.assign(missingOpening.metadata.review.skill_learning.backlog.audit.last_24h,{opening:null,net_change:null});
 assert.equal(a.pressure([missingOpening],now).basis,'confirmed_inventory');
 assert.equal(a.activePressure({...partial,translation_change:0}),false);
 const goal={id:'goal_11111111-1111-4111-8111-111111111111',type:'goal',language:'en',snippet:'goal_state=actionable; target=/en/packages'};
 const linked={lang:'en',kind:'packages',target:'/packages',evidence_ids:[goal.id]};
 const wrong={...linked,kind:'service',target:'company-formation'};
 const generated={opportunities:[{}],goals:[{}],drafts:[{}],editorial_actions:[wrong,linked,linked]};
 const filtered=a.admit(generated,{en:[goal]},p);
 assert.equal(filtered.policy,'existing_goal_only');assert.deepEqual(filtered.result.editorial_actions,[linked]);
 assert.equal(filtered.result.goals.length,0);assert.equal(filtered.result.drafts.length,0);
 assert.equal(filtered.result.opportunities.length,1);assert.deepEqual(filtered.deferred,{goals:1,drafts:1,editorial_actions:2});
 assert.deepEqual(a.admit(generated,{en:[goal]},partial),filtered);
 assert.equal(generated.editorial_actions.length,3);
 assert.equal(a.admit(generated,{en:[goal]},null).result,generated);
 const shrinking=JSON.parse(JSON.stringify(row));shrinking.metadata.review.skill_learning.backlog.translation.last_24h=w(360,355);shrinking.metadata.review.skill_learning.backlog.audit.last_24h=w(322,321);
 assert.equal(a.pressure([shrinking],now).active,true);
 const small=JSON.parse(JSON.stringify(row));small.metadata.review.translation.remainingMissing=40;small.metadata.audit.remaining=39;small.metadata.audit.readyRemaining=29;small.metadata.review.skill_learning.backlog.translation.last_24h=w(41,40);small.metadata.review.skill_learning.backlog.audit.last_24h=w(41,39);
 assert.equal(a.pressure([small],now).active,false);
 const smallGap=structuredClone(small);smallGap.metadata.review.skill_learning.backlog.audit.last_24h.observed_cycles=7;
 assert.equal(a.pressure([smallGap],now),null);
 assert.equal(a.allocation(p,{status:'idle',processed:0,ready:0}).translation_cap,7);
 assert.equal(a.allocation(p,{status:'idle',processed:0,ready:0}).central_cap,11);
 assert.equal(a.allocation(p,{status:'unverified',processed:0,ready:0}).translation_cap,4);
 assert.equal(a.allocation(p,{status:'saved_verified',repair_requests:0}).translation_cap,4);
 assert.equal(a.allocation(p,null).research_cap,3);
 assert.equal(a.allocation(null,{status:'idle',processed:0,ready:0}).translation_cap,4);
 console.log('PASS observed backlog admission preserves existing goal and research while stopping unrelated additions; fresh high inventory preserves drain across a missing receipt; unknown trend remains null; reject stale or inconsistent evidence');
}

// Regression for the actual production retrieval v2 and drain allocation.
// Do not confuse more slots or changed retrieval with a better skill.
{
 const {SKILLS}=require('../src/lib/geo-skill-learning.cjs');
 const {sample,buildAuditExperiment}=require('../src/lib/geo-audit-experiment.cjs');
 const {kinds}=require('../src/lib/geo-audit-outcomes.cjs');
 const catalog=SKILLS.map(name=>({name,sha256:skillVersion(name+'-base')}));
 const base=catalog.find(x=>x.name==='evidence-verification').sha256,candidate=skillVersion('candidate');
 const proposal={version:1,status:'contract_passed_review_required',candidate:{id:'audit-evidence-verdict-v1',skill:'evidence-verification',contract_passed:true,base_sha256:base,candidate_sha256:candidate}};
 const fixture=(cap,revision,selected=cap)=>{
  const by_locale=Object.fromEntries(['ar','en','zh'].map(l=>[l,Object.fromEntries(kinds.map(k=>[k,0]))]));
  for(let i=0;i<selected;i++){const l=['ar','en','zh'][i%3];by_locale[l][i<3?'model_no_issue':'model_uncertain']++;}
  const counts=Object.fromEntries(kinds.map(k=>[k,Object.values(by_locale).reduce((n,l)=>n+l[k],0)]));
  return {review:{skill_learning:{catalog,improvement_trial:proposal}},audit:{status:'saved_partial_audit',evidence_revision:revision,selection_cap:cap,request_budget:4,selected,reviewed:selected,repaired:0,uncertain:counts.model_uncertain,requests:2,searchRequests:3,providerAttempts:[{provider:'groq',engine:'direct_api',model:'openai/gpt-oss-20b',inference_requests:2}],audit_quality:{version:1,confirmed:true,independent_verification:false,selected,reviewed:selected,requests:2,search_requests:3,counts,by_locale}}};
 };
 const s='2026-12-09T00:00:00Z',six=fixture(6,'claim-topic-source-v2'),four=fixture(4,'claim-topic-source-v2');
 assert.equal(sample(s,s)?.selected,undefined); // malformed metadata fails closed
 const x=sample(six,s),y=sample(four,s),old=sample(fixture(4,'claim-facet-retrieval-v1'),s);
 assert.equal(x.selected,6);assert.equal(x.selection_cap,6);assert.equal(y.selected,4);assert(old);
 assert.notEqual(x.other,y.other);assert.notEqual(y.other,old.other);
 const next=sample(fixture(6,'claim-topic-source-v3'),s),nextFour=sample(fixture(4,'claim-topic-source-v3'),s);
 assert(next&&nextFour);assert.notEqual(next.other,x.other);assert.notEqual(next.other,nextFour.other);
 assert.equal(sample(fixture(4,'claim-topic-source-v2',6),s),null);
 assert.equal(sample(fixture(6,'claim-facet-retrieval-v1'),s),null);
 assert.equal(sample(fixture(6,'unknown'),s),null);
 assert.equal(sample({...six,audit:{...six.audit,request_budget:3}},s),null);
 const prior=[row('2026-12-08T18:00:00Z',six),row('2026-12-08T21:00:00Z',six),row('2026-12-08T15:00:00Z',four)];
 const observed=buildAuditExperiment({slot:s,current:six,history:prior,historyAvailable:true});
 assert.equal(observed.status,'baseline_ready_review_required');assert.equal(observed.baseline.cycles,3);assert.equal(observed.baseline.selected,18);
 assert.equal(observed.baseline_frozen,true);assert.equal(observed.approval_granted,false);assert.equal(observed.causal_proof,false);assert.equal(observed.added_inference_requests,0);

 // A three-cycle candidate that loses all useful resolutions must never
 // authorize adoption. Request a reviewed rollback to the exact base hash.
 const poor=fixture(6,'claim-topic-source-v2');
 poor.review.skill_learning.catalog=poor.review.skill_learning.catalog.map(item=>item.name==='evidence-verification'?{...item,sha256:candidate}:item);
 const q=poor.audit.audit_quality;
 for(const l of ['ar','en','zh']){
  q.by_locale[l].model_uncertain+=q.by_locale[l].model_no_issue;
  q.by_locale[l].model_no_issue=0;
 }
 q.counts.model_uncertain+=q.counts.model_no_issue;q.counts.model_no_issue=0;poor.audit.uncertain=6;
 const frozen=structuredClone(six);
 frozen.review.skill_learning.audit_experiment=observed;
 const trialRows=[row(s,frozen),row('2026-12-09T03:00:00Z',poor),row('2026-12-09T06:00:00Z',poor)];
 const failed=buildAuditExperiment({slot:'2026-12-09T09:00:00Z',current:poor,history:trialRows,historyAvailable:true});
 assert.equal(failed.status,'no_improvement_review_required');
 assert.equal(failed.comparable,true);assert.equal(failed.improved,false);
 assert.equal(failed.recommendation,'request_revert_to_base_hash');assert.equal(failed.rollback_sha256,base);
 assert.equal(failed.approval_granted,false);assert.equal(failed.causal_proof,false);assert.equal(failed.added_inference_requests,0);
 assert.equal(failed.baseline.resolved,9);assert.equal(failed.after.resolved,0);
 const receipt=structuredClone(poor);receipt.review.skill_learning.audit_experiment=failed;
 const restored=buildAuditExperiment({slot:'2026-12-09T12:00:00Z',current:six,history:[row('2026-12-09T09:00:00Z',receipt)],historyAvailable:true});
 assert.equal(restored.status,'base_restored_review_required');assert.equal(restored.approval_granted,false);
 assert.equal(restored.recommendation,'review_restored_baseline');
 assert.deepEqual(restored.ledger.frozen,observed.ledger.frozen);
 const newRetrieval=fixture(6,'claim-topic-source-v3');
 const newContext=buildAuditExperiment({slot:'2026-12-09T12:00:00Z',current:newRetrieval,history:[row('2026-12-09T09:00:00Z',receipt)],historyAvailable:true});
 assert.equal(newContext.status,'context_changed_review_required');assert.equal(newContext.comparable,false);assert.equal(newContext.approval_granted,false);
 const changed=fixture(4,'claim-topic-source-v2');
 changed.review.skill_learning.catalog=changed.review.skill_learning.catalog.map(item=>item.name==='evidence-verification'?{...item,sha256:candidate}:item);
 const mismatch=buildAuditExperiment({slot:'2026-12-09T12:00:00Z',current:changed,history:[row('2026-12-09T09:00:00Z',receipt)],historyAvailable:true});
 assert.equal(mismatch.status,'context_changed_review_required');assert.equal(mismatch.approval_granted,false);assert.equal(mismatch.comparable,false);
 console.log('PASS degraded audit candidate requests exact reviewed rollback; restored base and changed context cannot authorize adoption');

 console.log('PASS production retrieval v2 audit cohorts, distinct allocation fingerprints, multilingual baseline and fail-closed unknown revisions');
}

{
 const fs=require('node:fs'),path=require('node:path'),{SKILLS}=require('../src/lib/geo-skill-learning.cjs');
 const root=path.join(__dirname,'..','.opencode','skills');
 const onDisk=fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&fs.existsSync(path.join(root,d.name,'SKILL.md'))).map(d=>d.name).sort();
 assert.equal(SKILLS.length,16);assert.equal(new Set(SKILLS).size,16);
 assert.deepEqual(onDisk,[...SKILLS].sort(),'Skill catalog must cover every repo-owned OpenCode skill');
 for(const name of SKILLS){
  const filename=path.join(root,name,'SKILL.md'),stat=fs.lstatSync(filename);
  assert(stat.isFile()&&stat.size>0&&stat.size<=16000,name+' file contract');
  const md=fs.readFileSync(filename,'utf8'),header=md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  assert(header,name+' frontmatter missing');
  const ids=header[1].split(/\r?\n/).filter(line=>/^name:/.test(line));
  assert.deepEqual(ids,['name: '+name],name+' portable skill identity mismatch');
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)&&name.length<=64);
  assert(/^description:\s*\S/m.test(header[1]),name+' description missing');
  assert(md.slice(header[0].length).trim().length>0,name+' body missing');
 }
 console.log('PASS all 16 repository-owned OpenCode skill identities, descriptions, file bounds and catalog membership');
}

'use strict';
const assert=require('node:assert/strict');
const {sameGoal,measurable,focusGoals,learningSnapshot,planGoalIntake}=require('../src/lib/geo-learning-context.cjs');
const goal=(id,title,metric=[])=>({id,title,success_metrics:metric});
const a=goal('a','Review documentation'),b=goal('b','  REVIEW   documentation '),c=goal('c','Prepare evidence'),d=goal('d','Improve content');
assert(sameGoal(a,b));assert(!sameGoal(a,{...b,related_opportunity_id:'other'}));
assert.deepEqual(focusGoals([a,b,c,d],0,3).map(g=>g.id),['a','c','d']);
assert.deepEqual(focusGoals([a,b,c,d],10800000,1).map(g=>g.id),['c']);
const measured=goal('m','Publish guide',[{metric:'publish_linked_content',target:'1',measurement:'/en/insights/fixture'}]);
assert(measurable(measured));assert.equal(focusGoals([a,c,d,measured],0,1)[0].id,'m');
const now=Date.parse('2026-12-02T12:00:00Z'),tick=String(Math.floor(now/10800000));
const data={geoTranslationProgress:{tick,last:{created:2,updated:0,remainingMissing:394,secret:'never exported'}},geoPostPublicationAudit:{records:[{checked_at:new Date(now-1000).toISOString(),status:'uncertain',reason:'private text'},{checked_at:new Date(now-2000).toISOString(),status:'repaired'},{checked_at:new Date(now-90000000).toISOString(),status:'repaired'}]}};
const metrics=learningSnapshot(data,{nowMs:now,goals:[a,measured],opportunities:[{}],live:10,pending:3});
assert.deepEqual(metrics.site_translation_24h,[2,0,394]);assert.deepEqual(metrics.site_audit_24h,[2,1,1]);assert.equal(metrics.measurable_goals,1);
assert(JSON.stringify(metrics).length<=290);assert(!JSON.stringify(metrics).includes('private text'));assert(!JSON.stringify(metrics).includes('secret'));
assert.equal(learningSnapshot(data,{nowMs:now+90000000,goals:[],opportunities:[],live:0,pending:0}).site_translation_24h,null);
assert.equal(learningSnapshot(null,{nowMs:now,goals:[],opportunities:[],live:0,pending:0}).site_audit_24h,null);
console.log('PASS GEO learning rotates stored goals, reuses exact titles and exposes only bounded historical outcome counts');

// Unmeasurable and duplicate active goals must not inflate saved counts.
const intake=planGoalIntake([{title:'Missing route'},{title:'Active route',publication_target:'/en/packages/'},{title:'New locale',publication_target:'/zh/packages'},{title:'Repeated route',publication_target:'/zh/packages'},{title:' REVIEW documentation ',publication_target:'/packages'}],[{...a,status:'open'},{...measured,status:'open',success_metrics:[{metric:'publish_linked_content',target:'1',measurement:'/en/packages'}]}],p=>typeof p==='string'?(p.endsWith('/')?p.slice(0,-1):p):null);
assert.equal(intake.accepted.length,1);assert.equal(intake.accepted[0].publication_target,'/zh/packages');assert.deepEqual(intake.deferred,{missing_target:1,active_target:2,duplicate_title:1});
console.log('PASS goal intake defers unmeasurable, duplicate and occupied routes');

const {reviewGoalPortfolio,focusActionableGoals}=require('../src/lib/geo-learning-context.cjs');
const scoped=goal('scoped','Draft original package scope explanation with fee separation');
const chinese=goal('zh','完善沙特公司注册服务页面内容');
const sameRoute=goal('zh2','完善公司注册服务页面');
const unsafe=goal('research','Verify MISA official rules before publishing');
const dup=goal('dup','  verify MISA official rules before publishing ');
const milestone={linked_pending:0,linked_published:0,completion_event:null};
const all=[scoped,chinese,sameRoute,unsafe,dup,measured];
const portfolio=reviewGoalPortfolio(all,new Map(all.map(g=>[g.id,milestone])),['/en/packages','/zh/services/company-formation','/en/insights/fixture'],p=>p,3);
assert.equal(portfolio.totals.reviewed,6);
assert.equal(portfolio.totals.duplicate_candidates,1);
assert.equal(portfolio.upgrades.length,2);
assert(portfolio.upgrades.some(p=>p.id==='scoped'&&p.target==='/en/packages'));
assert(!portfolio.upgrades.some(p=>p.id==='research'));
assert.equal(portfolio.rows.filter(p=>p.target==='/zh/services/company-formation'&&p.state==='metric_candidate').length,1);
assert.equal(focusActionableGoals([scoped,measured],[],0,3)[0].id,'m');
assert.equal(focusActionableGoals([scoped,measured],[{evidence_ids:['goal_m']}],0,3)[0].id,'scoped');
console.log('PASS complete goal classification, bounded exact route activation and actionable prioritization');

const {legacyLane,legacyTarget}=require('../src/lib/geo-learning-context.cjs');
const explicit=goal('ar-copy','تحسين محتوى صفحة تأسيس شركة للمستثمرين غير السعوديين');
const ranking=goal('rank','تحسين ترتيب الصفحة لخدمة "تأسيس شركة في السعودية"');
assert.equal(legacyTarget(explicit),'/services/company-formation');
assert.equal(legacyTarget(ranking),null);
assert.equal(legacyLane(explicit),'explicit_page_copy');
assert.equal(legacyLane(ranking),'performance_measurement');
assert.equal(legacyLane(unsafe),'research_verification');
assert.equal(legacyLane(goal('tech','Audit internal links')),'technical_review');
assert.equal(legacyLane(goal('guide','Develop comprehensive MISA registration guide')),'publication_scope_review');
const classified=reviewGoalPortfolio([explicit,ranking,unsafe],new Map([explicit,ranking,unsafe].map(g=>[g.id,milestone])),['/services/company-formation'],p=>p,3);
assert.deepEqual(classified.upgrades,[{id:'ar-copy',target:'/services/company-formation'}]);
assert.equal(classified.lanes.performance_measurement,1);
assert.equal(classified.lanes.research_verification,1);
assert.equal(learningSnapshot(data,{nowMs:now,goals:[a],opportunities:[],live:1,pending:1,completedPublicationGoals:2}).completed_publication_goals_28d,2);
assert.equal(learningSnapshot(data,{nowMs:now,goals:[a],opportunities:[],live:1,pending:1,completedPublicationGoals:null}).completed_publication_goals_28d,null);
console.log('PASS goal scope classification and measured publication-history feedback without ranking or verification claims');

const {processingHistory}=require('../src/lib/geo-learning-context.cjs');
const receipt=(age,created,remaining,status='translations_saved')=>({entity_id:new Date(Math.floor((now-age)/10800000)*10800000).toISOString(),created_at:new Date(now-age).toISOString(),metadata:{review:{translation:{status,created,updated:0,requests:3,remainingMissing:remaining}},audit:{status:'saved_partial_audit',reviewed:4,repaired:0,uncertain:4,requests:4,remaining:239},private:'NEVER_RETURN'}});
const history=processingHistory([receipt(10801000,3,353),receipt(10800001,99,1),receipt(1000,5,348),receipt(90000000,1000,0)],now);
assert.equal(history.cycles,2);assert.deepEqual(history.translation,[2,8,0,6,348]);assert.deepEqual(history.audit,[2,8,0,8,8,239]);assert.deepEqual(history.attempts,[6,8]);
assert.equal(processingHistory(null,now),null);
assert.equal(processingHistory([receipt(1000,99,0,'save_unconfirmed')],now).translation,null);
assert(!JSON.stringify(history).includes('NEVER_RETURN'));
console.log('PASS 24h worker receipt totals deduplicate cycles and never treat unsaved translations as outcomes');

const {focusMeasuredGoals}=require('../src/lib/geo-learning-context.cjs');
const mg=(id,path,priority='high')=>({id,title:id,priority,success_metrics:[{metric:'publish_linked_content',target:'1',measurement:path}]});
const measuredGoals=[mg('a','/en/packages'),mg('b','/services/company-formation'),mg('c','/zh/services/misa-license'),mg('d','/en/services/misa-license')];
const evidence=(impressions,clicks,observedDays=28)=>({coverageDays:28,observedDays,impressions,clicks});
const signals={'/en/packages':evidence(200,50),'/services/company-formation':evidence(500,50),'/zh/services/misa-license':evidence(900,20,27),'/en/services/misa-license':evidence(600,10)};
const chosen=focusMeasuredGoals(measuredGoals,[],0,3,signals);
assert.deepEqual(chosen.map(g=>g.id),['d','b','a']);
assert.deepEqual(focusMeasuredGoals(measuredGoals,[],0,3,null),focusActionableGoals(measuredGoals,[],0,3));
assert(!focusMeasuredGoals(measuredGoals,[{evidence_ids:['goal_d']}],0,3,signals).some(g=>g.id==='d'));
assert.equal(focusMeasuredGoals([{...measuredGoals[0],priority:'critical'},...measuredGoals.slice(1)],[],0,3,signals)[0].id,'a');
assert.deepEqual(focusMeasuredGoals(measuredGoals,[],0,3,{'/en/packages':evidence(1,2)}),focusActionableGoals(measuredGoals,[],0,3));
console.log('PASS evidence-ranked strategic priorities require complete measured page data, preserve owner priority and exploration');

const {planAuditQueue}=require('../src/lib/geo-audit-queue.cjs');
const h=3600000, auditNow=Date.parse('2026-12-05T06:00:00Z');
const row=(key,digest='v1',hasImprovement=false)=>({key,digest,hasImprovement});
const rec=(key,age,status='uncertain',digest='v1')=>({key,digest,status,checked_at:new Date(auditNow-age*h).toISOString()});
const rows=[row('new-a'),row('new-b'),row('new-c'),row('new-d'),row('retry'),row('cool'),row('source'),row('changed','v2'),row('done'),row('old')];
const auditRecords=[rec('retry',7),rec('cool',3),rec('source',7,'source_unavailable'),rec('changed',1),rec('done',12,'repaired'),rec('old',721,'no_issue_found')];
const qPlan=planAuditQueue(rows,auditRecords,auditNow);
assert.equal(qPlan.selected.length,4);assert.equal(qPlan.retrySelected,1);assert.equal(qPlan.freshSelected,3);
assert.equal(qPlan.cooling,2);assert.equal(qPlan.ready,7);assert.equal(qPlan.outstanding,9);
assert.equal(qPlan.selected[0].key,'retry');
assert(!qPlan.selected.some(r=>['cool','source','done'].includes(r.key)));
assert.equal(planAuditQueue([row('a')],[rec('a',7),rec('a',16),rec('a',16)],auditNow).cooling,1);
assert.equal(planAuditQueue([row('a','new')],[rec('a',1)],auditNow).selected.length,1);
assert.equal(planAuditQueue([row('a')],[rec('a',13,'source_unavailable')],auditNow).retrySelected,1);
assert.equal(planAuditQueue([row('a'),row('a')],[],auditNow,99).selected.length,1);
console.log('PASS post-publication queue retains fresh work, exponential retry cooldown, immediate changed-copy review and separate unresolved totals');

const failed=receipt(1000,99,0,'save_unconfirmed');
const learned=processingHistory([failed,receipt(10801000,3,353)],now);
assert.deepEqual(learned.translation,[1,3,0,6,353]);
assert.deepEqual(learned.zeroOutcome,[1,2]);
assert.equal(processingHistory([{...failed,entity_id:'invalid'}],now).cycles,0);
assert.equal(processingHistory([receipt(90000000,1,1)],now).cycles,0);
assert.equal(processingHistory(Array(32).fill(failed),now),null);
const missingCalls=receipt(1000,0,0,'translation_unavailable');delete missingCalls.metadata.review.translation.requests;
assert.deepEqual(processingHistory([missingCalls],now).unknown,[1,0]);
const rejection=receipt(1000,2,300);rejection.metadata.review.translation.rejected={translation_faq_quality:2,translation_slot_missing:1,private:'NO'};
assert.deepEqual(processingHistory([rejection],now).topRejections,[['translation_faq_quality',2],['translation_slot_missing',1]]);
console.log('PASS explicit cycle receipts, failed-attempt denominators, unknown calls, bounded rejection learning and queue evidence');

const {existingGuideScope}=require('../src/lib/geo-learning-context.cjs');
const guideGoal=(id,title,extra={})=>({...goal(id,title),description:'OpenCode candidate; human and evidence review required',...extra});
const guideA=guideGoal('guide-a','Develop comprehensive MISA registration guide'),guideB=guideGoal('guide-b','Enhance MISA Registration Guide'),guideC=guideGoal('guide-c','إعداد دليل شامل لتسجيل MISA للمستثمرين الأجانب');
const unrelated=guideGoal('guide-verify','Verify current MISA registration guide'),linkedGuide=guideGoal('guide-linked','Create Comprehensive MISA Registration Guide',{related_opportunity_id:'opp'});
const guideGoals=[guideA,guideB,guideC,unrelated,linkedGuide];
const guideRoutes=['/en/insights/misa-registration-guide','/insights/misa-registration-guide'];
const guidePlan=reviewGoalPortfolio(guideGoals,new Map(guideGoals.map(g=>[g.id,milestone])),guideRoutes,p=>p);
assert.equal(guidePlan.routeReviewGroups.length,2);
assert.equal(guidePlan.totals.existing_route_review,2);assert.equal(guidePlan.totals.shared_route_review,1);
assert.deepEqual(guidePlan.routeReviewGroups[0].goal_ids,['guide-a','guide-b']);
assert.equal(guidePlan.upgrades.length,0);assert.equal(guidePlan.totals.needs_scope,5);
assert.equal(existingGuideScope(linkedGuide),null);
assert.equal(existingGuideScope({...guideA,description:'Different owner purpose'}),null);
assert.equal(existingGuideScope(unrelated),null);
assert.equal(reviewGoalPortfolio([guideA],new Map([['guide-a',milestone]]),[],p=>p).routeReviewGroups.length,0);
assert.equal(reviewGoalPortfolio([guideA],new Map([['guide-a',{...milestone,linked_pending:1}]]),guideRoutes,p=>p).routeReviewGroups.length,0);
const improvementQueue=planAuditQueue([row('a'),row('b'),row('c'),row('d'),row('older-improvement','v1',true)],[rec('older-improvement',721,'no_issue_found')],auditNow);
assert.equal(improvementQueue.selected.length,4);assert.equal(improvementQueue.selected[0].key,'older-improvement');
assert(!planAuditQueue([row('a'),row('cool-improvement','v1',true)],[rec('cool-improvement',1)],auditNow).selected.some(r=>r.key==='cool-improvement'));
console.log('PASS existing guide scope groups preserve open goals and reserve one eligible route-improvement audit slot without expanding budgets');

const routeA=mg('route-a','/en/packages'),routeB=mg('route-b','/en/packages/'),routeC=mg('route-c','/en/services/company-formation'),routeD=mg('route-d','/en/services/misa-license');
const distinctGoals=[routeA,routeB,routeC,routeD];
assert.deepEqual(focusActionableGoals(distinctGoals,[],0,3).map(g=>g.id),['route-a','route-c','route-d']);
assert.deepEqual(focusActionableGoals(distinctGoals,[],10800000,3).map(g=>g.id),['route-b','route-c','route-d']);
assert.deepEqual(focusActionableGoals(distinctGoals,[{evidence_ids:['goal_route-a']}],0,3).map(g=>g.id),['route-c','route-d']);
const distinctSignals={'/en/packages':evidence(500,0),'/en/packages/':evidence(500,0),'/en/services/company-formation':evidence(300,0),'/en/services/misa-license':evidence(200,0)};
const routeFocus=focusMeasuredGoals(distinctGoals,[],0,3,distinctSignals);
assert.equal(routeFocus.length,3);
assert.equal(new Set(routeFocus.map(g=>g.success_metrics[0].measurement.replace(/\/$/,''))).size,3);
assert(!focusMeasuredGoals(distinctGoals,[{evidence_ids:['goal_route-a']}],0,3,distinctSignals).some(g=>g.id==='route-b'));
assert.equal(focusGoals([routeA,{...routeC,title:routeA.title}],0,3).length,2);
console.log('PASS distinct destination focus rotates existing goals, avoids pending route conflicts and retains distinct goals');

const {goalScopeContract}=require('../src/lib/geo-learning-context.cjs');
for(const lane of ['explicit_page_copy','research_verification','performance_measurement','technical_review','publication_scope_review','manual_scope']){
 const plan=goalScopeContract({lane});
 assert.equal(plan.state,'review_required');assert.equal(plan.requires_human,true);assert.equal(plan.can_close,false);assert.equal(plan.target,null);assert(plan.criterion.length>10);
}
assert.equal(goalScopeContract({lane:'invented'}),null);
assert.equal(goalScopeContract({lane:'explicit_page_copy',target:'/packages'}).target,'/packages');
assert(guidePlan.rows.every(r=>r.scope_proposal?.requires_human===true));
assert(guidePlan.rows.every(r=>r.scope_proposal?.proposed_deliverables===1&&r.scope_proposal?.subject));
assert(guidePlan.reviewQueue.length>0&&guidePlan.reviewQueue.length<=12);
assert(guidePlan.reviewQueue.every(r=>r.requires_human===true&&r.can_close===false&&guideGoals.some(g=>g.id===r.goal_id)));
console.log('PASS legacy goal-specific evidence contracts preserve goals and do not fabricate completion or targets');

{
 const at='2026-12-07T10:00:00Z',updated='2026-12-06T00:00:00Z',now=Date.parse('2026-12-07T11:00:00Z');
 const gs=Array.from({length:4},(_,i)=>guideGoal('scope-'+i,'Verify official source '+i,{updated_at:updated,created_at:updated}));
 const pm=new Map(gs.map(g=>[g.id,milestone]));
 const p=reviewGoalPortfolio(gs,pm,[],x=>x,3,[],now);
 assert.equal(p.reviewQueue.length,2);
 const receipts=p.reviewQueue.map(q=>({entity_id:q.goal_id,actor:'owner_directed_review',created_at:at,metadata:{version:1,id:q.goal_id,goal_title:gs.find(g=>g.id===q.goal_id).title,checked_at:at,owner_requested_execution:true,goal_closed:false,public_content_changed:false,human_specialist_verified:false,state:'partial_evidence_prepared',scope:'Check source',output:'Prepared evidence'}}));
 const rotated=reviewGoalPortfolio(gs,pm,[],x=>x,3,receipts,now);
 assert.equal(rotated.preparedScopes.length,2);assert.equal(rotated.reviewQueue.length,2);
 assert(rotated.reviewQueue.every(q=>!receipts.some(r=>r.entity_id===q.goal_id)));
 assert.equal(rotated.totals.needs_scope,p.totals.needs_scope);
 assert(rotated.preparedScopes.every(q=>q.can_close===false&&q.requires_review===true));
 const stale=gs.map(g=>({...g,updated_at:'2026-12-07T10:30:00Z'}));
 assert.equal(reviewGoalPortfolio(stale,pm,[],x=>x,3,receipts,now).preparedScopes.length,0);
 const forged=receipts.map(r=>({...r,actor:'unknown'}));
 assert.equal(reviewGoalPortfolio(gs,pm,[],x=>x,3,forged,now).preparedScopes.length,0);
 assert.equal(reviewGoalPortfolio(gs,pm,[],x=>x,3,null,now).scopeReceiptStatus,'unavailable');
 console.log('PASS prepared scope receipts rotate batches without closing goals; stale or untrusted receipts cannot defer work');
}

{
 const at='2026-12-07T11:00:00Z',updated='2026-12-06T00:00:00Z',now=Date.parse('2026-12-07T11:30:00Z');
 const gs=Array.from({length:4},(_,i)=>guideGoal('group-'+i,'Verify official source '+i,{updated_at:updated,created_at:updated}));
 const pm=new Map(gs.map(g=>[g.id,milestone]));
 const receipt=(id,members)=>({entity_id:'2026-12-07:'+id,actor:'owner_directed_planning',created_at:at,metadata:{id,version:1,state:'grouped_execution_plan',goal_closed:false,public_content_changed:false,checked_at:at,members:members.map(g=>({id:g.id,title:g.title,updated_at:g.updated_at}))}});
 const receipts=[receipt('registration',gs.slice(0,3)),receipt('formation',gs.slice(3))];
 const p=reviewGoalPortfolio(gs,pm,[],x=>x,3,[],now,receipts);
 assert.equal(p.workPackageSummary.mapped_goals,4);
 assert.equal(p.workPackageSummary.packages,2);
 assert.equal(p.reviewQueue.length,2);
 assert.equal(new Set(p.reviewQueue.map(x=>x.work_package)).size,2);
 assert.equal(p.totals.needs_scope,4);
 assert.equal(p.preparedScopes.length,0);
 assert(p.reviewQueue.every(x=>x.can_close===false));
 const stale=gs.map(g=>({...g,updated_at:'2026-12-07T11:20:00Z'}));
 assert.equal(reviewGoalPortfolio(stale,pm,[],x=>x,3,[],now,receipts).workPackageSummary.mapped_goals,0);
 assert.equal(reviewGoalPortfolio(gs,pm,[],x=>x,3,[],now,[...receipts,receipt('cost',gs.slice(0,1))]).workPackageSummary.mapped_goals,3);
 assert.equal(reviewGoalPortfolio(gs,pm,[],x=>x,3,[],now,null).workPackageSummary,null);
 console.log('PASS shared work-package queue keeps exact goal revision, rotates distinct topics and does not count plans as preparation or closure');
}

{
 const at='2026-12-07T11:00:00Z',updated='2026-12-06T00:00:00Z',now=Date.parse('2026-12-07T11:30:00Z');
 const goals=[
  guideGoal('low-source','Verify official fee source',{priority:'medium',updated_at:updated,created_at:updated}),
  guideGoal('high-technical','Audit internal links for registration',{priority:'high',updated_at:updated,created_at:updated}),
  guideGoal('critical-source','Verify official capital rules',{priority:'critical',updated_at:updated,created_at:updated}),
  guideGoal('high-source','Verify official document list',{priority:'high',updated_at:updated,created_at:updated}),
  guideGoal('high-source-extra','Verify official renewal rules',{priority:'high',updated_at:updated,created_at:updated})
 ];
 const p=reviewGoalPortfolio(goals,new Map(goals.map(g=>[g.id,milestone])),[],x=>x,3,[],now,[{
  entity_id:'2026-12-07:registration',actor:'owner_directed_planning',created_at:at,metadata:{id:'registration',version:1,state:'grouped_execution_plan',goal_closed:false,public_content_changed:false,checked_at:at,members:goals.slice(0,2).map(g=>({id:g.id,title:g.title,updated_at:g.updated_at}))}
 }]);
 assert.equal(p.reviewQueue[0].goal_id,'critical-source');
 assert(p.reviewQueue.some(q=>q.goal_id==='high-technical'&&q.work_package==='registration'));
 assert(!p.reviewQueue.some(q=>q.goal_id==='low-source'));
 assert.equal(p.reviewQueue.filter(q=>q.lane==='research_verification').length,2);
 assert(p.reviewQueue.every(q=>q.can_close===false&&q.requires_human===true));
 assert.equal(p.totals.reviewed,5);
 assert.equal(p.totals.needs_scope,5);
 console.log('PASS cross-lane goal priority reserves packages for higher-priority work while retaining lane limits and no automatic closure');
}

{
 const expanded=receipt(1000,8,296);
 Object.assign(expanded.metadata.review.translation,{request_budget:7,drain_selection_cap:12,requests:7,selected:12});
 Object.assign(expanded.metadata.audit,{request_budget:4,selection_cap:6,selected:6,reviewed:6,repaired:0,uncertain:6,remaining:371,readyRemaining:357,cooldownRemaining:14});
 const h=processingHistory([expanded],now);
 assert.deepEqual(h.translation,[1,8,0,7,296]);assert.deepEqual(h.audit,[1,6,0,6,4,371]);assert.deepEqual(h.attempts,[7,4]);assert.deepEqual(h.unknown,[0,0]);assert.deepEqual(h.queue,[357,14]);
 const invalid=structuredClone(expanded);invalid.metadata.review.translation.request_budget=4;invalid.metadata.audit.request_budget=3;
 const rejected=processingHistory([invalid],now);
 assert.equal(rejected.translation,null);assert.equal(rejected.audit,null);assert.deepEqual(rejected.unknown,[1,1]);
 const over=structuredClone(expanded);over.metadata.review.translation.requests=8;over.metadata.audit.reviewed=7;
 const rejectedOver=processingHistory([over],now);
 assert.equal(rejectedOver.translation,null);assert.equal(rejectedOver.audit,null);assert.deepEqual(rejectedOver.unknown,[1,0]);
 const normalDrain=structuredClone(expanded);Object.assign(normalDrain.metadata.review.translation,{request_budget:4,drain_selection_cap:9,requests:4,selected:9});
 assert.deepEqual(processingHistory([normalDrain],now).translation,[1,8,0,4,296]);
 console.log('PASS historical processing counts recognize approved 4/7-request translation and 4/6-slot audit allocations; invalid or excessive receipts stay unknown');
}

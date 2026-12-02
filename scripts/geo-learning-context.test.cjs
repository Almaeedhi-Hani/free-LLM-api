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

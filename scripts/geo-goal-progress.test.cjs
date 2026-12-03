'use strict';
const assert=require('node:assert/strict');
const {linkedMilestones}=require('../src/lib/geo-goal-progress.cjs');
const goal={id:'g',created_at:'2026-11-20T00:00:00Z',success_metrics:[]};
const item={id:'i',lang:'en',status:'approved',path:'/en/insights/test',createdAt:'2026-11-21T00:00:00Z',evidence_ids:['goal_g']};
const event={id:'p',item_id:'i',language:'en',target_path:item.path,status:'published',published_at:'2026-11-21T00:00:00Z',after_item:{...item}};
let result=linkedMilestones(goal,[item],[event]);
assert.equal(result.linked_published,1);assert.equal(result.completion_event,null);
const measurable={...goal,success_metrics:[{metric:'publish_linked_content',target:'1',measurement:item.path}]};
assert.equal(linkedMilestones(measurable,[item],[event]).completion_event,event);
for(const bad of [{...event,rolled_back_at:'2026-11-22T00:00:00Z'},{...event,after_item:{...item,evidence_ids:[]}},{...event,language:'zh'},{...event,published_at:'2026-11-19T00:00:00Z'}]){
 assert.equal(linkedMilestones(measurable,[item],[bad]).linked_published,0);
 assert.equal(linkedMilestones(measurable,[item],[bad]).completion_event,null);
}
assert.equal(linkedMilestones(measurable,[{...item,status:'pending'}],[event]).linked_pending,1);
assert.equal(linkedMilestones(measurable,[{...item,status:'pending'}],[event]).completion_event,null);
assert.equal(linkedMilestones(measurable,[{...item,evidence_ids:[]}],[event]).linked_published,0);
assert.equal(linkedMilestones({...measurable,success_metrics:[{metric:'verify_sources',target:'1',measurement:item.path}]},[item],[event]).completion_event,null);
console.log('PASS goal milestones require exact recorded publication links; legacy research goals stay open');

const activated={...measurable,success_metrics:[{...measurable.success_metrics[0],activated_at:'2026-11-22T00:00:00Z'}]};
assert.equal(linkedMilestones(activated,[item],[event]).completion_event,null);
assert.equal(linkedMilestones(activated,[item],[event]).linked_published,1);
const newEvent={...event,published_at:'2026-11-23T00:00:00Z'};
assert.equal(linkedMilestones(activated,[item],[newEvent]).completion_event,newEvent);
assert.equal(linkedMilestones({...activated,success_metrics:[{...activated.success_metrics[0],activated_at:'invalid'}]},[item],[newEvent]).completion_event,null);

'use strict';
const assert=require('node:assert/strict');
const g=require('../src/lib/geo-repair-model-provider.cjs');
const direct=require('./geo-direct-model-providers.cjs');
const router=require('../src/lib/geo-openrouter-review.cjs');
const repair=require('../src/lib/geo-backlog-repair.cjs');
const planner=require('./geo-opencode-planner.cjs');
const rows=Array.from({length:4},(_,slot)=>({slot,kind:slot%2?'editorial':'faq',locale:['ar','en','zh','en'][slot],original:'Original public topic '.repeat(80),excerpts:Array.from({length:18},(_,i)=>({url:'https://misa.gov.sa/',text:('Official fixture sentence '+i+' ').repeat(15)}))}));
const keyEnv={GROQ_API_KEY:'synthetic',GEMINI_API_KEY:'synthetic',OPENROUTER_API_KEY:'synthetic',GEO_REPAIR_GROQ_FREE_ONLY:'true',GEO_REPAIR_GEMINI_FREE_ONLY:'true'};
const fixture={opportunities:[],drafts:[],editorial_actions:[],goals:[{slot:0,q:'Test question',a:'Test answer from fixture only'}]};
(async()=>{
 // No provider requests: exercise real filesystem isolation and pinned dependency validation.
 {
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
  const agent=require('./geo-opencode-agent.cjs'),{createIsolatedGeoWorkspace}=require('./geo-opencode-runtime.cjs');
  const fixtureRoot=fs.mkdtempSync(path.join(os.tmpdir(),'geo-config-deps-test-'));
  const workspace=createIsolatedGeoWorkspace('Synthetic fixture');
  try{
   const plugin=path.join(fixtureRoot,'node_modules','@opencode-ai','plugin');
   fs.mkdirSync(plugin,{recursive:true});
   fs.writeFileSync(path.join(plugin,'package.json'),JSON.stringify({version:agent.version}));
   const manifest={dependencies:{'@opencode-ai/plugin':agent.version}};
   fs.writeFileSync(path.join(fixtureRoot,'package.json'),JSON.stringify(manifest));
   fs.writeFileSync(path.join(fixtureRoot,'package-lock.json'),JSON.stringify({packages:{'':manifest}}));
   agent.seedConfigDependencies(workspace,fixtureRoot);
   for(const dir of [path.join(workspace.runtimeEnv.XDG_CONFIG_HOME,'opencode'),path.join(workspace.workDir,'.opencode')]){
    assert.equal(fs.realpathSync(path.join(dir,'node_modules')),fs.realpathSync(path.join(fixtureRoot,'node_modules')));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'package-lock.json'),'utf8')).packages[''],manifest);
   }
   assert(workspace.runtimeEnv.OPENCODE_DB.startsWith(workspace.workDir));
   fs.writeFileSync(path.join(plugin,'package.json'),JSON.stringify({version:'wrong'}));
   assert.throws(()=>agent.seedConfigDependencies(workspace,fixtureRoot),/config_dependencies_unverified/);
   workspace.cleanup();assert(fs.existsSync(plugin));
   console.log('PASS: pinned OpenCode config dependencies seeded in both isolated roots; session cleanup preserves build dependencies');
  }finally{workspace.cleanup();fs.rmSync(fixtureRoot,{recursive:true,force:true});}
 }

 // Frozen behavioral evaluation uses the existing guarded gateway and a
 // strict one-request allocation; fixtures here are mocked, not real scores.
 {
  const sem=require('../src/lib/geo-skill-semantic-eval.cjs');
  const fs=require('node:fs'),path=require('node:path'),{skillVersion}=require('../src/lib/geo-skill-learning.cjs'),{PATCH}=require('../src/lib/geo-skill-trial.cjs');
  const files=new Map(['evidence-verification','content-strategy','saudi-investment-expert','skill-improvement'].map(n=>[n,fs.readFileSync(path.join(__dirname,'..','.opencode','skills',n,'SKILL.md'),'utf8')]));
  const raw=files.get('evidence-verification'),candidate=raw.replace(/^## Output(?: specification)?\s*$/im,m=>PATCH+'\n'+m);
  const start=Date.parse('2026-12-06T00:00:00Z'),slotAt=i=>new Date(start+i*10800000).toISOString().replace('.000Z','Z');
  const receipt=(i,m)=>({entity_id:slotAt(i),created_at:new Date(start+i*10800000+60000).toISOString(),metadata:{review:{skill_learning:m}}});
  const prior=receipt(0,{improvement_trial:{candidate:{contract_passed:true,base_sha256:skillVersion(raw),candidate_sha256:skillVersion(candidate),policy_sha256:skillVersion(files.get('skill-improvement')),patch:PATCH}}});
  const env={GROQ_API_KEY:'fixture',GEO_REPAIR_GROQ_FREE_ONLY:'true'};
  const history=[prior];let last;
  const opts=i=>({slot:slotAt(i),history,historyAvailable:true,files,env});
  for(let i=1;i<=6;i++){
   const p=sem.plan(opts(i));assert(p?.pending);
   const cases=sem.fixture(p.pending.batch);
   const arm=p.pending.arm;
   const x=await sem.execute(p,{slot:slotAt(i),env,gateway:{runRepairs:async o=>{
    assert.equal(o.maxRequests,1);assert.equal(o.allowAgent,false);assert.deepEqual(o.providerOrder,['groq']);
    assert.equal(o.loadSkill('evidence-verification').includes(PATCH),arm==='candidate');
    assert.equal(o.env.GEMINI_API_KEY,'');assert.equal(o.env.OPENROUTER_API_KEY,'');
    return {requests:1,attempts:[{provider:'groq',model:'openai/gpt-oss-20b',actual_model:'openai/gpt-oss-20b',engine:'direct_api',inference_requests:1,result:'proposed'}],proposals:cases.map((c,j)=>({slot:j,verdict:c.expected,reason:'fixture',fields:[c.entry.copy_fields[0],c.correct]}))};
   }}});
   assert.deepEqual(x.scores,[true,true,true]);assert.equal(x.ledger.length,i);assert.equal(x.approved,false);assert.equal(x.activated,false);
   history.push(receipt(i,{semantic_trial:x}));last=x;
  }
  assert.equal(last.comparison.complete,true);assert.equal(last.comparison.baseline,9);assert.equal(last.comparison.candidate,9);assert.equal(last.comparison.improved,false);
  const done=sem.plan({...opts(7),history:[history.at(-1)]});assert.equal(done.pending,null);
  assert.equal((await sem.execute(done,{slot:slotAt(7),env,gateway:{runRepairs:assert.fail}})).requests,0);
  const p=sem.plan({...opts(1),history:[prior]});
  const denied=await sem.execute(p,{slot:slotAt(1),env,gateway:{runRepairs:async()=>({requests:0,attempts:[],proposals:[]})}});
  assert.equal(denied.status,'unavailable');assert.equal(denied.ledger[0].scores,null);
  assert.equal(sem.plan({...opts(1),historyAvailable:false}),null);
  assert.equal(sem.plan({...opts(1),env:{...env,GEO_SKILL_SEMANTIC_EVAL_ENABLED:'false'}}),null);
  // A zero-request provider hold is not a behavioral score. Preserve the
  // five completed cells, recover exactly the missing baseline cell once.
  const held=last.ledger.filter(a=>a.batch!==2||a.arm!=='base').map(a=>a.batch===2&&a.arm==='candidate'?{...a,slot:slotAt(7)}:a);
  held.push({slot:slotAt(5),batch:2,arm:'base',requests:0,scores:null},{slot:slotAt(6),batch:2,arm:'base',requests:0,scores:null});
  held.sort((a,b)=>a.slot.localeCompare(b.slot));
  const incomplete={...last,slot:slotAt(7),ledger:held};
  const recovered=sem.plan({...opts(8),history:[receipt(7,{semantic_trial:incomplete})]});
  assert.deepEqual(recovered.pending,{batch:2,arm:'base',recovery:true});
  assert.equal(recovered.samples.length,5);assert.deepEqual(recovered.attempts,held);
  const result=await sem.execute(recovered,{slot:slotAt(8),env,gateway:{runRepairs:async o=>{
   assert.equal(o.maxRequests,1);assert.equal(o.allowAgent,false);assert.deepEqual(o.providerOrder,['groq']);
   assert(!o.loadSkill('evidence-verification').includes(PATCH));
   return {requests:1,attempts:[{provider:'groq',model:'openai/gpt-oss-20b',actual_model:'openai/gpt-oss-20b',engine:'direct_api',inference_requests:1,result:'proposed'}],proposals:sem.fixture(2).map((c,j)=>({slot:j,verdict:c.expected,reason:'fixture',fields:[c.entry.copy_fields[0],c.correct]}))};
  }}});
  assert.equal(result.comparison.complete,true);assert.equal(result.comparison.baseline,9);assert.equal(result.comparison.candidate,9);assert.equal(result.comparison.improved,false);assert.equal(result.ledger.at(-1).recovery,true);
  assert.equal(sem.plan({...opts(9),history:[receipt(8,{semantic_trial:result})]}).pending,null);
  const unavailable=await sem.execute(recovered,{slot:slotAt(8),env,gateway:{runRepairs:async()=>({requests:0,attempts:[],proposals:[]})}});
  const exhausted=sem.plan({...opts(9),history:[receipt(8,{semantic_trial:unavailable})]});
  assert.equal(exhausted.pending,null);assert.equal(exhausted.samples.length,5);
  const final=await sem.execute(exhausted,{slot:slotAt(9),env,gateway:{runRepairs:assert.fail}});
  assert.equal(final.status,'comparison_exhausted');assert.equal(final.comparison.complete,false);assert.equal(final.requests,0);
  const charged={...incomplete,ledger:held.map(a=>a.batch===2&&a.arm==='base'?{...a,requests:1}:a)};
  assert.equal(sem.plan({...opts(8),history:[receipt(7,{semantic_trial:charged})]}).pending,null);
  console.log('PASS one bounded recovery for an unscored zero-call semantic arm; no repeated scored cells or extra quota');
  console.log('PASS frozen nine multilingual verdict cases, paired actual-model identity, bounded ledger and no automatic adoption');
 }

 {
  const d=require('../src/lib/geo-drain-editorial.cjs');
  const pages=Object.fromEntries(Object.entries(d.proofRequirements).map(([u,phrases])=>[u,phrases.map(p=>p+'، نص الاختبار')]));
  assert(d.sourceProof(pages));
  assert(!d.sourceProof({...pages,[d.FAQ]:[]}));
  assert(!d.sourceProof({...pages,[d.LAW]:pages[d.LAW].slice(1)}));
  const diagnostics=d.sourceDiagnostics({...pages,[d.LAW]:pages[d.LAW].slice(1)});
  assert.deepEqual(diagnostics.find(x=>x.url===d.LAW).missing,[1]);
  assert.equal(diagnostics.find(x=>x.url===d.FAQ).matched,3);
  assert(d.proofRequirements[d.LAW][0].includes('قبل مباشرة أي استثمار'));
  assert(d.proofRequirements[d.LAW][1].includes('ولا يسري ذلك'));
  assert(!d.sourceProof({...pages,[d.LAW]:[]}));
  const translationSource=require('node:fs').readFileSync('src/lib/geo-content-translations.ts','utf8');
  assert(translationSource.includes('allowAgent:allocation?.active!==true'));
  assert(translationSource.includes('drain-direct-with-skills-v1'));
  assert.equal(d.inventory([{id:'ed-de79e01be6e596322edf8abd',status:'approved'}]),null);
  assert.equal(d.plan([],pages,'2026-12-07T12:00:00Z'),null);
  assert.equal(Object.keys(d.expected).length,12);
  const entries=Array.from({length:7},(_,slot)=>({slot,kind:'faq',locale:'ar',sourceLocale:'en',fields:['Example question '+slot,'Example answer '+slot]}));
  const run=async(reallocatedIdleReview,mode='translation')=>g.runBatches({entries,mode,batchSize:1,maxRequests:7,reallocatedIdleReview,deadlineMs:40000,env:{...keyEnv,GEMINI_API_KEY:'',OPENROUTER_API_KEY:''},allowAgent:false,loadSkill:()=> 'Fixture skill guidance',generate:async(prompt,model,opts)=>{opts.onRequest();const data=JSON.parse(prompt);return {data:{...fixture,goals:data.entries.map(e=>({slot:e.slot,fields:['مثال للسؤال','إجابة الاختبار'],verdict:'uncertain',reason:'fixture'}))}};},proposalReview:assert.fail});
  const ordinary=await run(0);assert(ordinary.requests<=4);
  const transferred=await run(3);assert.equal(transferred.requests,7);
  const invalid=await run(4);assert(invalid.requests<=4);
  console.log('PASS exact source and revision gate, idle-only translation allocation and unchanged default request ceiling');
 }
 const task=require('../src/lib/geo-task-contract.cjs');
 const queueNow='2026-12-05T12:00:00.000Z',previousAt='2026-12-05T09:00:00.000Z',jobs=[{id:'a',digest:'v1'},{id:'b',digest:'v1'},{id:'c',digest:'v2'}];
 const previousSelections={a:{digest:'v1',at:previousAt},c:{digest:'v1',at:previousAt},removed:{digest:'v1',at:previousAt}};
 assert.equal(task.translationQueueAge(jobs[0],previousSelections,{},Date.parse(queueNow)),previousAt);
 assert.equal(task.translationQueueAge(jobs[1],previousSelections,{},Date.parse(queueNow)),'');
 assert.equal(task.translationQueueAge(jobs[2],previousSelections,{c:previousAt},Date.parse(queueNow)),'');
 const receipts=task.nextTranslationSelections(jobs,[jobs[0]],previousSelections,queueNow);
 assert.deepEqual({...receipts},{a:{digest:'v1',at:queueNow}});
 assert.equal(task.translationQueueAge(jobs[0],receipts,{},Date.parse(queueNow)),queueNow);
 assert.equal(task.translationQueueAge(jobs[1],{b:{digest:'v1',at:'2099-01-01'}},{},Date.parse(queueNow)),'');
 console.log('PASS version-bound translation selection rotation does not count deferred work as inference');
 const auditTask=JSON.stringify({task:'Audit the full published visitor copy',entries:[{slot:0}]});
 assert.equal(task.taskKind(auditTask),'audit');
 assert.equal(task.taskKind('fixture'),null);
 const body={messages:[{role:'system',content:'system fixture'},{role:'user',content:'file placeholder'}],tools:[{type:'function',function:{name:'skill'}}]};
 const bound=task.bindTask(body,auditTask);
 assert.equal(bound.messages[1].content,auditTask);
 assert.equal(body.messages[1].content,'file placeholder');
 assert.equal(task.bindTask({...body,messages:[...body.messages,{role:'user',content:'unexpected'}]},auditTask),null);
 const routed=task.localSkillTurn(body,'audit','fixture');
 assert.equal(routed.data.choices[0].finish_reason,'tool_calls');
 assert.deepEqual(JSON.parse(routed.data.choices[0].message.tool_calls[0].function.arguments),{name:'evidence-verification'});
 assert.equal(task.localSkillTurn({...body,tools:[]},'audit','fixture'),null);
 assert.equal(task.shouldSplit([{fields:['a'.repeat(2000)]},{fields:['b'.repeat(2000)]}],'translation'),true);
 assert.equal(task.shouldSplit([{fields:['a'.repeat(8000)]}],'translation'),false);
 assert.equal(task.shouldSplit([{text:'a'},{text:'b'}],'audit'),false);
 const target={id:'goal_00000000-0000-0000-0000-000000000001',type:'goal',language:'en',snippet:'goal_state=actionable; target=/en/packages; status=open'};
 assert.deepEqual(task.actionableTarget([target],'en'),{goal_id:target.id,target:'/en/packages'});
 assert.equal(task.actionableTarget([target],'ar'),null);
 assert.equal(task.actionableTarget([{...target,snippet:'goal_state=legacy_needs_scope; target=/en/packages; '}],'en'),null);
 assert(task.emptyResearch({opportunities:[],goals:[],drafts:[],editorial_actions:[]}));
 assert(!task.emptyResearch({opportunities:[],goals:[{}],drafts:[],editorial_actions:[]}));
 console.log('PASS canonical task binding, local skill routing, existing goal targeting and output-aware splitting');
 // Pair compatible rows without losing the oldest job or its full fields.
 const packedCompatible=task.packTranslationRows([{slot:0,fields:['a'.repeat(2500)]},{slot:1,fields:['b'.repeat(2500)]},{slot:2,fields:['c'.repeat(500)]},{slot:3,fields:['d'.repeat(500)]}],2,()=>true);
 assert.deepEqual(packedCompatible.map(group=>group.map(r=>r.slot)),[[0,2],[1,3]]);
 assert.deepEqual(task.packTranslationRows([{slot:0},{slot:1}],2,()=>false).map(group=>group.map(r=>r.slot)),[[0],[1]]);
 assert.deepEqual(task.packTranslationRows([{slot:0},{slot:1}],1,()=>true).map(group=>group.map(r=>r.slot)),[[0],[1]]);
 console.log('PASS output-aware compatible pairing preserves oldest translation and every field');
 const runtimePolicy=require('./geo-opencode-agent.cjs').runtimeAllowsCli;
 assert.equal(runtimePolicy({RENDER:'true'}),false);
 assert.equal(runtimePolicy({RENDER_SERVICE_ID:'fixture'}),false);
 assert.equal(runtimePolicy({GITHUB_ACTIONS:'true'}),true);
 assert.equal(runtimePolicy({GEO_OPENCODE_DISABLED:'true',GITHUB_ACTIONS:'true'}),false);
 assert.deepEqual(g.configuration({}),{configured:[],eligible:[],unconfirmed:[]});
 assert.deepEqual(g.configuration({GROQ_API_KEY:'test',NVIDIA_API_KEY:'test'}).eligible,[]);
 assert.deepEqual(g.configuration(keyEnv).eligible,['groq','gemini','openrouter']);
 const prompt=g.buildPrompt(rows);
 const parsed=JSON.parse(prompt);
 assert(prompt.length<=15500);
 assert.equal(parsed.entries.length,4);
 assert(parsed.entries.every(x=>x.excerpts.length>=1&&x.excerpts.every(s=>rows[x.slot].excerpts.some(original=>original.text===s.text))));
 for(const skill of g.SKILLS)assert.equal(parsed.skill_guidance[skill],planner.directSkillGuidance(skill));
 assert(parsed.precedence.includes('Proposals only'));
 const blocked=await g.runRepairs({entries:rows,env:{GROQ_API_KEY:'synthetic'},generate:assert.fail,proposalReview:assert.fail});
 assert.equal(blocked.reason,'free_account_confirmation_missing');assert.equal(blocked.requests,0);
 const missing=await g.runRepairs({entries:rows,env:{},generate:assert.fail,proposalReview:assert.fail});
 assert.equal(missing.reason,'repair_credential_missing');
 const calls=[];
 const result=await g.runRepairs({entries:rows,env:keyEnv,generate:async(prompt,model,opts)=>{
  calls.push(model);assert(opts.strictQuota);opts.onRequest();
  return model.startsWith('groq:')?{error:'rate_limited'}:{data:fixture};
 },proposalReview:assert.fail});
 assert.equal(result.requests,2);assert.equal(result.proposals.length,1);
 assert.deepEqual(calls,['groq:openai/gpt-oss-20b','gemini:gemini-3.1-flash-lite-preview']);
 assert.equal(result.attempts[0].result,'rate_limited');
 const fallback=await g.runRepairs({entries:rows,env:keyEnv,generate:async(prompt,model,opts)=>{
  if(model.startsWith('groq:'))return {error:'provider_quota_cooldown',quota_reason:'verified_daily_budget_missing'};
  opts.onRequest();return {data:{...fixture,goals:[{slot:0,q:'incomplete'}]}};
 },proposalReview:async opts=>({...opts.assessResults([{data:fixture}]),requests:1})});
 assert.equal(fallback.requests,2);assert.equal(fallback.proposals.length,1);assert.equal(fallback.attempts[2].provider,'openrouter');
 const unavailable=await g.runRepairs({entries:rows,env:keyEnv,generate:async()=>({error:'provider_quota_cooldown',quota_reason:'verified_daily_budget_missing'}),proposalReview:async()=>({requests:0,status:'blocked',reason:'reserve_protected'})});
 assert.equal(unavailable.requests,0);assert(!unavailable.reviewed);
 let callsStarted=0;
 const invalidSkill=await g.runRepairs({entries:rows,env:keyEnv,loadSkill:()=>{throw Error('missing')},generate:assert.fail,proposalReview:assert.fail});
 assert.equal(invalidSkill.reason,'repair_skill_or_prompt_unavailable');
 const strict=await direct.generate('public fixture','groq:openai/gpt-oss-20b',{env:keyEnv,strictQuota:true,fetchFn:assert.fail,onRequest:()=>callsStarted++});
 assert.equal(strict.error,'provider_quota_cooldown');assert.equal(callsStarted,0);
 const checkedAt=new Date(Date.now()-4*3600000).toISOString();
 assert(repair.repairDue({status:'blocked',archived:true,attempts:3,reason:'exact_claim_coverage_incomplete',checked_at:checkedAt}));
 assert(repair.repairDue({status:'blocked',archived:true,attempts:3,reason:'exact_claim_coverage_incomplete',checked_at:checkedAt,repair_version:repair.VERSION}));
 assert(!repair.repairDue({status:'blocked',archived:true,reason:'exact_claim_coverage_incomplete',checked_at:checkedAt,repair_attempted_at:new Date().toISOString(),repair_version:repair.VERSION}));
 assert(!repair.repairDue({status:'blocked',archived:true,attempts:3,reason:'policy_unavailable_or_excluded',checked_at:checkedAt}));
 // Single zero-cost proposal must not change dual-review or authorize publication.
 assert.equal(typeof router.runReviews,'function');assert.equal(typeof router.runProposalReview,'function');
 const requests=[],proposalOutputCaps=[];
 const fakeFetch=async(url,opts)=>{
  requests.push(url);
  if(url.endsWith('/chat/completions'))proposalOutputCaps.push(JSON.parse(opts.body).max_tokens);
  const body=url.endsWith('/key')?{data:{is_free_tier:true,free_model_daily_requests:{used:1,limit:50,remaining:49}}}
   :url.endsWith('/models')?{data:[{id:'test/model:free',pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']},context_length:20000}]}
   :{model:'test/model:free',provider:'Fixture',usage:{cost:0},choices:[{message:{content:JSON.stringify(fixture)}}]};
  const raw=JSON.stringify(body);let sent=false;
  return {status:200,ok:true,headers:{get:()=>null},body:{getReader:()=>({read:async()=>sent?{done:true}:(sent=true,{done:false,value:new TextEncoder().encode(raw)}),releaseLock(){},cancel:async()=>{}})}};
 };
 const accountProbe=await router.inspectFreeAccount({env:keyEnv,fetchFn:fakeFetch});
 assert.deepEqual(accountProbe,{status:'verified',free_tier:true,daily_quota_evidence:true,inference_requests:0});
 assert.deepEqual(requests,['https://openrouter.ai/api/v1/key']);
 requests.length=0;
 const proposal=await router.runProposalReview({env:keyEnv,fetchFn:fakeFetch,prompt:'fixture',assessResults:r=>({status:'repair_proposals',reason:'proposed',proposals:r[0].data.goals})});
 assert.equal(proposal.requests,1);assert.equal(proposal.publicationAuthorized,false);assert.equal(proposal.independentGatewayVerified,false);
 assert.equal(proposalOutputCaps.at(-1),3000);
 const expanded=await router.runProposalReview({env:keyEnv,fetchFn:fakeFetch,prompt:'fixture',maxOutputTokens:4500,assessResults:r=>({status:'repair_proposals',reason:'proposed',proposals:r[0].data.goals})});
 assert.equal(expanded.requests,1);assert.equal(expanded.publicationAuthorized,false);assert.equal(proposalOutputCaps.at(-1),4500);
 const bounded=await router.runProposalReview({env:keyEnv,fetchFn:fakeFetch,prompt:'fixture',maxOutputTokens:999999,assessResults:r=>({status:'repair_proposals',reason:'proposed',proposals:r[0].data.goals})});
 assert.equal(bounded.requests,1);assert.equal(proposalOutputCaps.at(-1),3000);

 const shadow=await router.runReviews({env:keyEnv,fetchFn:fakeFetch,prompt:'fixture',maxModels:2,assessResults:assert.fail});
 assert.equal(shadow.requests,0);assert.equal(shadow.reason,'two_free_model_families_unavailable');
 // A failed account/catalog read is not a successful quota check or inference.
 for(const [status,reason] of [[401,'openrouter_key_http_401'],[429,'openrouter_key_http_429'],[503,'openrouter_key_http_503']]){
  const denied=await router.runProposalReview({env:keyEnv,prompt:'fixture',assessResults:assert.fail,fetchFn:async(url,opts)=>{assert(url.endsWith('/key'));assert.equal(opts.method,'GET');return {ok:false,status};}});
  assert.equal(denied.requests,0);assert.equal(denied.reason,reason);
 }
 const catalogTimeout=await router.runProposalReview({env:keyEnv,prompt:'fixture',assessResults:assert.fail,fetchFn:async(url,opts)=>{if(url.endsWith('/key'))return fakeFetch(url,opts);assert(url.endsWith('/models'));throw Object.assign(Error('fixture'),{name:'TimeoutError'});}});
 assert.equal(catalogTimeout.requests,0);assert.equal(catalogTimeout.reason,'openrouter_models_timeout');
 const blockedCatalog=await router.runProposalReview({env:keyEnv,prompt:'fixture',assessResults:assert.fail,fetchFn:async(url,opts)=>url.endsWith('/key')?fakeFetch(url,opts):{ok:false,status:503}});
 assert.equal(blockedCatalog.requests,0);assert.equal(blockedCatalog.reason,'openrouter_models_http_503');
 const inferenceTimeout=await router.runProposalReview({env:keyEnv,prompt:'fixture',assessResults:assert.fail,fetchFn:async(url,opts)=>{
  if(opts.method==='POST')throw Object.assign(Error('fixture'),{name:'TimeoutError'});
  return fakeFetch(url,opts);
 }});
 assert.equal(inferenceTimeout.requests,1);assert.equal(inferenceTimeout.reason,'openrouter_completion_timeout');
 console.log('PASS: OpenRouter read-only metadata failures are explicit and never spend inference quota');
 // Translation shares the same free gateway and requires full structured output.
 const translations=[{slot:0,kind:'editorial',sourceLocale:'en',locale:'ar',fields:['Guide title','Summary with 100 SAR','Full body and limitations','Section heading','Section body']},{slot:1,kind:'editorial',sourceLocale:'en',locale:'zh',fields:['Guide title','Summary with 100 SAR','Full body and limitations','Section heading','Section body']}];
 const tp=JSON.parse(g.buildTranslationPrompt(translations));
 assert(tp.task.includes('Check each translated string against its own minimum trimmed and maximum raw character length'));
 assert.deepEqual(tp.entries,translations);
 assert(tp.task.includes('Never add or remove claims'));
 assert(tp.task.includes('localization-only task'));
 assert(tp.task.includes('do not demand new sources or evidence IDs'));
 assert(tp.task.includes('omit only that slot'));
 assert.deepEqual(tp.entries.map(e=>e.fields),translations.map(e=>e.fields));

 const diagnostic=await g.runRepairs({entries:translations,mode:'translation',maxRequests:1,env:{...keyEnv,GEMINI_API_KEY:'',OPENROUTER_API_KEY:''},loadSkill:()=> 'Fixture skill guidance',generate:async(prompt,model,opts)=>{
  opts.onRequest();return {data:{...fixture,goals:[{slot:0,fields:['short']},{slot:9,fields:['wrong slot']}]}};
 },proposalReview:assert.fail});
 assert.equal(diagnostic.attempts[0].raw_goal_count,2);
 assert.equal(diagnostic.attempts[0].returned_slots,1);
 assert.deepEqual(diagnostic.attempts[0].rejection_codes,['translation_fields_invalid']);
 assert.equal(diagnostic.proposals.length,0);
 const incomplete={...fixture,goals:[{slot:0,fields:['short']} ]};
 assert.deepEqual(g.usableTranslations([{data:incomplete}],translations),[]);
 const translated={...fixture,goals:[{slot:0,fields:['عنوان الدليل','ملخص 100 ريال','النص الكامل والقيود','عنوان القسم','نص القسم']}]};
 const localize=await g.runRepairs({entries:translations,mode:'translation',env:keyEnv,generate:async(prompt,model,opts)=>{
  assert.equal(JSON.parse(prompt).entries[0].sourceLocale,'en');assert(opts.strictQuota);opts.onRequest();
  return {data:translated};
 },proposalReview:assert.fail});
 assert.equal(localize.requests,1);assert.equal(localize.proposals.length,1);assert.deepEqual(localize.proposals[0].fields,translated.goals[0].fields);
 console.log('PASS: shared free translation gateway preserves full field structure and rejects incomplete translations');
 // A structurally valid proposal is not accepted until storage-level
 // translation checks pass. The remaining budget retries only missing slots.
 const checkedSlots=[];
 let translationCalls=0;
 const checkedTranslations=await g.runBatches({entries:translations,mode:'translation',batchSize:2,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture skill guidance',
  validateTranslation:(entry,p)=>{checkedSlots.push([entry.slot,p.slot]);return p.fields[0]==='bad'?'translation_numeric_mismatch':null},
  generate:async(prompt,model,opts)=>{
   opts.onRequest();translationCalls++;
   const entries=JSON.parse(prompt).entries;
   if(translationCalls===2){assert.equal(entries.length,1);assert.equal(entries[0].retry_feedback,'Preserve numeric values in each field exactly.');}
   return {data:{...fixture,goals:entries.map(e=>({slot:e.slot,fields:e.fields.map((f,i)=>translationCalls===1&&e.slot===1&&i===0?'bad':f)}))}};
  },proposalReview:assert.fail});
 assert.equal(checkedTranslations.requests,2);
 assert.deepEqual(checkedTranslations.attempts.filter(a=>a.inference_requests>0).map(a=>[a.offered_slots,a.validated_slots,a.useful_slots]),[[2,1,1],[1,1,1]]);
 assert.deepEqual(checkedTranslations.proposals.map(p=>p.slot).sort(),[0,1]);
 assert(checkedTranslations.rejected.some(x=>x.slot===1&&x.reason==='translation_numeric_mismatch'));
 assert.deepEqual(checkedSlots,[[0,0],[1,1],[1,1]]);
 // A partial three-slot response must recover the two remaining compact
 // slots together, without resubmitting the accepted slot or adding calls.
 const retryInput=Array.from({length:3},(_,slot)=>({...translations[slot%2],slot,fields:['Slot '+slot,'Complete visitor text']}));
 const retryBatches=[];
 const compactRetry=await g.runBatches({entries:retryInput,mode:'translation',batchSize:3,maxRequests:2,deadlineMs:40000,env:{...keyEnv,GEMINI_API_KEY:'',OPENROUTER_API_KEY:''},allowAgent:false,loadSkill:()=> 'Fixture skill guidance',
  validateTranslation:(entry,p)=>p.fields[0]==='bad'?'translation_numeric_mismatch':null,
  generate:async(prompt,model,opts)=>{
   assert(opts.strictQuota);opts.onRequest();const rows=JSON.parse(prompt).entries;retryBatches.push(rows);
   if(retryBatches.length===1)return {data:{...fixture,goals:[{slot:0,fields:rows[0].fields},{slot:1,fields:['bad',rows[1].fields[1]]}]}};
   return {data:{...fixture,goals:rows.map(e=>({slot:e.slot,fields:e.fields}))}};
  },proposalReview:assert.fail});
 assert.equal(compactRetry.requests,2);assert.deepEqual(compactRetry.proposals.map(p=>p.slot).sort(),[0,1,2]);
 assert.deepEqual(retryBatches.map(rows=>rows.length),[3,2]);
 assert.deepEqual(retryBatches[1].map(e=>e.fields[0]),['Slot 1','Slot 2']);
 assert.equal(retryBatches[1][0].retry_feedback,'Preserve numeric values in each field exactly.');
 assert.equal(retryBatches[1][1].retry_feedback,'Return this slot with every translated field.');
 const failureBatches=[];
 const afterFailure=await g.runBatches({entries:retryInput,mode:'translation',batchSize:3,maxRequests:4,deadlineMs:40000,env:{...keyEnv,GEMINI_API_KEY:'',OPENROUTER_API_KEY:''},allowAgent:false,loadSkill:()=> 'Fixture skill guidance',
  generate:async(prompt,model,opts)=>{opts.onRequest();const rows=JSON.parse(prompt).entries;failureBatches.push(rows.length);if(failureBatches.length===1)return {error:'fixture_output_truncated'};return {data:{...fixture,goals:rows.map(e=>({slot:e.slot,fields:e.fields}))}}},proposalReview:assert.fail});
 assert.deepEqual(failureBatches,[3,1,1,1]);assert.equal(afterFailure.requests,4);assert.equal(afterFailure.proposals.length,3);
 console.log('PASS partial compact translation retry recovers two slots in one call; transport failure still uses singletons');
 // Two individually valid long translations are too large as a pair.
 const longRows=translations.map((e,slot)=>({...e,slot,fields:['a'.repeat(7800)]}));
 const packed=[];
 const split=await g.runBatches({entries:longRows,mode:'translation',batchSize:2,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture skill guidance',
  generate:async(prompt,model,opts)=>{opts.onRequest();const entries=JSON.parse(prompt).entries;packed.push(entries.length);return {data:{...fixture,goals:entries.map(e=>({slot:e.slot,fields:['translated fixture']}))}}},proposalReview:assert.fail});
 assert.deepEqual(packed,[1,1]);assert.equal(split.requests,2);assert.equal(split.proposals.length,2);
 console.log('PASS translation validation retries only rejected slots and splits oversized pairs before inference');
 const {translationOrder}=require('../src/lib/geo-translation-routing.cjs');
 const routingHistory={groq:{attempted:6,accepted:4,slots:12,usefulSlots:7,latencyMs:2500},openrouter:{attempted:4,accepted:0,slots:8,usefulSlots:0,latencyMs:40000}};
 assert.deepEqual(translationOrder(['gemini','openrouter','groq'],routingHistory),['groq','gemini','openrouter']);
 assert.deepEqual(translationOrder(['gemini','openrouter','groq'],{groq:{...routingHistory.groq,attempted:1}}),['gemini','openrouter','groq']);
 assert.deepEqual(translationOrder(['openrouter','groq'],{openrouter:routingHistory.openrouter}),['openrouter','groq']);
 const yieldRouted=[];
 const measuredTranslation=await g.runBatches({entries:translations,mode:'translation',batchSize:1,maxRequests:4,deadlineMs:40000,env:{...keyEnv,GEO_ADAPTIVE_PROVIDER_ROUTING_ENABLED:'true'},historicalPerformance:routingHistory,providerOrder:['openrouter','gemini','groq'],loadSkill:()=> 'Fixture skill guidance',generate:async(prompt,model,opts)=>{
  assert(opts.strictQuota);opts.onRequest();yieldRouted.push(model);const rows=JSON.parse(prompt).entries;return {data:{...fixture,goals:rows.map(e=>({slot:e.slot,fields:e.fields}))}};
 },proposalReview:assert.fail});
 assert.equal(measuredTranslation.requests,2);assert.equal(measuredTranslation.proposals.length,2);assert(yieldRouted.every(m=>m.startsWith('groq:')));
 const fallbackCalls=[];
 const fallbackTranslation=await g.runBatches({entries:translations,mode:'translation',batchSize:1,maxRequests:4,deadlineMs:40000,env:{...keyEnv,GEO_ADAPTIVE_PROVIDER_ROUTING_ENABLED:'true'},historicalPerformance:routingHistory,providerOrder:['openrouter','gemini','groq'],loadSkill:()=> 'Fixture skill guidance',generate:async(prompt,model,opts)=>{
  fallbackCalls.push(model);if(model.startsWith('groq:'))return {error:'provider_quota_cooldown',quota_reason:'verified_daily_budget_missing'};
  opts.onRequest();const rows=JSON.parse(prompt).entries;return {data:{...fixture,goals:rows.map(e=>({slot:e.slot,fields:e.fields}))}};
 },proposalReview:assert.fail});
 assert.equal(fallbackCalls.filter(m=>m.startsWith('groq:')).length,1);assert.equal(fallbackTranslation.requests,2);assert.equal(fallbackTranslation.proposals.length,2);
 console.log('PASS translation yield routing prioritizes measured useful output and retains free quota fallback');
 const compact=Array.from({length:6},(_,slot)=>({...translations[slot%2],slot,fields:['Guide '+slot,'Short visitor copy']}));
 const compactGroups=[];
 const packedThree=await g.runBatches({entries:compact,mode:'translation',batchSize:3,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture skill guidance',
  generate:async(prompt,model,opts)=>{opts.onRequest();const rows=JSON.parse(prompt).entries;compactGroups.push(rows.length);return {data:{...fixture,goals:rows.map(e=>({slot:e.slot,fields:e.fields}))}}},proposalReview:assert.fail});
 assert.deepEqual(compactGroups,[3,3]);assert.equal(packedThree.requests,2);assert.equal(packedThree.proposals.length,6);
 const groups3=task.packTranslationRows([{slot:0,fields:['a'.repeat(2500)]},{slot:1,fields:['b'.repeat(2500)]},{slot:2,fields:['c'.repeat(400)]},{slot:3,fields:['d'.repeat(400)]}],3,()=>true);
 assert.deepEqual(groups3.map(rows=>rows.map(e=>e.slot)),[[0,2,3],[1]]);
 console.log('PASS three compact translation slots, unchanged token/output bounds and complete coverage');
 // A definitive account hold cannot consume the remaining slot budget.
 // The next batch may verify the account again.
 const holdChecks={groq:0,gemini:0,openrouter:0};
 const heldBatch=await g.runBatches({entries:translations,mode:'translation',batchSize:1,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture skill guidance',providerOrder:['gemini','openrouter','groq'],
  generate:async(prompt,model,opts)=>{
   if(model.startsWith('gemini:')){holdChecks.gemini++;return {error:'provider_quota_cooldown',quota_reason:'verified_daily_budget_missing'}}
   holdChecks.groq++;opts.onRequest();const entries=JSON.parse(prompt).entries;return {data:{...fixture,goals:entries.map(e=>({slot:e.slot,fields:e.fields}))}};
  },proposalReview:async()=>{holdChecks.openrouter++;return {status:'blocked',reason:'daily_quota_unverified',requests:0}}});
 assert.deepEqual(holdChecks,{groq:2,gemini:1,openrouter:1});
 assert.equal(heldBatch.requests,2);assert.equal(heldBatch.proposals.length,2);
 const allHeld=await g.runBatches({entries:translations,mode:'translation',batchSize:1,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture skill guidance',
  generate:async()=>({error:'provider_quota_cooldown',quota_reason:'verified_daily_budget_missing'}),
  proposalReview:async()=>({status:'blocked',reason:'daily_quota_unverified',requests:0})});
 assert.equal(allHeld.requests,0);assert.equal(allHeld.attempts.length,3);assert.equal(allHeld.proposals.length,0);
 console.log('PASS: definite provider holds are not rechecked within the same bounded batch');

 // Independent slots survive a malformed or oversized response, and only
 // missing slots are retried. Mock providers never touch live quotas.
 const auditRows=Array.from({length:4},(_,slot)=>({slot,kind:'faq',locale:'en',lane:'regulatory',copy_quality:true,text:'Full question and answer for slot '+slot,excerpts:[{url:'https://misa.gov.sa/',text:'Official source fixture for this review.'}],route_improvements:[]}));
 const auditPrompt=JSON.parse(g.buildAuditPrompt(auditRows.slice(0,2),()=> 'Fixture skill guidance'));
 assert.equal(auditPrompt.entries[1].text,auditRows[1].text);
 assert(g.buildAuditPrompt(auditRows.slice(0,2),()=> 'Fixture skill guidance').length<=g.MAX_PROMPT);
 assert.deepEqual(g.usableAudit([{data:{goals:[{slot:0,verdict:'rewrite',reason:'invalid'}]}}],auditRows),[]);
 const batchCalls=[];
 const batch=await g.runBatches({entries:auditRows,mode:'audit',batchSize:2,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture skill guidance',generate:async(prompt,model,opts)=>{
  const entries=JSON.parse(prompt).entries;batchCalls.push({model,entries});assert(opts.strictQuota);opts.onRequest();
  if(batchCalls.length===1)return {error:'http_413'};
  return {data:{...fixture,goals:entries.map(e=>({slot:e.slot,verdict:'uncertain',reason:'Insufficient evidence in fixture'}))}};
 },proposalReview:assert.fail});
 assert.equal(batch.requests,4);assert.deepEqual(batch.proposals.map(p=>p.slot).sort(),[0,1,2,3]);
 assert.equal(batchCalls[0].entries.length,2);assert(batchCalls[1].model.startsWith('gemini:'));
 assert(batchCalls.slice(2).every(c=>c.entries.length===1));
 assert(batch.attempts.some(a=>a.result==='http_413'&&a.slots.join(',')==='0,1'));
 console.log('PASS: bounded batches, smaller retries, provider failover, complete audit slot mapping');
 // Preserve every structured field in a live editorial rewrite. Oversized
 // pairs split before inference, and an invalid verdict retries only its slot.
 const structured=[{...auditRows[0],kind:'editorial',copy_fields:['Title','Summary','Body','Heading','Section','Link label']}];
 assert(!Object.hasOwn(JSON.parse(g.buildAuditPrompt(structured,()=> 'Fixture')).entries[0],'text'));
 assert.deepEqual(g.usableAudit([{data:{goals:[{slot:0,verdict:'rewrite',reason:'Fixture',fields:['Title','Summary','Body']}]}}],structured),[]);
 assert.equal(g.usableAudit([{data:{goals:[{slot:0,verdict:'rewrite',reason:'Fixture',fields:structured[0].copy_fields}]}}],structured).length,1);
 const largeAudit=auditRows.slice(0,2).map(e=>({...e,text:'a'.repeat(7900)}));
 const auditPacked=[];
 const packedAudit=await g.runBatches({entries:largeAudit,mode:'audit',batchSize:2,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture',generate:async(prompt,model,opts)=>{
  opts.onRequest();const entries=JSON.parse(prompt).entries;auditPacked.push(entries.length);return {data:{...fixture,goals:entries.map(e=>({slot:e.slot,verdict:'uncertain',reason:'Fixture'}))}};
 },proposalReview:assert.fail});
 assert.deepEqual(auditPacked,[1,1]);assert.equal(packedAudit.requests,2);
 let validationCalls=0;
 const validAudit=await g.runBatches({entries:auditRows.slice(0,2),mode:'audit',batchSize:2,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture',
  validateAudit:(entry,p)=>entry.slot===1&&p.verdict==='no_issue_found'?'audit_copy_quality_requires_rewrite':null,
  generate:async(prompt,model,opts)=>{opts.onRequest();validationCalls++;const entries=JSON.parse(prompt).entries;return {data:{...fixture,goals:entries.map(e=>({slot:e.slot,verdict:validationCalls===1?'no_issue_found':'uncertain',reason:'Fixture'}))}}},proposalReview:assert.fail});
 assert.equal(validAudit.requests,2);assert.deepEqual(validAudit.proposals.map(p=>p.slot).sort(),[0,1]);assert(validAudit.rejected.some(r=>r.slot===1&&r.reason==='audit_copy_quality_requires_rewrite'));
 console.log('PASS: structured audit field preservation, prompt splitting and targeted verdict validation');
 const compactAudit=[];
 const audit3=await g.runBatches({entries:auditRows,mode:'audit',batchSize:3,maxRequests:4,deadlineMs:40000,env:keyEnv,loadSkill:()=> 'Fixture skill guidance',generate:async(prompt,model,opts)=>{opts.onRequest();const rows=JSON.parse(prompt).entries;compactAudit.push(rows.length);return {data:{...fixture,goals:rows.map(e=>({slot:e.slot,verdict:'uncertain',reason:'Insufficient fixture evidence'}))}}},proposalReview:assert.fail});
 assert.deepEqual(compactAudit,[3,1]);assert.equal(audit3.requests,2);assert.equal(audit3.proposals.length,4);
 assert(audit3.attempts.filter(a=>a.inference_requests>0).every(a=>a.validated_slots===a.offered_slots&&a.useful_slots===0));
 console.log('PASS compact audit batching keeps every verdict and does not promote uncertain findings');
 const auditRetryRows=auditRows.slice(0,3);
 const auditRetryBatches=[];
 const auditRetry=await g.runBatches({entries:auditRetryRows,mode:'audit',batchSize:3,maxRequests:2,deadlineMs:40000,env:{...keyEnv,GEMINI_API_KEY:'',OPENROUTER_API_KEY:''},allowAgent:false,loadSkill:()=> 'Fixture skill guidance',
  generate:async(prompt,model,opts)=>{opts.onRequest();const entries=JSON.parse(prompt).entries;auditRetryBatches.push(entries);return {data:{...fixture,goals:(auditRetryBatches.length===1?entries.slice(0,1):entries).map(e=>({slot:e.slot,verdict:'uncertain',reason:'Insufficient fixture evidence'}))}}},proposalReview:assert.fail});
 assert.equal(auditRetry.requests,2);
 assert.deepEqual(auditRetryBatches.map(r=>r.length),[3,2]);
 assert.deepEqual(auditRetryBatches[1].map(r=>r.text),auditRetryRows.slice(1).map(r=>r.text));
 assert(auditRetryBatches[1].every(r=>r.retry_feedback==='Return a verdict for this slot.'&&r.excerpts.length===1));
 assert.deepEqual(auditRetry.proposals.map(p=>p.slot).sort(),[0,1,2]);
 assert(auditRetry.proposals.every(p=>p.verdict==='uncertain'));
 assert.equal(g.AUDIT_RETRY_REVISION,'compact-partial-audit-v1');
 console.log('PASS recover two missing compact audit slots in one existing call without rechecking accepted slots or converting uncertainty');

 // Regression: zero-call CLI startup faults must not starve real inference.
 const oc=require('./geo-opencode-agent.cjs');
 const skillCalls=oc.normalizeSkillCalls([{id:'call_valid',type:'function',index:0,function:{name:'skill',arguments:'{"name":"content-strategy"}'}},{id:'call_second',function:{name:'skill',arguments:'{"name":"evidence-verification"}'}}]);
 assert.deepEqual(skillCalls,[{id:'call_valid',type:'function',function:{name:'skill',arguments:'{"name":"content-strategy"}'}}]);
 assert.equal(oc.normalizeSkillCalls([{function:{name:'skill',arguments:'{"name":"../private"}'}}]),null);
 assert.equal(oc.normalizeSkillCalls([{function:{name:'skill',arguments:'{"name":"content-strategy"}'}}],false),null);
 console.log('PASS OpenCode normalizes one allowlisted skill and disallows extra tool turns');

 const savedReady=oc.ready,savedRun=oc.runAgent,savedGenerate=direct.generate;
 try{
  let starts=0,directCalls=0;
  oc.ready=()=>true;
  oc.runAgent=async(_prompt,_model,opts)=>{
   starts++;assert(opts.timeoutMs<=58000);assert(opts.startupMs<=40000);assert(opts.startupMs<opts.timeoutMs);
   return {error:'opencode_startup_timeout',requests:0,skillCalls:0};
  };
  direct.generate=async(_prompt,_model,opts)=>{directCalls++;assert(opts.strictQuota);opts.onRequest();return {data:fixture}};
  const recovered=await g.runRepairs({entries:[rows[0]],env:keyEnv,deadlineMs:65000,maxRequests:2,loadSkill:()=> 'Fixture skill guidance'});
  assert.equal(starts,1);assert.equal(directCalls,1);assert.equal(recovered.requests,1);assert.equal(recovered.proposals.length,1);
  assert(recovered.attempts.some(a=>a.engine==='opencode_agent'&&a.result==='opencode_startup_timeout'));
  assert(recovered.attempts.some(a=>a.engine==='direct_api'&&a.result==='proposed'));
  starts=0;directCalls=0;
  oc.runAgent=async()=>{starts++;return {error:'verified_daily_budget_missing',requests:0}};
  const protectedResult=await g.runRepairs({entries:[rows[0]],env:{GROQ_API_KEY:'fixture',GEO_REPAIR_GROQ_FREE_ONLY:'true'},deadlineMs:65000,maxRequests:2,loadSkill:()=> 'Fixture skill guidance'});
  assert.equal(starts,1);assert.equal(directCalls,0);assert.equal(protectedResult.requests,0);
  assert(!oc.isLocalFailure('verified_daily_budget_missing'));
  assert(!oc.isLocalFailure('provider_preflight_timeout'));
  console.log('PASS: zero-call OpenCode startup recovery preserves strict quota and provider failures');
 }finally{oc.ready=savedReady;oc.runAgent=savedRun;direct.generate=savedGenerate;}


 const search=require('../src/lib/provider-search.cjs');
 const officialUrl=url=>typeof url==='string'&&url.startsWith('https://misa.gov.sa/')?url:null;
 const fixtureSearchEnv={GEO_API_KEY:'fixture',EXA_API_KEY:'fixture',TAVILY_API_KEY:'fixture',PARALLEL_API_KEY:'fixture',FIRECRAWL_API_KEY:'fixture'};
 const searchCalls=[];
 const fakeSearchFetch=async(url,opts)=>{
  if(url.includes('/api/geo/provider-usage')){
   if(opts.method==='POST')return {status:200,ok:true};
   return {ok:true,json:async()=>({provider:new URL(url).searchParams.get('provider'),blocked:false,reason:'none'})};
  }
  if(url==='https://api.tavily.com/usage')return {ok:true,json:async()=>({account:{current_plan:'Researcher',plan_limit:1000,plan_usage:100,paygo_usage:0},key:{usage:100,limit:1000}})};
  searchCalls.push(url);
  const data=url.includes('exa.ai')?{results:[{url:'https://example.com/',title:'Competitor excluded'}]}:{results:[{url:'https://misa.gov.sa/registration',title:'Official candidate'},{url:'https://misa.gov.sa/requirements',title:'Second official candidate'}]};
  return {ok:true,status:200,headers:{get:()=>null},json:async()=>data};
 };
 const found=await search.search({queries:[{query:'investment registration site:gov.sa',language:'en'}],env:fixtureSearchEnv,fetchFn:fakeSearchFetch,officialUrl,maxCalls:2});
 assert.equal(found.request_count,2);assert.equal(found.results.length,2);assert(found.results.every(x=>x.source==='tavily'&&x.verification==='candidate'));assert.equal(searchCalls.length,2);
 const held=await search.search({queries:[{query:'fixture',language:'en'}],env:fixtureSearchEnv,fetchFn:async url=>({ok:true,json:async()=>({provider:new URL(url).searchParams.get('provider'),blocked:true,reason:'rate_limit_backoff'})}),officialUrl,maxCalls:2});
 assert.equal(held.request_count,0);assert.equal(held.results.length,0);
 assert(search.providerRequest('parallel','fixture','query',3,true).body.objective.includes('government authority'));
 assert.equal(search.safeResults([{url:'https://misa.gov.sa/registration',title:'Official'}],'exa','query','en').length,0);
 const firecrawlEnv={FIRECRAWL_API_KEY:'fixture'};
 const creditFixture=remaining=>async(url,opts)=>{
  assert.equal(url,'https://api.firecrawl.dev/v2/team/credit-usage');assert.equal(opts.method,'GET');
  return {ok:true,json:async()=>({success:true,data:{remainingCredits:remaining,planCredits:1000,billingPeriodEnd:'2026-12-14T00:00:00Z'}})};
 };
 const credit=await search.firecrawlCredits({env:firecrawlEnv,fetchFn:creditFixture(1003)});
 assert.equal(credit.reserve,200);assert.equal(credit.blocked,false);
 assert.equal((await search.firecrawlCredits({env:firecrawlEnv,fetchFn:creditFixture(209)})).blocked,true);
 assert.equal((await search.firecrawlCredits({env:firecrawlEnv,fetchFn:async()=>({ok:false,status:503})})).blocked,true);
 const noPaidCalls=[];
 const reserveHeld=await search.search({queries:[{query:'fixture',language:'en'}],providers:['firecrawl'],officialUrl,maxCalls:1,env:{...firecrawlEnv,GEO_API_KEY:'fixture'},fetchFn:async(url,opts)=>{
  if(url.includes('/api/geo/provider-usage'))return {ok:true,json:async()=>({provider:'firecrawl',blocked:false,reason:'none'})};
  noPaidCalls.push(opts.method);
  return creditFixture(200)(url,opts);
 }});
 assert.equal(reserveHeld.request_count,0);assert.equal(reserveHeld.diagnostics[0].status,'reserve_protected');assert.deepEqual(noPaidCalls,['GET']);
 const tvEnv={TAVILY_API_KEY:'fixture'};
 const tv=(usage,plan='Researcher')=>async(url,opts)=>{
  assert.equal(url,'https://api.tavily.com/usage');assert.equal(opts.method,'GET');
  return {ok:true,json:async()=>({account:{current_plan:plan,plan_limit:1000,plan_usage:usage,paygo_usage:0},key:{usage:0,limit:null}})};
 };
 assert.equal((await search.tavilyCredits({env:tvEnv,fetchFn:tv(799)})).blocked,false);
 assert.equal((await search.tavilyCredits({env:tvEnv,fetchFn:tv(800)})).blocked,true);
 assert.equal((await search.tavilyCredits({env:tvEnv,fetchFn:tv(0,'Bootstrap')})).blocked,true);
 assert.equal((await search.tavilyCredits({env:tvEnv,fetchFn:async()=>({ok:false,status:401})})).blocked,true);
 console.log('PASS: Tavily free-plan account usage guard and reserve');
 console.log('PASS: Firecrawl real balance guard, 20 percent reserve, failed balance checks and zero search calls when held');
 console.log('PASS: official search allowlist, failover, same-host sources, bounded requests and quota backoff');
 if(process.argv.includes('--report-config')&&process.env.RENDER_GIT_COMMIT)console.log('[GEO_RESEARCH_CONFIG] '+JSON.stringify({configured:search.configured()}));
 // Read-only balance check reuses production logic, without search requests.
 if(process.argv.includes('--report-config')&&process.env.RENDER_GIT_COMMIT)console.log('[FIRECRAWL_CREDIT_CHECK] '+JSON.stringify(await search.firecrawlCredits()));
 if(process.argv.includes('--report-config')&&process.env.RENDER_GIT_COMMIT)console.log('[TAVILY_CREDIT_CHECK] '+JSON.stringify(await search.tavilyCredits()));
 if(process.argv.includes('--report-config')&&process.env.RENDER_GIT_COMMIT){
  console.log('[OPENROUTER_FREE_ACCOUNT_CHECK] '+JSON.stringify(await router.inspectFreeAccount()));
  const monitor=require('../src/lib/provider-usage-observer.cjs');
  for(const provider of ['groq','gemini']){
   const result=await monitor.preflight(provider,{strict:true});
   console.log('[GEO_FREE_QUOTA_CHECK] '+JSON.stringify({provider,blocked:result.blocked,reason:/^[a-z0-9_]{1,80}$/.test(result.reason)?result.reason:'unverified',inference_requests:0}));
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});

{
 const {summarizeAudit,classify}=require('../src/lib/geo-audit-outcomes.cjs');
 const rows=[{status:'no_issue_found',verdict:'no_issue_found',locale:'ar'},{status:'repaired',verdict:'rewrite',locale:'en'},{status:'uncertain',verdict:'uncertain',locale:'zh'},{status:'source_unavailable',verdict:null,locale:'ar'}];
 const opts={records:rows,selected:4,reviewed:3,requests:2,searchRequests:3,confirmed:true};
 const q=summarizeAudit(opts);
 assert.deepEqual(q.counts,{model_no_issue:1,saved_repair:1,model_uncertain:1,source_unavailable:1,no_verdict:0,rewrite_not_saved:0});
 assert.equal(q.by_locale.ar.source_unavailable,1);assert.equal(q.independent_verification,false);
 assert.equal(classify({status:'uncertain',verdict:null}),'no_verdict');
 assert.equal(classify({status:'uncertain',verdict:'rewrite'}),'rewrite_not_saved');
 assert.equal(classify({status:'repaired',verdict:'uncertain'}),null);
 assert.equal(summarizeAudit({...opts,confirmed:false}),null);
 assert.equal(summarizeAudit({...opts,reviewed:4}),null);
 assert.equal(summarizeAudit({...opts,requests:0}),null);
 assert.equal(summarizeAudit({...opts,requests:5}),null);
 assert.equal(summarizeAudit({...opts,records:rows.slice(0,3)}),null);
 assert.equal(summarizeAudit({...opts,records:[...rows.slice(0,3),{...rows[3],locale:'unknown'}]}),null);
 const report=require('../src/lib/geo-cycle-report.cjs').formatCycleReport({now:'2026-12-06T09:00:00Z',audit:{status:'saved_partial_audit',selected:4,reviewed:3,repaired:1,uncertain:2,audit_quality:q}});
 assert(report.includes('سليم بحسب النموذج: 1')&&report.includes('أدلة غير متاحة: 1'));
 const unsafe=require('../src/lib/geo-cycle-report.cjs').formatCycleReport({now:'2026-12-06T09:00:00Z',audit:{status:'save_unconfirmed',audit_quality:q}});
 assert(!unsafe.includes('سليم بحسب النموذج'));
 console.log('PASS saved audit outcomes separate missing evidence, no verdict, rejected rewrite, and model no-issue without factual verification claims');
}

{
 const {buildAuditExperiment,sample}=require('../src/lib/geo-audit-experiment.cjs');
 const {SKILLS}=require('../src/lib/geo-skill-learning.cjs');
 const {summarizeAudit}=require('../src/lib/geo-audit-outcomes.cjs');
 const base='a'.repeat(64),candidate='b'.repeat(64);
 const trial={version:1,status:'contract_passed_review_required',candidate:{id:'audit-evidence-verdict-v1',skill:'evidence-verification',base_sha256:base,candidate_sha256:candidate,contract_passed:true}};
 const slot=i=>new Date(Date.UTC(2026,11,6)+i*10800000).toISOString().replace('.000Z','Z');
 const meta=(hash,good)=>{const records=['ar','en','zh'].map((locale,i)=>({locale,status:good||i===0?'no_issue_found':'uncertain',verdict:good||i===0?'no_issue_found':'uncertain'}));
  return {audit:{status:good?'saved_skill_audit':'saved_partial_audit',selected:3,reviewed:3,requests:1,searchRequests:1,repaired:0,uncertain:good?0:2,audit_quality:summarizeAudit({records,selected:3,reviewed:3,requests:1,searchRequests:1,confirmed:true}),providerAttempts:[{provider:'groq',model:'fixture',engine:'direct_api',inference_requests:1}]},review:{skill_learning:{catalog:SKILLS.map(name=>({name,sha256:name==='evidence-verification'?hash:'c'.repeat(64)})),improvement_trial:hash===base?trial:null}}};
 };
 const row=(i,m)=>({entity_id:slot(i),created_at:slot(i),metadata:m});
 const history=[0,1,2].map(i=>row(i,meta(base,false)));
 const before=buildAuditExperiment({slot:slot(3),current:meta(base,false),history,historyAvailable:true});
 assert.equal(before.status,'baseline_ready_review_required');assert.equal(before.baseline.cycles,4);assert.equal(before.approval_granted,false);
 const observations=[...history,row(3,meta(candidate,true)),row(4,meta(candidate,true))];
 const out=buildAuditExperiment({slot:slot(5),current:meta(candidate,true),history:observations,historyAvailable:true});
 assert.equal(out.status,'observed_improvement_review_required');assert.equal(out.baseline.cycles,3);assert.equal(out.after.cycles,3);assert.equal(out.improved,true);assert.equal(out.causal_proof,false);assert.equal(out.approval_granted,false);
 const unknown=meta(candidate,true);unknown.audit.providerAttempts[0].engine='opencode_agent';assert.equal(sample(unknown,slot(5)),null);
 const different=meta(candidate,true);different.audit.providerAttempts[0].model='different';assert.equal(buildAuditExperiment({slot:slot(5),current:different,history:observations,historyAvailable:true}).comparable,false);
 const differentEvidence=meta(candidate,true);differentEvidence.audit.evidence_revision='claim-facet-retrieval-v1';assert.equal(buildAuditExperiment({slot:slot(5),current:differentEvidence,history:observations,historyAvailable:true}).comparable,false);
 const retryChanged=meta(candidate,true);retryChanged.audit.retry_revision='compact-partial-audit-v1';
 assert.notEqual(sample(retryChanged,slot(5)).other,sample(meta(candidate,true),slot(5)).other);
 assert.equal(buildAuditExperiment({slot:slot(5),current:retryChanged,history:observations,historyAvailable:true}).comparable,false);
 retryChanged.audit.retry_revision='unknown';assert.equal(sample(retryChanged,slot(5)),null);
 const noHistory=buildAuditExperiment({slot:slot(5),current:meta(candidate,true),history:observations,historyAvailable:false});assert.equal(noHistory.comparable,false);
 const same=buildAuditExperiment({slot:slot(5),current:meta(candidate,false),history:[...history,row(3,meta(candidate,false)),row(4,meta(candidate,false))],historyAvailable:true});
 assert.equal(same.status,'no_improvement_review_required');
 assert.equal(out.added_inference_requests,0);
 const saved=meta(candidate,true);saved.review.skill_learning.audit_experiment=out;
 const later=buildAuditExperiment({slot:slot(20),current:meta(candidate,true),history:[row(19,saved)],historyAvailable:true});
 assert.equal(later.baseline_frozen,true);assert.deepEqual(later.baseline.slots,out.baseline.slots);assert.equal(later.after.cycles,4);
 const recovered=buildAuditExperiment({slot:slot(40),current:meta(candidate,true),history:[],historyAvailable:true,persistedLedgerRow:row(19,saved)});
 assert.equal(recovered.baseline_frozen,true);assert.deepEqual(recovered.baseline.slots,out.baseline.slots);assert.equal(recovered.after.cycles,4);
 const rolled=buildAuditExperiment({slot:slot(20),current:meta(base,false),history:[row(19,saved)],historyAvailable:true});
 assert.equal(rolled.status,'base_restored_review_required');assert.equal(rolled.comparable,false);
 const bad=JSON.parse(JSON.stringify(saved));bad.review.skill_learning.audit_experiment.ledger.samples[0].counts.model_no_issue=999;
 assert.equal(buildAuditExperiment({slot:slot(20),current:meta(candidate,true),history:[row(19,bad)],historyAvailable:true}).baseline_frozen,undefined);
 const {prepareReview}=require('../src/lib/geo-skill-review.cjs');
 const {PATCH}=require('../src/lib/geo-skill-trial.cjs');
 const {skillVersion}=require('../src/lib/geo-skill-learning.cjs');
 const raw='## Goal\nfixture\n## Output\nfixture',policy='human approval policy';
 const updated=raw.replace('## Output',PATCH+'\n## Output');
 const receipt={candidate:{id:'audit-evidence-verdict-v1',skill:'evidence-verification',contract_passed:true,base_sha256:skillVersion(raw),candidate_sha256:skillVersion(updated),policy_sha256:skillVersion(policy),patch:PATCH}};
 const exp={...before,ledger:{...before.ledger,proposal:{id:'audit-evidence-verdict-v1',base:skillVersion(raw),candidate:skillVersion(updated)}}};
 const prepared=prepareReview({experiment:exp,trial:receipt,raw,policy,action:'trial'});
 assert.equal(prepared.status,'human_review_required');assert.equal(prepared.content,updated);assert.equal(prepared.activated,false);
 assert.equal(prepareReview({experiment:{...exp,baseline_frozen:false},trial:receipt,raw,policy,action:'trial'}).status,'baseline_not_ready');
 const revert=prepareReview({experiment:{...exp,recommendation:'request_revert_to_base_hash'},trial:receipt,raw:updated,policy,action:'rollback'});
 assert.equal(revert.content,raw);assert.equal(revert.approved,false);
 assert.equal(prepareReview({experiment:exp,trial:receipt,raw,policy:'changed',action:'trial'}).status,'candidate_identity_mismatch');
 console.log('PASS frozen audit cohort survives a rolling window; exact hash review/revert, no autonomous activation');

 console.log('PASS version-matched audit cohorts require confirmed outcomes, three multilingual cycles, matching models and no additional inference; no causal proof or automatic approval');
}

{
 const {auditQuery,selectExcerpts,auditCandidates}=require('../src/lib/geo-audit-evidence-relevance.cjs');
 const copy='投资登记需要哪些文件、官方费用和办理时间？';
 const query=auditQuery('沙特 投资登记 site:gov.sa',copy,'zh');
 assert(query.includes('官方费用'));assert(query.includes('办理时限'));assert(query.endsWith('site:gov.sa'));assert(query.length<=240);
 const pages=[{url:'https://misa.gov.sa/activities/laws-regulations-copy/',sentences:Array.from({length:25},(_,i)=>'General investment registration information '+i)},{url:'https://misa.gov.sa/ar/frequently-asked-questions/',sentences:['الرسوم الحكومية تحددها الجهة المختصة.','يجب تقديم المستندات المطلوبة للطلب.','مدة معالجة الطلب تعتمد على اكتمال البيانات.']}];
 const selected=selectExcerpts(copy,pages,repair.snippets);
 assert(selected.length<=18);
 assert(selected.slice(0,3).some(r=>r.text===pages[1].sentences[0]));
 assert(selected.slice(0,3).some(r=>r.text===pages[1].sentences[1]));
 assert(selected.slice(0,3).some(r=>r.text===pages[1].sentences[2]));
 assert(selected.every(r=>pages.some(p=>p.url===r.url&&p.sentences.includes(r.text))));
 assert.deepEqual(selectExcerpts(copy,[],repair.snippets),[]);
 assert.equal(auditQuery('existing query site:gov.sa','unknown','en'),'existing query site:gov.sa');
 const safeUrl=require('../src/lib/telegram-ops-advanced-evidence.cjs').safeUrl;
 const generic=['https://misa.gov.sa/activities/e-services/','https://rulebook.sama.gov.sa/en/account-opening-rules'];
 const ar=auditCandidates({targets:['misa-license'],copy:'خطوات التسجيل والمستندات والمدة',lang:'ar',prior:generic[0],discovered:generic,base:generic,safeUrl});
 assert.deepEqual(ar,['https://misa.gov.sa/ar/frequently-asked-questions/','https://misa.gov.sa/ar/activities/laws-regulations-copy/','https://misa.gov.sa/ar/sla/']);
 const zh=auditCandidates({targets:['company-formation'],copy:'投资登记所需文件和费用',lang:'zh',prior:generic[1],discovered:['https://mc.gov.sa/en/Pages/Start-your-project.aspx','https://competitor.example/'],base:generic,safeUrl});
 assert.equal(zh.length,3);assert(zh.includes('https://misa.gov.sa/frequently-asked-questions/'));assert(zh.includes('https://mc.gov.sa/en/eservices/Pages/ServiceDetails.aspx?sid=99'));assert(zh.every(u=>safeUrl(u)===u));
 const mixedCases=[
  {lang:'ar',copy:'المستندات والرسوم والمدة',prefix:'ar/'},
  {lang:'en',copy:'Required documents, official fees and processing time',prefix:''},
  {lang:'zh',copy:'投资登记所需文件、官方费用和办理时间',prefix:''}
 ];
 for(const {lang,copy,prefix} of mixedCases){
  const fee='https://mc.gov.sa/en/eservices/Pages/ServiceDetails.aspx?sid=99';
  const mixed=auditCandidates({targets:['company-formation'],copy,lang,prior:generic[0],discovered:[fee,'https://competitor.example/'],base:generic,safeUrl});
  assert.deepEqual(mixed,['https://misa.gov.sa/'+prefix+'frequently-asked-questions/','https://misa.gov.sa/'+prefix+'sla/',fee]);
  const general=auditCandidates({targets:['misa-license'],copy,lang,prior:generic[0],discovered:[],base:generic,safeUrl});
  assert(general.includes('https://misa.gov.sa/'+prefix+'sla/'));assert(general.length<=3);
 }
 console.log('PASS mixed fee, timing and document claims retain dedicated official retrieval candidates in all three languages with the same fetch cap');
 const unrelated=auditCandidates({targets:['corporate-banking'],copy:'bank account',lang:'en',prior:generic[1],discovered:[],base:[generic[1]],safeUrl});
 assert.deepEqual(unrelated,[generic[1]]);
 console.log('PASS topic-specific official sources retain fixed three-URL cap, reject unrelated hosts and preserve other topics');
 const terms='https://eservices.misa.gov.sa/en/cms/sagia-cms-TandC-registration';
 assert.equal(safeUrl(terms),terms);assert.equal(safeUrl('https://eservices.misa.gov.sa/unreviewed'),null);
 const law='https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/a8376aea-1bc3-49d4-9027-aed900b555af/1';
 const fee='https://mc.gov.sa/en/eservices/Pages/ServiceDetails.aspx?sid=99';
 for(const [lang,copy] of [['ar','الفرع الأجنبي والشركة ذات المسؤولية المحدودة'],['en','Foreign branch and LLC legal structure'],['zh','有限责任公司与外国公司分支机构']]){
  const specific=auditCandidates({targets:['company-formation'],copy,lang,prior:generic[0],discovered:['https://example.invalid/'],base:generic,safeUrl});
  assert.equal(specific[0],law);assert.equal(specific[1],fee);assert.equal(specific.length,3);
 }
 for(const [lang,copy] of [['ar','رسوم التسجيل ومدة الإجراءات'],['en','registration fees and processing time'],['zh','投资登记官方费用和办理时间']]){
  const specific=auditCandidates({targets:['misa-license'],copy,lang,discovered:[],base:generic,safeUrl});
  assert.equal(specific[0],terms);assert(specific.includes('https://misa.gov.sa/'+(lang==='ar'?'ar/':'')+'sla/'));assert.equal(specific.length,3);
 }
 const bank=auditCandidates({targets:['corporate-banking'],copy:'Non-resident non-GCC companies with or without Saudi contracts or projects need bank accounts',lang:'en',discovered:[],base:generic,safeUrl});
 assert.equal(bank[0],'https://rulebook.sama.gov.sa/en/30022-non-resident-non-banking-non-gcc-companies-and-businesses-no-contracts-or-projects-saudi');
 assert.equal(bank[1],'https://rulebook.sama.gov.sa/en/30023-non-resident-and-non-banking-companies-and-businesses-contracts-or-projects-saudi-arabia');assert.equal(bank.length,3);
 const {buildAuditPrompt}=require('../src/lib/geo-repair-model-provider.cjs');
 const packet=JSON.parse(buildAuditPrompt([{slot:0,kind:'faq',locale:'en',text:'Check the registration requirements.',excerpts:[{url:terms,text:'Official registration terms are available.'},{url:law,text:'Companies Law contains multiple articles.'}]}],()=> 'fixture skill'));
 assert.equal(packet.entries[0].excerpts[0].evidence_id,'slot-0-excerpt-0');assert.equal(packet.entries[0].excerpts[1].evidence_id,'slot-0-excerpt-1');
 assert.equal(packet.entries[0].excerpts[0].text,'Official registration terms are available.');
 console.log('PASS claim-specific official sources and explicit excerpt IDs, fixed three-fetch cap and no arbitrary host expansion');
 console.log('PASS claim-facet retrieval preserves verbatim evidence, multilingual relevance and fixed excerpt budget');
}

{
 const {planAuditQueue}=require('../src/lib/geo-audit-queue.cjs');
 const {summarizeAudit}=require('../src/lib/geo-audit-outcomes.cjs');
 const {buildBacklog}=require('../src/lib/geo-net-backlog.cjs');
 const now=Date.parse('2026-12-08T00:00:00Z'),slot=10800000;
 const items=Array.from({length:10},(_,i)=>({key:'editorial:'+i,digest:'digest-'+i}));
 assert.equal(planAuditQueue(items,[],now).selected.length,4);
 assert.equal(planAuditQueue(items,[],now,6).selected.length,6);
 assert.equal(planAuditQueue(items,[],now,100).selected.length,6);
 const q=planAuditQueue(items,[{key:items[0].key,digest:items[0].digest,status:'uncertain',checked_at:new Date(now-slot).toISOString()}],now,6);
 assert.equal(q.cooling,1);assert.equal(q.selected.length,6);assert(!q.selected.some(x=>x.key===items[0].key));
 const records=Array.from({length:6},(_,i)=>({locale:['ar','en','zh'][i%3],status:'no_issue_found',verdict:'no_issue_found'}));
 const quality=summarizeAudit({records,selected:6,reviewed:6,requests:4,searchRequests:3,confirmed:true});
 assert.equal(quality.counts.model_no_issue,6);
 assert.equal(summarizeAudit({records,selected:6,reviewed:6,requests:5,searchRequests:3,confirmed:true}),null);
 const allocation={version:1,active:true,review_reallocated:3,translation_cap:7,audit_cap:4,central_cap:11};
 const sample=(requests,drain)=>({review:{translation:{status:'translations_saved',storageConfirmed:true,created:3,updated:1,selected:12,remainingMissing:336,requests,request_budget:7,drain_selection_cap:12},skill_learning:{drain_allocation:drain}}});
 const window=(m)=>buildBacklog({rows:[[now-slot,sample(4,allocation)],[now,m]],now,historyAvailable:true}).translation.last_cycle;
 assert.equal(window(sample(7,allocation)).requests,7);
 assert.equal(window(sample(7,allocation)).resolved_per_request,.57);
 assert.equal(window(sample(7,undefined)).requests,null);
 assert.equal(window(sample(7,{...allocation,review_reallocated:0})).requests,null);
 assert.equal(window(sample(8,allocation)).requests,null);
 assert.equal(window(sample(4,undefined)).requests,4);
 console.log('PASS six candidate drain audit with unchanged four-call budget, cooldown and authorized seven-call translation accounting');
}

{
 const {slaTableRows}=require('../src/lib/telegram-ops-advanced-evidence.cjs');
 const decode=s=>s.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
 const en='<table><tr><th>Service Name</th><th>Service Execution Time</th></tr><tr><td>Investment Registration</td><td>10 working days</td></tr><tr><td>Annual Registration Update</td><td>5 working days</td></tr><tr><td>Other service</td><td>99 working days</td></tr></table>';
 const ar='<table><tr><td>اسم الخدمة</td><td>وقت تنفيذ الخدمة</td></tr><tr><td>تسجيل الاستثمارات</td><td>10 أيام عمل</td></tr><tr><td>تحديث التسجيل السنوي</td><td>5 أيام عمل</td></tr></table>';
 assert.deepEqual(slaTableRows('https://misa.gov.sa/sla/',en,decode),['Investment Registration | 10 working days','Annual Registration Update | 5 working days']);
 assert.deepEqual(slaTableRows('https://misa.gov.sa/ar/sla/',ar,decode),['تسجيل الاستثمارات | 10 أيام عمل','تحديث التسجيل السنوي | 5 أيام عمل']);
 assert.deepEqual(slaTableRows('https://misa.gov.sa/other',en,decode),[]);
 assert.deepEqual(slaTableRows('https://misa.gov.sa/sla/',en.replace('Service Name','Other label'),decode),[]);
 assert.deepEqual(slaTableRows('https://misa.gov.sa/sla/',en.replace('<tr><td>Investment Registration','<tr hidden><td>Investment Registration'),decode),['Annual Registration Update | 5 working days']);
 assert.deepEqual(slaTableRows('https://misa.gov.sa/sla/',en.replace('</table>','<tr><td>Investment Registration</td><td>20 working days</td></tr></table>'),decode),['Annual Registration Update | 5 working days']);
 console.log('PASS official MISA SLA table exact service/time pairs, unrelated, hidden and conflicting rows excluded');
}

// Synthetic integration: run the real translation orchestration with only
// storage and the gateway mocked. No requests, writes, or providers outside this process.
async function testServiceTranslationTitleDedup(){
 const assert=require('node:assert/strict'),ts=require('typescript');
 const {readFileSync}=require('node:fs');
 const router=require('../src/lib/geo-translation-routing.cjs');
 const source=readFileSync('src/lib/geo-content-translations.ts','utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const active={kind:'service',lang:'en',target:'misa-license',title:'MISA Registration Process Overview',status:'approved',createdAt:'2026-12-14T12:00:00Z'};
 for(const row of [{...active,status:'rejected'},{...active,kind:'guide'},{...active,lang:'ar'},{...active,target:'company-formation'},{...active,title:'MISA Registration Checklist'}])
  assert.equal(router.hasServiceTranslationTitleCollision([row],active),false);
 assert.equal(router.hasServiceTranslationTitleCollision([{...active,status:'pending',title:' ｍｉｓａ  Registration Process Overview '}],active),true);
 const body={...active,id:'body-id',summary:'Details for this service',body:'A distinct candidate body',title:'Different established heading'};
 const renamed={...body,id:'renamed',title:'Different candidate heading'};
 const copyIssue=router.serviceTranslationCopyIssue;
 assert.equal(copyIssue([body],renamed),'translation_duplicate_service_copy');
 assert.equal(copyIssue([body],{...renamed,evidence_refs:[{url:'https://misa.gov.sa/source'}]}),'translation_service_copy_source_review');
 assert.equal(copyIssue([{...body,evidence_refs:[{url:'https://misa.gov.sa/source'}]}],{...renamed,cited_sources:['https://misa.gov.sa/source']}),'translation_duplicate_service_copy');
 for(const distinct of [{sections:[{h2:'Different',body:'Distinct'}]},{related_service:'other'},{lang:'ar'},{target:'different'},{summary:'Distinct'},{body:'Distinct'},{kind:'guide'}])
  assert.equal(copyIssue([body],{...renamed,...distinct}),null);
 assert.equal(copyIssue([{...body,status:'rejected'}],renamed),null);
 async function run(preexisting,revision=null,exact=false){
  const own={...active,id:'revision-en',title:revision==='own'?active.title:'Previous Service Title',summary:'Existing summary',body:'Existing translated text',status:'pending'};
  own.translation_source={key:'editorial:fixture-ar',locale:'ar',digest:'stale',targetDigest:require('node:crypto').createHash('sha256').update(JSON.stringify([own.title,own.summary,own.body])).digest('hex')};
  if(revision==='divergent')own.translation_source.targetDigest='stale-target-digest';
  let content={updatedAt:'fixture version',faqs:[],drafts:[],editorialItems:[
    {...active,id:'fixture-ar',lang:'ar',title:'عنوان الخدمة الأول',summary:'ملخص الخدمة الأول',body:'تفاصيل إجرائية أولى'},
    {...active,id:'fixture-zh',lang:'zh',title:'登记步骤说明',summary:'办理信息摘要',body:'登记手续说明'},
    ...(preexisting?[{...active,id:'active-en',...(exact?{title:body.title,summary:body.summary,body:body.body}:{body:'Unchanged content'}),translation_source:{key:'different-source'}}]:[]),
    ...(revision?[own]:[]),
  ]};
  let saves=0;
  const deps={
   './content-store':{getContent:async()=>content,setContent:async(next,options)=>{assert.equal(options.expectedUpdatedAt,'fixture version');content={...content,...next};saves++;}},
   './editorial-workflow':{approvedEditorial:(rows,l)=>rows.filter(e=>e.lang===l&&e.status==='approved'),editorialPublicationIssues:()=>[],validateEditorialItem:()=>true,editorialTranslationBounds:()=>[[1,1000],[1,1000],[1,1000]]},
   './geo-draft-quality':{},
   './source-policy':{auditBody:()=>[]},
   './source-policy-store':{getCompetitorDomains:async()=>[]},
   './geo-task-contract.cjs':{translationQueueAge:()=>'',nextTranslationSelections:()=>({})},
   './geo-strategy-learning.cjs':{REVISION:'fixture'},
   './geo-translation-routing.cjs':router,
   './geo-repair-model-provider.cjs':{runBatches:async({entries,maxRequests,validateTranslation})=>{
    assert.equal(maxRequests,4);
    const candidates=entries.filter(e=>e.locale==='en');
    assert.equal(candidates.length,2);
    const proposals=[],rejected=[];
    for(const [i,entry] of candidates.entries()){
     if(revision&&entry.fields[0]!=='عنوان الخدمة الأول')continue;
     const result={slot:entry.slot,fields:[exact?'Different candidate heading '+(i?'second':'first'):i?' ｍｉｓａ  Registration Process Overview ':active.title,'Details for this service','A distinct candidate body']};
     const reason=validateTranslation(entry,result);
     if(revision)assert.equal(reason,preexisting?(exact?'translation_duplicate_service_copy':'translation_duplicate_service_title'):null);
     if(reason&&revision!=='persist')rejected.push({reason});else proposals.push(result);
    }
    if(revision)assert.equal(proposals.length+rejected.length,1);
    return {attempts:[],requests:1,proposals,rejected};
   }},
  };
  const integrity={exports:{}};
  const integrityJs=ts.transpileModule(fs.readFileSync('src/lib/geo-translation-integrity.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  new Function('exports','require','module',integrityJs)(integrity.exports,id=>id==='node:crypto'?require(id):(assert.ok(id in deps,id),deps[id]),integrity);
  deps['./geo-translation-integrity']=integrity.exports;
  const m={exports:{}};
  new Function('exports','require','module',js)(m.exports,id=>id==='node:crypto'?require(id):(assert.ok(id in deps,id),deps[id]),m);
  const report=await m.exports.runGeoTranslations('2026-12-15T12:00:00Z');
  assert.equal(report.storageConfirmed,true);
  assert.equal(saves,1);
  if(revision){
   assert.equal(report.rejected[exact?'translation_duplicate_service_copy':'translation_duplicate_service_title'],preexisting?1:undefined);
   assert.equal(report.updated,preexisting?0:1);
   assert.equal(report.created,0);
   assert.equal(content.editorialItems.find(e=>e.id===own.id).body,preexisting?own.body:'A distinct candidate body');
   return;
  }
  assert.equal(report.rejected[exact?'translation_duplicate_service_copy':'translation_duplicate_service_title'],preexisting?2:1);
  assert.equal(report.rejected.translation_not_saved,undefined);
  assert.equal(report.created,preexisting?0:1);
  assert.equal(report.accepted,preexisting?0:1);
  assert.equal(content.editorialItems.filter(e=>e.lang==='en').length,1);
  if(preexisting){assert.notEqual(report.status,'translations_saved');assert.equal(content.editorialItems.find(e=>e.id==='active-en').body,exact?body.body:'Unchanged content');}
  else assert.equal(report.status,'translations_saved');
 }
 await run(true);
 await run(false);
 await run(true,'peer');
 await run(true,'persist');
 await run(false,'own');
 await run(false,'divergent');
 await run(true,null,true);
 await run(false,null,true);
 await run(true,'persist',true);
 await run(false,'own',true);
 console.log('PASS exact localized service title collision before validation and within-batch persistence; no false saved slots');
}
testServiceTranslationTitleDedup().catch(error=>{console.error(error);process.exitCode=1;});

// Admission must not resume new work just because missing translations drop below 50.
{
 const assert=require('node:assert/strict');
 const policy=require('../src/lib/geo-backlog-admission.cjs');
 const slot='2026-12-18T21:00:00Z';
 const now=Date.parse(slot)+10*60000;
 const receipt=(translation)=>({entity_id:slot,created_at:'2026-12-18T21:05:00Z',metadata:{review:{translation:{storageConfirmed:true,remainingMissing:18,updated:0,...translation},skill_learning:{backlog:{version:1,status:'observed'}}},audit:{status:'nothing_due',remaining:0,readyRemaining:0,cooldownRemaining:0}}});
 for(const t of [{remainingDivergent:296},{divergent:296}]){
  const pressure=policy.pressure([receipt(t)],now);
  assert.equal(pressure.divergent_remaining,296);
  assert.equal(policy.activePressure(pressure),true);
  assert.equal(policy.allocation(pressure,{status:'idle',processed:0,ready:0}).translation_cap,7);
  assert.equal(policy.allocation(pressure,{status:'unverified'}).translation_cap,4);
  const admitted=policy.admit({goals:[{}],drafts:[{}],editorial_actions:[]},{},pressure);
  assert.equal(admitted.policy,'existing_goal_only');
  assert.deepEqual(admitted.result.goals,[]);
  assert.deepEqual(admitted.result.drafts,[]);
 }
 assert.equal(policy.pressure([receipt({remainingDivergent:0,divergent:296})],now),null);
 assert.equal(policy.pressure([receipt({divergent:296,updated:1})],now),null);
 assert.equal(policy.pressure([receipt({remainingDivergent:296,storageConfirmed:false})],now),null);
 assert.equal(policy.pressure([receipt({remainingDivergent:296})],now+7*3600000),null);
 console.log('PASS divergent backlog retains bounded drain and existing-goal-only admission, with exact post-cycle precedence and freshness');
}

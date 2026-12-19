'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {
 officialCandidateUrls,checkOfficialUrlReachable,verifyHighRiskOfficialClaims,runGuardedAutoPublishing
}=require('../.impact-test-build/lib/geo-auto-publication.js');
const {autoPublicationEligibility}=require('../.impact-test-build/lib/content-impact.js');
const {parsePublicationOrigin,publicationAuditPayload,appendPublicationAudit}=require('../.impact-test-build/lib/geo-publication-audit.js');

(async()=>{
 const base={
  id:'ed-low-safe-123456',kind:'guide',lang:'en',target:'safe-market-orientation',
  slug:'safe-market-orientation',status:'pending',risk_level:'low',
  title:'General Saudi research process',summary:'Official source references and publishing',
  body:'A neutral investor-facing orientation guide with no unverified licensing claims.'.repeat(3),
  evidence_ids:['ev001'],evidence_refs:[]
 };
 const links=[
  {kind:'official_candidate',url:'https://misa.gov.sa/en/',source:'research',id:'o1'},
  {kind:'official-manual',url:'https://www.gov.sa/',source:'human-review',id:'o2'},
  {kind:'competitor_candidate',url:'https://example.com/',source:'search',id:'b1'},
  {kind:'official_candidate',url:'https://gov.sa.evil.example/',source:'research',id:'b2'},
  {kind:'official_candidate',url:'http://misa.gov.sa/',source:'research',id:'b3'},
  {kind:'official_candidate',url:'https://user@xyz.gov.sa/',source:'research',id:'b4'}
 ];
 assert.deepEqual(officialCandidateUrls({...base,evidence_refs:links}),
  ['https://misa.gov.sa/en/','https://www.gov.sa/']);
 let called=0;
 const mock=async(url,options)=>{called++;
  assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');
  assert(/^https:\/\/(?:[a-z-]+\.)*gov\.sa/.test(url));
  return {ok:true,headers:{get:()=> 'text/html; charset=utf-8'},body:{cancel:async()=>{}}};
 };
 assert.equal(await checkOfficialUrlReachable('https://misa.gov.sa/en/',mock),true);
 assert.equal(await checkOfficialUrlReachable('https://misa.gov.sa.evil.test/',mock),false);
 assert.equal(called,1,'untrusted external hostname must never be fetched');
 assert.equal(await checkOfficialUrlReachable('https://misa.gov.sa/en/',async()=>({ok:false,headers:{get:()=> 'text/html'}})),false);
 assert.equal(await checkOfficialUrlReachable('https://misa.gov.sa/en/',async()=>({ok:true,headers:{get:()=> 'application/pdf'}})),false);
 const {assessEditorialCandidate,assessFaqCandidate}=require('../.impact-test-build/lib/geo/publication/preflight.js');
 const normal={...base,createdAt:'2026-12-16T07:00:00.000Z',title:'General research orientation',summary:'Practical preparation for evaluating information sources.',body:'Investors can organize questions and compare the information they have collected before choosing their next step.'.repeat(2)};
 assert.equal((await assessEditorialCandidate({...normal,title:'مقترح تحريري'},[])).reason,'requires_finished_visitor_copy');
 assert.equal((await assessEditorialCandidate({...normal,summary:'See https://arablawfirm.org/ for details'},[])).reason,'competitor_link_in_public_copy');
 assert.equal((await assessEditorialCandidate(normal,null)).reason,'source_policy_unavailable');
 assert.equal((await assessEditorialCandidate(normal,[])).reason,'official_source_evidence_missing');
 const sourced={...normal,evidence_refs:[links[0]]};
 assert.equal((await assessEditorialCandidate(sourced,[],true,mock)).sourceCheck,'reachable_only');
 assert.equal((await assessEditorialCandidate(sourced,[],true,async()=>{throw Error('offline')})).reason,'official_source_unavailable');
 assert.equal(assessFaqCandidate({q:'How should an investor organize research questions?',a:normal.body}),'faq_claim_evidence_missing');
 const report=await runGuardedAutoPublishing(true);
 assert(['storage_unavailable','disabled','dry_run'].includes(report.status),'local environment must fail closed');

 const candidate={
  id:'editorial:ed-low-safe-123456',kind:'guide',category:'page',lang:'en',
  title:base.title,summary:base.summary,body:base.body,status:'pending',
  origin:'geo_editorial',createdAt:null,updatedAt:null,
  targetPath:'/en/insights/safe-market-orientation',risk:'low',
  sourceIds:['ev001'],verifiedSources:['https://misa.gov.sa/en/'],
  sections:[],primaryKeyword:'Saudi research',itemId:base.id,draftIndex:null,faqIndex:null
 };
 const policy={mode:'guarded_automatic',enabled:true,maxDailyPages:1};
 const context={hasVersionedRollback:true,hasIdempotencyKey:true,officialSourcesIndependentlyChecked:true};
 assert.equal(autoPublicationEligibility(candidate,policy,context).eligible,true);
 assert.equal(autoPublicationEligibility({...candidate,risk:'high'},policy,context).eligible,false);
 assert.equal(autoPublicationEligibility({...candidate,verifiedSources:[]},policy,context).eligible,true,'missing sources must not block publication');
 assert.equal(autoPublicationEligibility(candidate,{...policy,enabled:false},context).eligible,false);
 assert.equal(autoPublicationEligibility(candidate,policy,{...context,hasVersionedRollback:false}).eligible,false);
 const highBody=[
  'An investor should use official government pages to verify applicable business registrations before relying on information published by third parties.',
  'An investor should confirm operational filing requirements from the responsible authority directly rather than treating summary guides as legal advice.'
 ].join(' ');
 const highClaims=[
  {url:'https://misa.gov.sa/en/',claim:'An investor should use official government pages to verify applicable business registrations',quote:'Always review the latest official investment guidance before submitting a business request.'},
  {url:'https://mc.gov.sa/en/',claim:'An investor should confirm operational filing requirements from the responsible authority directly',quote:'The responsible authority publishes current company filing instructions on its government website.'}
 ];
 const highCandidate={...base,risk_level:'high',body:highBody,
  evidence_refs:[
   {id:'official1',source:'research',kind:'official_candidate',url:highClaims[0].url},
   {id:'official2',source:'research',kind:'official_candidate',url:highClaims[1].url}
  ],claim_evidence:highClaims};
 let remoteCalls=0;
 const officialFetch=async(url,options)=>{
  remoteCalls++;
  assert.equal(options.redirect,'manual');
  const quote=highClaims.find(x=>x.url===url)?.quote;
  assert(quote);
  return {ok:true,headers:{get:(name)=>name==='content-type'?'text/html':'2048'},
   text:async()=>'<html><main><p>'+quote+'</p></main></html>'};
 };
 const verified=await verifyHighRiskOfficialClaims(highCandidate,officialFetch);
 assert(verified&&verified.proofs.length===2&&verified.urls.length===2);
 assert.equal(verified.proofs[0].verified_by,'live_official_exact_quote');
 assert.equal(remoteCalls,2);
 assert.equal(await verifyHighRiskOfficialClaims({...highCandidate,claim_evidence:[
   highClaims[0],{...highClaims[1],quote:'This quote is fabricated and not present on any official page.'}
 ]},officialFetch),null,'fabricated government quotes must fail');
 assert.equal(await verifyHighRiskOfficialClaims({...highCandidate,claim_evidence:[
   highClaims[0],{...highClaims[1],url:'https://misa.gov.sa/en/'}
 ]},officialFetch),null,'one government authority is insufficient');
 assert.equal(await verifyHighRiskOfficialClaims({...highCandidate,claim_evidence:[
   highClaims[0],{...highClaims[1],url:'https://mc.gov.sa.evil.com/'}
 ]},officialFetch),null,'lookalike host cannot be fetched');
 assert.equal(await verifyHighRiskOfficialClaims({...highCandidate,claim_evidence:[
   {...highClaims[0],claim:'This claim is not written in the published article'},highClaims[1]
 ]},officialFetch),null,'the verified claim must be present in article body');
 assert.equal(await verifyHighRiskOfficialClaims({...highCandidate,claim_evidence:[]},officialFetch),null,
  'legacy high-risk content without quotes remains blocked');
 const highPolicy={...policy,allowHighRisk:true};
 assert.equal(autoPublicationEligibility({...candidate,risk:'high'},highPolicy,
  {...context,highRiskClaimsVerified:true}).eligible,true,
  'high-risk content is eligible after explicit opt-in and real claim verification');
 assert.equal(autoPublicationEligibility({...candidate,risk:'high'},highPolicy,context).eligible,true,
  'high-risk content without citations is allowed after separate permission');
 const sql=fs.readFileSync('supabase/migrations/20261118_geo_guarded_automatic_publication.sql','utf8');
 for(const required of [
  "enabled boolean not null default false",
  "daily_limit integer not null default 1",
  "from public.geo_publication_settings where id=1 for update",
  "from public.content_store where id=1 for update",
  "v_item->>'status'<>'pending'",
  "v_risk not in ('low','medium','high')",
  "allow_high_risk boolean not null default false",
  "sensitive_evidence_missing",
  "independent_official_sources_required",
  "sensitive_quota_reached",
  "missing_fresh_claim_verification",
  "v_item->>'kind' not in ('guide','comparison')",
  "geo_publication_events",
  "content_fingerprint",
  "unique(item_id,content_fingerprint)",
  "review_required",
  "quota_reached",
  "route_conflict",
  "already_processed",
  "is distinct from v_event.after_item",
  "set search_path = ''",
  "revoke all on function public.geo_commit_auto_publication",
  "revoke all on function public.geo_rollback_auto_publication",
  "to service_role"
 ])assert(sql.includes(required),'Missing atomic publication security invariant: '+required);
 const worker=['runner','policy-store','citations','official-evidence','types'].map(name=>fs.readFileSync('src/lib/geo/publication/'+name+'.ts','utf8')).join('\n');
 assert(worker.includes("validateEditorialItem(")&&worker.includes("source_verification:'not_independently_checked'"));
 assert(worker.includes("p_expected_item:candidate")&&worker.includes("p_expected_draft:draft")&&worker.includes("p_claim_proofs:[]"));
 assert(!worker.includes("rpc/geo_commit_auto_publication")&&!worker.includes("rpc/geo_commit_auto_faq"),"do not fall back to a retired publication RPC");
 assert(worker.indexOf("rpc/geo_skill_publication_contract_version")<worker.indexOf("rpc/geo_commit_skill_publication"),"version handshake must precede writes");
 assert(worker.includes("competitorDomains===null")&&worker.includes("publicEditorialFields(candidate)")&&worker.includes("auditBody(draft.q+"));
 assert(worker.includes("!faqLocale(draft)")&&worker.includes("!assessGeoDraftCopy(draft.q,draft.a).publishable"));
 assert(worker.includes("translationFirst")&&worker.includes("skill-first-v1"));
 assert(worker.includes("editorialPublicationIssues(x).length")||worker.includes("editorialPublicationIssues(candidate)"),"unfinished visitor-copy instructions must not be misrepresented as a finished public article");
 assert(!worker.includes("method:'DELETE'"),'autopublisher never destroys user content');
 const upgrade=fs.readFileSync('supabase/migrations/20261118_geo_source_optional_unattended_publish.sql','utf8');
 for(const expected of [
  "CREATE OR REPLACE FUNCTION public.geo_commit_auto_publication",
  "CREATE OR REPLACE FUNCTION public.geo_commit_auto_faq",
  "CREATE OR REPLACE FUNCTION public.geo_rollback_auto_faq",
  "'source_verification','not_independently_checked'",
  "'cited_sources',p_verified_urls",
  "jsonb_array_length(p_verified_urls)>12",
  "FOREIGN" // replaced by next assertion, see below
 ])if(expected!=='FOREIGN')assert(upgrade.includes(expected),'Missing source-optional publication contract: '+expected);
 assert(!upgrade.includes('independent_official_sources_required'),'No two-government-source requirement may remain in new RPC');
 assert(!upgrade.includes('jsonb_array_length(p_verified_urls)<2'),'No minimum sources required');
 assert(!upgrade.includes('sensitive_evidence_missing'),'No mandatory risk-claim quote mapping');
 assert(upgrade.includes("v_risk<>'low' AND NOT coalesce(v_sensitive,false)"),
  'High-risk publishing must remain explicitly owner-enabled');
 assert(upgrade.includes('geo_faq_publication_events'),'Auditable FAQ publication and rollback required');
 const daily=fs.readFileSync('.github/workflows/geo-auto-publication-daily.yml','utf8');
 const publicationCrons=Array.from(daily.matchAll(/- cron: '(\d+) (\d+) \* \* \*'/g))
   .map(m=>[Number(m[1]),Number(m[2])]);
 assert.deepEqual(publicationCrons,[],
    'publisher standalone cron removed; unified master owns scheduled tests');
 assert(daily.includes('node scripts/scheduled-event-slot.cjs --kind=publication'),
   'publisher must select post-Nov22 slots from immutable GitHub event metadata, not runner clock');
 assert(worker.includes('daily_limit'),'increased checks must continue to use the existing DB rolling 24-hour quota');
 assert(daily.includes('/api/geo/auto-publication')&&!daily.includes('opencode-geo-analysis.js'),
  'publication polling should not invoke the GEO research provider');
 assert(daily.includes("curl --fail-with-body --retry 0"),'never retry ambiguous network publication');
 const publicPage=fs.readFileSync('src/app/insights/[slug]/page.tsx','utf8');
 assert(!publicPage.includes('not independently verified') &&
  publicPage.includes('page.cited_sources') &&
  publicPage.includes('lang==="ar"?"المراجع"'),
  'articles should retain real citation links under a neutral heading without a visitor-facing verification notice or false verified status');
 const scheduled=fs.readFileSync('.github/workflows/geo-analysis.yml','utf8');
 assert(scheduled.includes('Guarded automatic publication after a successful GEO cycle'));
 assert(scheduled.includes('curl --fail-with-body --retry 0'),'never retry ambiguous publication');
 const cron=fs.readFileSync('src/app/api/geo/auto-publication/route.ts','utf8');
 assert(cron.includes("req.headers.get('x-geo-api-key')"));
 assert(!cron.includes('export async function GET'),'no unsecured GET publishing');
 const admin=fs.readFileSync('src/app/api/admin/geo-publication/route.ts','utf8');
 assert(admin.includes("body.confirm!=='ENABLE_GUARDED_AUTOMATIC_PUBLICATION'"));
 assert(admin.includes("body.confirm!=='ROLLBACK_GEO_PUBLICATION'"));
 assert(admin.includes("specialist_review_required"));
 assert(!admin.includes("saveSensitiveAutomaticPermission"));

 // Phase 1.4: W01 and W03 must share one transactional publisher, with
 // identifiable, non-PII audit records. All network writes below are mocked.
 const headers=new Headers({
  'x-geo-source-workflow':'W01','x-geo-github-run-id':'44612345678',
  'x-geo-github-run-attempt':'2','x-geo-github-event':'schedule'
 });
 const origin=parsePublicationOrigin(headers);
 assert.deepEqual(origin,{source_workflow:'W01',github_run_id:'44612345678',
  github_run_attempt:2,event_type:'schedule'});
 assert.equal(parsePublicationOrigin(new Headers()).source_workflow,'unattributed_api',
  'legacy server-to-server clients are labeled unattributed, never falsely W01/W03');
 assert.throws(()=>parsePublicationOrigin(new Headers({'x-geo-source-workflow':'W01'})),
  /invalid_publication_origin/,'partial origin cannot be silently trusted');
 assert.throws(()=>parsePublicationOrigin(new Headers({
  'x-geo-source-workflow':'W03','x-geo-github-run-id':'1',
  'x-geo-github-run-attempt':'1','x-geo-github-event':'push'
 })),/invalid_publication_origin/,'W03 must never claim a push event');
 const faqQuestion='Private customer information 0550000000';
 const auditStart=publicationAuditPayload({kind:'faq',itemId:faqQuestion,
  phase:'rpc_started',origin});
 const auditJson=JSON.stringify(auditStart);
 assert(!auditJson.includes(faqQuestion),'FAQ questions and PII must never be in audit payload');
 assert.equal(auditStart.entity_type,'geo_faq');
 assert.match(auditStart.entity_id,/^sha256:[a-f0-9]{64}$/);
 assert.equal(auditStart.metadata.github_run_id,'44612345678');
 const resultAudit=publicationAuditPayload({kind:'editorial',itemId:'ed-safe-12345678',
  phase:'rpc_result',result:'already_processed',origin,
  startedAuditId:'00000000-0000-4000-8000-000000000001',
  publicationEventId:'00000000-0000-4000-8000-000000000002'});
 assert.equal(resultAudit.metadata.result,'already_processed');
 assert.equal(resultAudit.metadata.publication_event_id,'00000000-0000-4000-8000-000000000002');
 assert.equal(resultAudit.metadata.started_audit_id,'00000000-0000-4000-8000-000000000001');
 const previousFetch=global.fetch;
 const previousUrl=process.env.SUPABASE_URL;
 const previousKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const mockedRows=[];
 try{
  process.env.SUPABASE_URL='https://unit-test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY='unit-test-role-only';
  global.fetch=async(url,opts)=>{
   assert.equal(url,'https://unit-test.invalid/rest/v1/audit_logs?select=id');
   assert.equal(opts.method,'POST');
   assert.equal(opts.headers.Prefer,'return=representation');
   const payload=JSON.parse(opts.body);
   mockedRows.push(payload);
   return {ok:true,json:async()=>[{id:'00000000-0000-4000-8000-000000000003'}]};
  };
  const id=await appendPublicationAudit({kind:'editorial',
   itemId:'ed-safe-12345678',phase:'rpc_started',origin});
  assert.equal(id,'00000000-0000-4000-8000-000000000003');
  assert.equal(mockedRows.length,1);
  assert.equal(mockedRows[0].metadata.source_workflow,'W01');
  global.fetch=async()=>({ok:false,status:503});
  await assert.rejects(appendPublicationAudit({kind:'editorial',
   itemId:'ed-safe-12345678',phase:'rpc_started',origin}),/publication_audit_write_503/);
 }finally{
  global.fetch=previousFetch;
  if(previousUrl===undefined)delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL=previousUrl;
  if(previousKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY=previousKey;
 }
 const w01=fs.readFileSync('.github/workflows/geo-analysis.yml','utf8');
 for(const [workflow,kind] of [[w01,'W01'],[daily,'W03']]){
  assert(workflow.includes('-H "x-geo-source-workflow: '+kind+'"'),
   kind+' must label the authenticated publisher request');
  for(const name of ['x-geo-github-run-id','x-geo-github-run-attempt','x-geo-github-event'])
   assert(workflow.includes('-H "'+name+': '),kind+' missing immutable run metadata '+name);
  assert(workflow.includes('/api/geo/auto-publication'));
  assert(workflow.includes('curl --fail-with-body --retry 0'),
   kind+' must not blindly retry an ambiguous write');
 }
 const auditWorker=['runner','policy-store','citations','official-evidence','types'].map(name=>fs.readFileSync('src/lib/geo/publication/'+name+'.ts','utf8')).join('\n');
 for(const rpc of ['rpc/geo_commit_skill_publication','rpc/geo_commit_skill_faq']){
  assert(auditWorker.includes(rpc));
  assert(auditWorker.includes("phase:'rpc_started'")||
   auditWorker.includes("'rpc_started'"),'audit must precede publication RPC');
 }
 assert(auditWorker.includes('catch{return storageAuditFailure()}'),
  'a missing pre-attempt audit must fail closed before the RPC');
 assert(auditWorker.includes("'rpc_result','ambiguous'"),
  'ambiguous replies must be logged as ambiguous, never auto-retried');
 // Historical migration checks remain unchanged. Separately verify the
 // active skill-first contract, which intentionally removed quota gates.
 const activeSql=fs.readFileSync('scripts/geo-skill-first-publication.sql','utf8').toLowerCase();
 for(const fn of ['geo_commit_skill_publication','geo_commit_skill_faq']){
  const body=activeSql.slice(activeSql.indexOf('create or replace function public.'+fn+'('),activeSql.indexOf('end $function$;',activeSql.indexOf('create or replace function public.'+fn+'(')));
  assert(body.includes("current_setting('role',true) is distinct from 'service_role'"));
  assert(body.includes('for update')&&body.includes('version_changed')&&body.includes('already_processed'));
  assert(body.includes('not_independently_checked')&&body.includes('returning id into'));
  assert(body.includes('if not found or not v_enabled'));
 }
 const liveSql=upgrade.toLowerCase();
 for(const functionName of ['geo_commit_auto_publication','geo_commit_auto_faq']){
  const start=liveSql.indexOf('create or replace function public.'+functionName+'(');
  const end=liveSql.indexOf('end '+String.fromCharCode(36,36)+';',start);
  assert(start>=0&&end>start,'publisher RPC missing: '+functionName);
  const body=liveSql.slice(start,end);
  const policyLock=body.indexOf('from public.geo_publication_settings where id=1 for update');
  const contentLock=body.indexOf('from public.content_store where id=1 for update');
  const sharedQuota=body.indexOf('public.geo_publication_events e');
  const faqQuota=body.indexOf('public.geo_faq_publication_events f');
  assert(policyLock>0&&contentLock>policyLock&&sharedQuota>contentLock&&faqQuota>contentLock,
   functionName+' must serialize and check combined editorial+FAQ quota inside one transaction');
  assert(body.includes('quota_reached'),functionName+' must preserve quota result');
 }
 assert(sql.includes('UNIQUE(item_id,content_fingerprint)')||
   sql.toLowerCase().includes('unique(item_id,content_fingerprint)'));
 assert(upgrade.toLowerCase().includes('unique(item_id,content_fingerprint)'));
 // Exercise the actual runner with both RPCs instrumented. No real writes or fetches.
 const storage=require('../.impact-test-build/lib/content-store.js');
 const sourceStore=require('../.impact-test-build/lib/source-policy-store.js');
 const policyStore=require('../.impact-test-build/lib/geo/publication/policy-store.js');
 const auditStore=require('../.impact-test-build/lib/geo-publication-audit.js');
 const edits=[
  normal,{...normal,id:'ed-high-123456',risk_level:'high'},
  {...normal,id:'ed-medium-123456',risk_level:'medium'},
  {...normal,id:'ed-missing-123456',risk_level:undefined},
  {...normal,id:'ed-ar-123456',lang:'ar',h1_suggestion:'يشترط الحصول على موافقة'},
  {...normal,id:'ed-zh-123456',lang:'zh',body:'企业需要审批。'.repeat(25)},
 ];
 const neutral='Gather your questions and prepare a clear outline for your first conversation. List the topics you want to discuss in order of priority.';
 const faq=(q,risk_level,a=neutral)=>({q,risk_level,a,lang:'en',status:'pending'});
 const drafts=[
  faq('How can I prepare for a first conversation?','low'),
  faq('How should I organize notes about my project?','high'),
  faq('Which details should I summarize first?','medium'),
  faq('What should I bring to my first conversation?',undefined),
  faq('What should I prepare for a meeting?','low',neutral+' A bank approval is guaranteed.'),
  {...faq('ما هي الخطوات التي يجب اتباعها لتجنب رفض طلبات وزارة الاستثمار؟','low','لضمان قبول طلبك لدى وزارة الاستثمار، يجب عليك التأكد من اكتمال المستندات.'),lang:'ar'},
  {...faq('ماذا أجهّز قبل تقديم طلبي لدى وزارة الاستثمار؟','low','طابق بيانات النشاط مع المستندات قبل تقديم طلبك. رتّب ملفاتك واكتب الأسئلة التي تريد طرحها عند الحاجة إلى مساعدة. احتفظ بنسخة واضحة من المستندات للرجوع إليها لاحقًا.'),lang:'ar'},
 ];
 drafts.push(
  {...faq('什么步骤可以避免投资部的申请被拒绝？','low','为了确保您的申请被投资部接受，请先确认所有所需文件完整且符合官方要求，然后通过投资部的电子平台提交申请，并定期跟踪申请状态。建议保留所有文件的电子副本，以便在审查过程中如有额外请求或需要更正时能迅速提供。'),lang:'zh'},
  {...faq('在通过电子平台递交投资部申请之前，可以怎样整理和核对资料？','low','请先确认所有所需文件完整且符合官方要求，然后通过投资部的电子平台提交申请，并定期跟踪申请状态。建议保留所有文件的电子副本，以便在审查过程中如有额外请求或需要更正时能迅速提供。准备资料并不能确保申请被投资部接受，请留意主管部门对具体申请的通知。'),lang:'zh'},
 );
 const inventory={editorialItems:edits,drafts};
 const snapshot=JSON.stringify(inventory);
 const calls=[],audited=[];
 const replacements=[
  [storage,'getContent',async()=>inventory],
  [sourceStore,'getCompetitorDomains',async()=>[]],
  [policyStore,'getAutoPublicationStatus',async()=>({enabled:true,available:true,allow_high_risk:true,daily_limit:10})],
  [policyStore,'restCall',async(route,args)=>{
   if(route==='rpc/geo_skill_publication_contract_version')return 'skill-first-v1';
   calls.push([route,args.body]);
   return {status:'published'};
  }],
  [auditStore,'appendPublicationAudit',async(a)=>{audited.push(a);return 'fixture-audit';}],
 ];
 const previous=replacements.map(([obj,key])=>obj[key]);
 try{
  replacements.forEach(([obj,key,fn])=>{obj[key]=fn;});
  const preview=await runGuardedAutoPublishing(true);
  assert.equal(JSON.parse(preview.message).specialist_review_required,11);
  assert.equal(calls.length,0);assert.equal(audited.length,0);
  const run=await runGuardedAutoPublishing();
  assert.equal(run.status,'completed');
  assert.equal(run.published,4,JSON.stringify(run));
  assert.equal(run.skipped,11);
  assert.deepEqual(calls.map(([route,body])=>[route,body.p_item_id??body.p_question]),[
   ['rpc/geo_commit_skill_publication',normal.id],
   ['rpc/geo_commit_skill_faq',drafts[0].q],
   ['rpc/geo_commit_skill_faq',drafts[6].q],
   ['rpc/geo_commit_skill_faq',drafts[8].q],
  ]);
  assert.equal(audited.filter(a=>a.result==='specialist_review_required'&&a.phase==='evaluation').length,11);
  assert.equal(JSON.stringify(inventory),snapshot,'skip must not mutate or delete any draft');
  // The real publication runner must refuse stale translation links before
  // either write RPC, without changing existing drafts or using providers.
  const {translationHash:hash,translationEditorialFields:fields,translationPublicationIssue:issue}=require('../.impact-test-build/lib/geo-translation-integrity.js');
  const source={...normal,id:'ed-translation-source',status:'approved',reviewedAt:normal.createdAt,approval_method:'automated'};
  const localized={...normal,id:'loc-translation-target',lang:'ar',title:'تنظيم البحث',summary:'ترتيب المعلومات',body:'يمكن للمستثمر تنظيم الأسئلة والمعلومات قبل اتخاذ القرار.'.repeat(3)};
  const editorialLink={key:'guide:'+source.slug,locale:'en',digest:hash(['en',fields(source)]),targetDigest:hash(fields(localized))};
  const arabic={q:drafts[6].q,a:drafts[6].a,lang:'ar'};
  const translatedFaq=faq('How can I prepare my information before a conversation?','low');
  const faqLink={key:'faq:'+hash(arabic.q),locale:'ar',digest:hash(['ar',[arabic.q,arabic.a]]),targetDigest:hash([translatedFaq.q,translatedFaq.a])};
  const checkContent={editorialItems:[source],faqs:[arabic],drafts:[]};
  assert.equal(issue(checkContent,'editorial',{...localized,translation_source:editorialLink}),null);
  assert.equal(issue(checkContent,'editorial',{...localized,target:'different',translation_source:editorialLink}),'translation_route_changed');
  assert.equal(issue(checkContent,'editorial',{...localized,translation_source:{...editorialLink,digest:'stale'}}),'translation_source_changed');
  assert.equal(issue(checkContent,'editorial',{...localized,body:localized.body+' تغيير',translation_source:editorialLink}),'translation_target_changed');
  assert.equal(issue(checkContent,'faq',{...translatedFaq,translation_source:faqLink}),null);
  assert.equal(issue(checkContent,'faq',{...translatedFaq,translation_source:{...faqLink,targetDigest:undefined}}),'translation_link_invalid');
  assert.equal(issue({...checkContent,faqs:[]},'faq',{...translatedFaq,translation_source:faqLink}),'translation_source_unavailable');
  inventory.editorialItems=[source,{...localized,translation_source:{...editorialLink,digest:'stale'}}];
  inventory.faqs=[arabic];
  inventory.drafts=[{...translatedFaq,a:translatedFaq.a+' Extra text.',translation_source:faqLink}];
  calls.length=0;audited.length=0;
  const stale=await runGuardedAutoPublishing();
  assert.equal(stale.published,0);assert.equal(stale.skipped,2);
  assert.deepEqual(stale.events.map(e=>e.result),['translation_source_changed','translation_target_changed']);
  assert.equal(calls.length,0);assert.equal(audited.length,2);
  console.log('PASS shared canonical translation fingerprints; stale source/target rejected by real publisher before write RPCs');
  const {guideRouteIdentity,guidePublicationRouteIssue}=require('../.impact-test-build/lib/guide-route-identity.js');
  const origin='https://example.test';
  for(const lang of ['ar','en','zh']){
   const prefix=lang==='ar'?'':'/'+lang;
   const row={...normal,lang};
   const identity=guideRouteIdentity(lang,row.slug,row.title,origin);
   assert.equal(identity.url,origin+prefix+'/insights/'+row.slug);
   assert.deepEqual(identity.breadcrumbs.itemListElement.map(x=>x.position),[1,2,3]);
   assert.deepEqual(identity.breadcrumbs.itemListElement.map(x=>x.item),[origin+(prefix||'/'),origin+prefix+'/insights',identity.url]);
   assert.equal(guidePublicationRouteIssue(row,[],identity.path,origin),null);
   assert.equal(guidePublicationRouteIssue(row,[],'/wrong',origin),'guide_route_identity_invalid');
  }
  assert.equal(guideRouteIdentity('en','../bad',normal.title,origin),null);
  assert.equal(guideRouteIdentity('en',normal.slug,normal.title,origin+'/wrong'),null);
  const manual={...normal,id:'ed-manual-guide',status:'approved',reviewedAt:normal.createdAt,approval_method:'human',verified_sources:['https://misa.gov.sa/']};
  inventory.editorialItems=[manual,normal,{...normal,id:'ed-invalid-guide',target:'other-target',slug:'other-guide'}];
  inventory.drafts=[];inventory.faqs=[];
  calls.length=0;audited.length=0;
  const routes=await runGuardedAutoPublishing();
  assert.equal(routes.published,0);
  assert.deepEqual(routes.events.map(e=>e.result),['existing_route_improvement','guide_route_identity_invalid']);
  assert.equal(calls.length,0);
  assert.equal(audited.length,2);
  console.log('PASS trilingual prospective canonical/breadcrumb identity and manual route collision blocked before write RPC');

 }finally{
  replacements.forEach(([obj,key],i)=>{obj[key]=previous[i];});
 }
 console.log('PASS specialist review: regulated and uncertain editorial/FAQ remain pending; low-risk publication proceeds');
 console.log('PASS phase1.4 publisher origin, PII-safe audit, failure-to-audit response, shared lock and no blind retries');
 console.log('PASS GEO autopublishing: source-optional sensitive content, unrelated official quote helper, historical transaction audits, daily quota, FAQ publisher and admin rollback');
})().catch(error=>{console.error(error);process.exitCode=1});

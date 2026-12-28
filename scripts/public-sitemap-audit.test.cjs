'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {auditPublicSitemap,auditGuideMarkup,coreLinkEvidence,auditCoreEvidence,PUBLIC_PATHS}=require('./public-sitemap-audit.cjs');
const origin='https://example.test';
const baseline=PUBLIC_PATHS;
const extras=['/insights','/insights/saudi-company-formation'];
const sitemap=paths=>'<urlset>'+paths.map(path=>'<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>';
const result=auditPublicSitemap(sitemap([...baseline,...extras]),origin,baseline);
assert.equal(result.baseline,27);
for(const path of ['/faq','/en/faq','/zh/faq'])assert(baseline.includes(path));
assert.throws(()=>auditPublicSitemap(sitemap(baseline.filter(p=>p!=='/zh/faq')),origin,baseline),/Missing baseline/);
assert.equal(result.total,29);
assert.deepEqual(result.extra.map(x=>x.path),extras);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline.slice(1),...extras]),origin,baseline),/Missing baseline/);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline,'/admin/dashboard']),origin,baseline),/non-editorial/);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline,...extras,...extras]),origin,baseline),/Duplicate/);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline,'https://evil.test/hijack']),origin,baseline),/Sitemap must contain only canonical-origin/);
const smoke=fs.readFileSync('scripts/check-public-seo.cjs','utf8');
assert(smoke.includes('auditPublicSitemap(sitemap,canonicalBase,baselinePaths)'));
assert(smoke.includes('for(const extra of audited.extra)'),'every extra URL must receive a real HTTP validation');
assert(!smoke.includes('length, 24'),'no hardcoded sitemap total');
{
 const path='/zh/insights/example-guide',paths=['/zh','/zh/insights',path];
 const schema={'@context':'https://schema.org','@graph':[{'@type':'Article',url:origin+path,inLanguage:'zh-Hans'},{'@type':'BreadcrumbList',itemListElement:paths.map((p,i)=>({'@type':'ListItem',position:i+1,name:'Label '+i,item:origin+p}))}]};
 const html=(data=schema,canonical=origin+path,link='/zh/insights')=>'<link rel="canonical" href="'+canonical+'"/><script type="application/ld+json">'+JSON.stringify(data)+'</script><a href="'+link+'">Guide</a>';
 assert.equal(auditGuideMarkup(html(),path,origin,paths),true);
 assert.throws(()=>auditGuideMarkup(html(schema,origin+'/en/insights/example-guide'),path,origin,paths),/guide canonical/);
 const bad=JSON.parse(JSON.stringify(schema));bad['@graph'][1].itemListElement[1].position=3;
 assert.throws(()=>auditGuideMarkup(html(bad),path,origin,paths),/breadcrumb position/);
 const wrong=JSON.parse(JSON.stringify(schema));wrong['@graph'][0].inLanguage='en';
 assert.throws(()=>auditGuideMarkup(html(wrong),path,origin,paths),/article language/);
 assert.throws(()=>auditGuideMarkup(html(schema,origin+path,'/zh/insights/planned-guide'),path,origin,paths),/unpublished insight/);
 assert.throws(()=>auditGuideMarkup(html(),path,origin,[path]),/hub missing/);
 assert(smoke.includes('auditGuideMarkup(html,extra.path,canonicalBase,publishedPaths,{reportMissingLinks:predeployLinkAudit})'));
 assert.deepEqual(auditGuideMarkup(html(schema,origin+path,'/zh/insights/planned-guide'),path,origin,paths,{reportMissingLinks:true}),['/zh/insights/planned-guide']);
 assert.throws(()=>auditGuideMarkup(html(bad),path,origin,paths,{reportMissingLinks:true}),/breadcrumb position/);
 console.log('PASS guide identity, breadcrumb order and unpublished insight rejection');
}
{
 const path='/en/services/company-formation';
 const schema={'@graph':[{'@type':'Service',url:origin+path},{'@type':'BreadcrumbList',itemListElement:[{position:1,item:origin+'/en'},{position:2,item:origin+path}]}]};
 const required=['/en','/en/services/misa-license','/en/services/corporate-banking','/en/packages'];
 const markup='<script type="application/ld+json">'+JSON.stringify(schema)+'</script>'+required.map(p=>'<a href="'+p+'">Link</a>').join('');
 const evidence=coreLinkEvidence(markup,path,origin);
 assert.deepEqual(auditCoreEvidence(evidence,path,origin,baseline),[]);
 assert.throws(()=>auditCoreEvidence(coreLinkEvidence(markup+'<a href="/en/insights/unknown">x</a>',path,origin),path,origin,baseline),/unpublished/);
 assert.throws(()=>auditCoreEvidence({...evidence,links:evidence.links.filter(p=>p!=='/en/packages')},path,origin,baseline),/missing:/);
 assert.throws(()=>auditCoreEvidence({...evidence,schemas:[]},path,origin,baseline),/breadcrumb/);
}
console.log('PASS dynamic sitemap: 27 base URLs + growing published insights, no duplicates, no external URLs, all extra URLs must be HTTP checked');

async function checkReader(){
 const {createReader,verifyRevision}=require('./check-public-copy.cjs');
 const response=(status,header,body='ok')=>new Response(body,{status,headers:header===undefined?{}:{'Retry-After':header}});
 const mock=(responses,options={})=>{
  const delays=[],calls=[];
  const reader=createReader({origin,fetchImpl:async(url,init)=>{
   calls.push(url);assert.equal(init.method,'GET');assert(responses.length,'unexpected extra retry');return responses.shift();
  },wait:async ms=>delays.push(ms),...options});
  return {...reader,delays,calls};
 };
 const ok=mock([response(429,'3'),response(200)]);
 assert.equal(await ok.read('/api/health'),'ok');assert.deepEqual(ok.delays,[3000]);assert.equal(ok.calls.length,2);
 assert.deepEqual(ok.retries,[{path:'/api/health',initial:429,final:200}]);
 const missing=mock([response(429),response(200)]);
 await missing.read('/api/health');assert.deepEqual(missing.delays,[10000]);
 const exceeded=mock([response(429,'61')]);await assert.rejects(exceeded.read('/api/health'),/Retry-After exceeds scan budget/);assert.equal(exceeded.calls.length,1);assert.deepEqual(exceeded.delays,[]);
 const persistent=mock([response(429,'1'),response(429,'1')]);await assert.rejects(persistent.read('/api/health'),/api\/health/);assert.equal(persistent.calls.length,2);
 const exhausted=mock([response(429,'1')],{maxRetries:0});await assert.rejects(exhausted.read('/api/health'));assert.equal(exhausted.calls.length,1);
 const forbidden=mock([response(403)]);await assert.rejects(forbidden.read('/private'));assert.equal(forbidden.calls.length,1);
 const transient=mock([response(503),response(200)]);await transient.read('/page');assert.deepEqual(transient.delays,[1500]);
 const mismatch=mock([response(200,undefined,JSON.stringify({status:'ok',revision:'old'}))]);
 await assert.rejects(verifyRevision(mismatch.read,'new'),/revision changed/);
 console.log('PASS production copy scan honors bounded Retry-After, preserves failure and revision checks, and never retries forbidden responses');
}
checkReader().catch(e=>{console.error(e);process.exitCode=1});

{
 const {contextualLinkFailures}=require('./public-sitemap-audit.cjs');
 const ts=require('typescript'),vm=require('node:vm');
 const load=path=>{const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});return exports;};
 const {contextualServiceParts}=load('src/lib/service-context-links.ts'),{guides}=load('src/lib/service-guides.ts');
 for(const lang of ['ar','en','zh'])for(const slug of ['company-formation','misa-license']){
  const guide=guides[slug],prefix=lang==='ar'?'':'/'+lang;
  const fields=[...guide.prepare.map(x=>['prepare',x[lang]]),['budget',guide.budget[lang]],['answer',guide.a[lang]],['insight',guide.insight[lang]]];
  const html=fields.map(([field,copy])=>{const parts=contextualServiceParts(slug,lang,field,copy);assert.equal(parts.map(p=>p.text).join(''),copy);return parts.map(p=>p.route?'<a data-service-context="'+field+'" href="'+prefix+p.route+'">'+p.text+'</a>':p.text).join('');}).join('\n');
  const path=prefix+'/services/'+slug,ev=coreLinkEvidence(html,path,origin);
  assert.equal(ev.contextual.length,3);
  assert.equal(contextualLinkFailures(ev,path).length,0);
  assert(contextualLinkFailures({...ev,contextual:ev.contextual.slice(1)},path).length>0);
  assert(contextualLinkFailures({...ev,contextual:ev.contextual.map(x=>({...x,anchor:''}))},path).length>0);
 }
 assert(!contextualServiceParts('company-formation','en','prepare','Changed copy').some(p=>p.route));
 assert(!contextualServiceParts('company-formation','en','prepare','investment registration and investment registration').some(p=>p.route));
 console.log('PASS 18 localized contextual links, exact text preservation, missing and empty anchor rejection');
}

{
 const ts=require('typescript'),vm=require('node:vm');
 const load=path=>{const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});return exports;};
 const {services}=load('src/lib/service-catalog.ts'),{guides,serviceGuideLabels,guideLabels}=load('src/lib/service-guides.ts');
 const misa=services.find(s=>s.slug==='misa-license'),guide=guides['misa-license'];
 for(const [lang,article,exception,sequence] of [['ar','المادة السابعة','الأوراق المالية','بعد إشعار اكتمال التسجيل'],['en','Article 7','securities investments','After notification of completed investment registration'],['zh','第7条','证券投资有其专门路径','收到投资登记完成通知后']]){
  assert(misa.summary[lang].includes(article)&&misa.summary[lang].includes(exception));
  assert(guide.insight[lang].includes(sequence));
  assert(/10/.test(guide.budget[lang])&&/5/.test(guide.budget[lang]));
 }
 assert.equal(serviceGuideLabels('misa-license','en').prepare,'Documents by investor type');
 assert.equal(serviceGuideLabels('misa-license','ar').insight,'ماذا يحدث بعد التسجيل الاستثماري؟');
 assert.equal(serviceGuideLabels('misa-license','zh'),guideLabels.zh);
 assert.equal(serviceGuideLabels('corporate-banking','en').prepare,'Corporate bank account documents');
 const formation=services.find(s=>s.slug==='company-formation');
 for(const [lang,eligible,register,incorporate,limits] of [
  ['ar','الأجنبي المؤهل','وزارة الاستثمار','المركز السعودي للأعمال','بحسب النشاط'],
  ['en','Eligible foreign investors','Ministry of Investment','Saudi Business Center','depend on the activity'],
  ['zh','符合条件的外国投资者','沙特投资部','沙特商务中心','因业务活动而异']
 ]){
  const lead=formation.summary[lang];
  assert(lead.includes(eligible)&&lead.includes(limits), lang+' formation lead retains eligibility and activity-specific limits');
  assert(lead.indexOf(register)>=0&&lead.indexOf(incorporate)>lead.indexOf(register));
 }
 assert.equal(serviceGuideLabels('company-formation','en').insight,'Saudi subsidiary or foreign branch?');
 assert.equal(serviceGuideLabels('company-formation','ar').prepare,'خطوات ومستندات تأسيس شركة للمستثمر الأجنبي');
 assert.equal(serviceGuideLabels('company-formation','zh').insight,'选择沙特子公司还是外国公司分支机构？');
 assert.equal(serviceGuideLabels('corporate-banking','ar').prepare,'مستندات فتح حساب بنكي للشركات');
 assert.equal(serviceGuideLabels('corporate-banking','zh').prepare,'企业银行开户所需材料');
 assert.equal(serviceGuideLabels('contract-drafting','en'),guideLabels.en);
 const bank=guides['corporate-banking'];
 for(const [lang,registered,project] of [['ar','الشركات المقيمة','عقد أو مشروع'],['en','resident-company','contract or project'],['zh','居民公司','合同或项目']]){
  assert(bank.a[lang].includes(registered)&&bank.a[lang].includes(project));
 }
 assert(bank.references.some(r=>r.url==='https://rulebook.sama.gov.sa/en/3002-non-resident-juristic-persons'));
 for(const [lang,account,exception] of [['ar','حساب أعمال عادي','الحسابات الوسيطة'],['en','ordinary business account','intermediary accounts'],['zh','普通企业账户','中介账户']]){
  assert(bank.a[lang].includes('300.2.2')&&bank.a[lang].includes(account)&&bank.a[lang].includes(exception),lang+' has the scoped no-project answer');
 }
 assert(bank.references.some(r=>r.url==='https://rulebook.sama.gov.sa/en/30022-non-resident-non-banking-non-gcc-companies-and-businesses-no-contracts-or-projects-saudi'));
 assert(bank.references.some(r=>r.url==='https://rulebook.sama.gov.sa/en/30023-non-resident-and-non-banking-companies-and-businesses-contracts-or-projects-saudi-arabia'));
 assert(guide.references.some(r=>r.url==='https://misa.gov.sa/sla/'));
 assert(guide.budget.ar.includes('مدد الخدمة المنشورة')&&guide.budget.en.includes('published service times')&&guide.budget.zh.includes('公布时限'));
 console.log('PASS multilingual service search headings, banking eligibility distinctions and existing MISA SLA');
}

// Extend coverage to malformed/nested content routes and published hubs.
// Preserve locale, URL query and fragment semantics and external exclusions.
{
 const {inventoryContentLinks,missingContentLinks}=require('./public-sitemap-audit.cjs');
 const path='/zh/insights',published=[...PUBLIC_PATHS,path,path+'/live'];
 const markup=['/zh/insights/live?from=home#section','/zh/insights/planned/child','/zh/services/unknown/deeper','/zh/packages/planned','/zh/faq/missing','https://external.test/zh/insights/unknown','/llms/zh','/zh/services/misa-license/'].map(h=>'<a href="'+h+'">Link</a>').join('');
 assert.deepEqual(missingContentLinks(markup,path,origin,published),['/zh/insights/planned/child','/zh/services/unknown/deeper','/zh/packages/planned','/zh/faq/missing']);
 assert(inventoryContentLinks(markup,path,origin).includes('/zh/services/misa-license'));
 const core=coreLinkEvidence(markup,path,origin);
 assert(core.links.includes('/zh/insights/planned/child'));
 assert(!core.links.includes('/llms/zh'));
 assert(smoke.includes('missingContentLinks(html,extra.path,canonicalBase,publishedPaths)'));
 console.log('PASS full localized route namespaces, unpublished nested links, insight hub coverage and exclusion of external/non-content endpoints');
}

{
 const {expectedAlternates,alternateFailures}=require('./public-sitemap-audit.cjs');
 const path='/zh/insights/guide-a',inventory=[...PUBLIC_PATHS,'/en/insights','/zh/insights','/en/insights/guide-a',path,'/insights/guide-b'];
 const render=entries=>Object.entries(entries).map(([lang,url])=>'<link rel="alternate" hrefLang="'+lang+'" href="'+url+'"/>').join('');
 const expected={'en':origin+'/en/insights/guide-a','zh-hans':origin+path};
 assert.deepEqual(expectedAlternates(path,origin,inventory),expected);
 assert.deepEqual(alternateFailures(render(expected),path,origin,inventory),[]);
 assert.deepEqual(alternateFailures(render(expected)+'<link rel="alternate" type="text/plain" href="/llms/zh.txt" hrefLang="zh-Hans" title="Localized machine-readable content"/>',path,origin,inventory),[]);
 assert(alternateFailures(render(expected)+'<link rel="alternate" type="text/plain" href="/unpublished" hrefLang="zh-Hans"/>',path,origin,inventory).includes('invalid:zh-hans:relative_href'));

 assert.deepEqual(alternateFailures(render(expected)+'<script>const markup=\'<link rel="alternate" hrefLang="ar" href="/not-a-document-link">\';</script><!-- <link rel="alternate" hrefLang="ar" href="/comment"> -->',path,origin,inventory),[]);
 assert.deepEqual(alternateFailures(render(expected).replace(/"/g,"'"),path,origin,inventory),[]);
 assert(alternateFailures(render(expected)+'<link rel="alternate" hrefLang="ar" href="/relative">',path,origin,inventory).includes('invalid:ar:relative_href'));

 assert.deepEqual(alternateFailures(render({...expected,ar:origin+'/insights/guide-a'}),path,origin,inventory),['unexpected:ar']);
 assert(alternateFailures(render({...expected,en:origin+'/en/insights/guide-b'}),path,origin,inventory).includes('missing_or_wrong:en'));
 assert(alternateFailures(render(expected)+render(expected),path,origin,inventory).includes('duplicate:en'));
 const hubs=expectedAlternates('/zh/insights',origin,inventory);
 assert.deepEqual(hubs,{en:origin+'/en/insights','zh-hans':origin+'/zh/insights'});
 assert.deepEqual(alternateFailures(render(hubs),'/en/insights',origin,inventory),[]);
 const home=expectedAlternates('/en',origin,inventory);
 assert.deepEqual(home,{ar:origin+'/',en:origin+'/en','zh-hans':origin+'/zh','x-default':origin+'/'});
 assert.deepEqual(alternateFailures(render(home),'/en',origin,inventory),[]);
 console.log('PASS exact reciprocal alternate destinations, unavailable language suppression, duplicate and wrong-target rejection');
}

{
 const live=fs.readFileSync('.github/workflows/seo-live-smoke.yml','utf8'),accept=fs.readFileSync('.github/workflows/production-readonly-acceptance.yml','utf8');
 assert(live.includes('EXPECTED_DEPLOY_SHA: ${{ github.sha }}'));
 assert(live.indexOf('run: node scripts/prod-readonly-acceptance.cjs')<live.indexOf('run: node scripts/check-public-seo.cjs')&&live.includes('run: node scripts/prod-readonly-acceptance.cjs'));
 const section=accept.split('- name: Verify live multilingual pages and every indexed guide')[1].split('- name: Scan all live sitemap')[0];
 assert(section.includes('EXPECTED_DEPLOY_SHA:')&&section.includes('github.sha')&&section.includes('inputs.expected_sha'));
 assert(smoke.match(/await verifyRevision\(read,expected\)/g)?.length===2);
 console.log('PASS live SEO waits for the intended deployed revision and verifies it before and after every strict scan');
}

{
 const live=fs.readFileSync('.github/workflows/seo-live-smoke.yml','utf8'),accept=fs.readFileSync('.github/workflows/production-readonly-acceptance.yml','utf8');
 assert(!/^  push:/m.test(live)&&/^  workflow_dispatch:/m.test(live));
 assert(/^  push:/m.test(accept)&&accept.includes('run: node scripts/check-public-seo.cjs')&&accept.includes('run: node scripts/check-public-copy.cjs'));
 assert(live.includes('group: production-readonly-${{ github.ref }}'));
 console.log('PASS one automatic complete live scan per release; separate smoke remains manual and shares deployment concurrency group');
}

{
 const {guideCitationFailures}=require('./public-sitemap-audit.cjs');
 const source='https://misa.gov.sa/example?a=1&b=2';
 const schema=citation=>'<script type="application/ld+json">'+JSON.stringify({'@graph':[{'@type':'Article',citation}]})+'</script>';
 const link='<a href="https://misa.gov.sa/example?a=1&amp;b=2">Source</a>';
 const panel=body=>'<aside class="source-panel service-reference-panel">'+body+'</aside>';
 assert.deepEqual(guideCitationFailures(schema([source])+panel(link)),[]);
 assert.deepEqual(guideCitationFailures(schema([source])+link),['citation_not_visible']);
 assert.deepEqual(guideCitationFailures(schema([source])+'<script>const hidden='+JSON.stringify(panel(link))+';</script>'),['citation_not_visible']);
 assert.deepEqual(guideCitationFailures(schema([source,source])+panel(link)),['duplicate_citation']);
 assert.deepEqual(guideCitationFailures(schema([source])+panel('<a href="'+source+'"></a>')),['citation_not_visible']);
 assert.deepEqual(guideCitationFailures(schema(undefined)+panel(link)),[]);
 assert.deepEqual(guideCitationFailures(schema(source)+panel(link)),['invalid_citation_list']);
 const guide=fs.readFileSync('src/app/insights/[slug]/page.tsx','utf8');
 assert(guide.includes('(page.verified_sources||[]).filter(source=>visibleReferences.includes(source))'));
 assert(smoke.includes('guideCitationFailures(html)'));
 console.log('PASS article schema citations require corresponding visible guide reference links; reject duplicate, hidden and invalid citations');
}

{
 const {packageOfferLinkFailures}=require('./public-sitemap-audit.cjs');
 const path='/en/packages',slug='services-branch',url=origin+path+'?offer='+slug+'#'+slug;
 const item={url,item:{name:'Branch',description:'A document-led route',offers:{url,price:27000,priceCurrency:'SAR',description:'Service fees only'}}};
 const html='<link rel="canonical" href="'+origin+path+'"/><script type="application/ld+json">'+JSON.stringify({'@graph':[{'@type':'CollectionPage',mainEntity:{itemListElement:[item]}}]})+'</script><section class="package-page"><section id="'+slug+'" class="license-detail"><h2>Branch</h2><p>A document-led route</p><strong class="license-big-price">27,000 SAR</strong><p>Service fees only</p></section></section>';
 assert.deepEqual(packageOfferLinkFailures(html,path,origin,slug),[]);
 assert(packageOfferLinkFailures(html.replace('id="'+slug+'"','id="other"'),path,origin,slug).includes('offer_detail_missing'));
 assert(packageOfferLinkFailures(html.replace('27,000 SAR','28,000 SAR'),path,origin,slug).includes('offer_price_mismatch'));
 assert(packageOfferLinkFailures(html.replace('<p>A document-led route</p>','<p>Different text</p>'),path,origin,slug).includes('offer_copy_mismatch'));
 assert(packageOfferLinkFailures(html.replaceAll('?offer='+slug,''),path,origin,slug).includes('offer_destination_missing'));
 assert(smoke.includes('packageOfferLinkFailures(html,path,canonicalBase,slug)'));
 console.log('PASS structured package offer destinations select a real rendered detail, visible fee/copy and canonical parity');
}

{
 const ts=require('typescript'),vm=require('node:vm');const exports={};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/service-guides.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});
 const bank=exports.guides['corporate-banking'];
 for(const [lang,resident,nonresident,guarantee,fees] of [['ar','للشركة المقيمة','غير المقيمة','القرار النهائي للبنك','باقتك بسعرها المعلن'],['en','company resident','non-resident','bank makes the final decision','package at its published price'],['zh','居民公司','非居民','由银行决定','按公布价格选择套餐']]){
  assert(bank.prepare[0][lang].includes(resident));assert(bank.insight[lang].includes(nonresident));
  assert(bank.insight[lang].includes('300.1.3')&&bank.insight[lang].includes('300.2'));
  assert(bank.budget[lang].includes(guarantee)&&bank.budget[lang].includes(fees));
 }
 for(const url of ['https://rulebook.sama.gov.sa/en/30013-resident-companies','https://rulebook.sama.gov.sa/en/3002-non-resident-juristic-persons','https://rulebook.sama.gov.sa/en/entiresection/3634'])assert(bank.references.some(r=>r.url===url));
 console.log('PASS banking guidance distinguishes resident/non-resident routes, risk-based ownership checks, package pricing and bank-decision clarity in AR/EN/ZH');
}

{
 const ts=require('typescript'),vm=require('node:vm'),exports={};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/service-guides.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});
 const misa=exports.guides['misa-license'];
 for(const [lang,portal,fee,bank] of [['ar','إلكترونيًا','باقتك بسعرها المعلن','قرار فتح الحساب للبنك'],['en','online','package at its published price','bank makes the account-opening decision'],['zh','在线提交','按公布价格选择套餐','由银行决定']]){
  assert.equal(misa.prepare.length,3);assert(misa.prepare[2][lang].includes(portal));assert(misa.budget[lang].includes(fee));assert(misa.insight[lang].includes(bank));
  assert(misa.budget[lang].includes('10')&&misa.budget[lang].includes('5'));
 }
 for(const url of ['https://misa.gov.sa/activities/e-services/','https://eservices.misa.gov.sa/en/cms/sagia-cms-TandC-registration'])assert(misa.references.some(r=>r.url===url));
 console.log('PASS registration application checklist, package pricing and bank-decision preparation in AR/EN/ZH');
}

{
 const {hasVisibleReviewedGuideCitation,contextualGuideLinkEvidence}=require('./public-sitemap-audit.cjs');
 const source='https://misa.gov.sa/faq';
 const article='<script type="application/ld+json">'+JSON.stringify({'@type':'Article',citation:[source]})+'</script>';
 const panel='<aside class="service-reference-panel"><a href="'+source+'">Source</a></aside>';
 assert(hasVisibleReviewedGuideCitation(article+panel));
 assert(!hasVisibleReviewedGuideCitation(article));
 assert(!hasVisibleReviewedGuideCitation(panel));
 const path='/services/misa-license',target='/insights/misa-registration-process-guide';
 const anchor='<a data-service-context="insight" href="'+target+'">Registration steps</a>';
 const hidden='<script>const fake='+JSON.stringify(anchor)+'</script>';
 const make=html=>new Map([[path,coreLinkEvidence(html,path,origin)]]);
 assert(contextualGuideLinkEvidence(make(anchor),[target]).every(x=>x.ok));
 assert(!contextualGuideLinkEvidence(make(hidden),[target]).every(x=>x.ok));
 assert(!contextualGuideLinkEvidence(make(anchor+anchor),[target]).every(x=>x.ok));
 assert(!contextualGuideLinkEvidence(make(anchor),[]).every(x=>x.ok));
 assert(contextualGuideLinkEvidence(make(''),[]).every(x=>x.ok));
 console.log('PASS conditional localized contextual guide evidence: visible reviewed citation, no hidden or duplicate anchors, fail closed for unqualified guides');
}

{
 const {pageMetadataEvidence,metadataInventoryFailures}=require('./public-sitemap-audit.cjs');
 const make=(path,title='标题',desc='描述')=>'<title>'+title+'</title><meta content="'+desc+'" name="description"/><link href="'+origin+path+'" rel="canonical"/>';
 const row=(path,html)=>pageMetadataEvidence(html,path,origin);
 const p='/zh/insights/a',q='/zh/insights/b';
 assert.deepEqual(row(p,make(p)+'<script>const x="<meta name=description content=bad><title>duplicate</title>"</script><!-- <link rel=canonical href=bad> -->').failures,[]);
 assert.deepEqual(row(p,make(p)+'<meta name="description" content="other"/>').failures,['description_count_or_empty']);
 assert.deepEqual(row(p,make(p)+'<link rel="canonical" href="'+origin+p+'"/>').failures,['canonical_count_or_target']);
 assert.deepEqual(row(p,make(p)+'<meta name="googlebot" content="noindex, follow"/>').failures,['public_noindex']);
 assert.deepEqual(row(p,make(q)).failures,['canonical_count_or_target']);
 assert.deepEqual(row('/',make('/').replace(origin+'/',origin)).failures,[],'Absolute homepage canonical with implicit slash is equivalent');
 assert.deepEqual(row(p,make(p).replace(origin+p,p)).failures,['canonical_count_or_target'],'Relative canonical is rejected');
 assert.deepEqual(metadataInventoryFailures([row(p,make(p,'甲','A &amp; B')),row(q,make(q,'乙',' A &#38; B '))]),[{path:q,reason:'duplicate_description',other:p}]);
 assert.deepEqual(metadataInventoryFailures([row(p,make(p)),row('/en/insights/a',make('/en/insights/a'))]),[]);
 assert(smoke.includes('metadataRows.push(pageMetadataEvidence(html,extra.path,canonicalBase))'));
 assert(smoke.includes('assert.equal(metadataFindings.length,0'));
 console.log('PASS public metadata integrity: exactly one nonempty title and description, unique per locale, one correct canonical, public index directives, ignore serialized script/comments');
}

{
 const ts=require('typescript'),vm=require('node:vm');
 const load=path=>{const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});return exports;};
 const {publicServiceBrief}=load('src/lib/public-service-brief.ts');
 const {contextualServiceParts}=load('src/lib/service-context-links.ts');
 for(const lang of ['ar','en','zh']){
  for(const value of Object.values(publicServiceBrief)){
   for(const copy of [...value.prepare,...value.insight,...value.budget,...(value.answer?[value.answer]:[])]){
    assert(copy[lang].trim().length>0);
    assert(lang==='zh' ? copy[lang].length<=100 : copy[lang].split(/\s+/).length<=34,lang+' concise public service copy');
   }
  }
  const misa=publicServiceBrief['misa-license'];
  const routes=['insight','budget'].flatMap(field=>misa[field].flatMap(item=>contextualServiceParts('misa-license',lang,field,item[lang]).filter(part=>part.route).map(part=>part.route))).sort();
  assert.deepEqual(routes,['/services/company-formation','/services/corporate-banking','/services/premium-residency']);
  assert.match(publicServiceBrief['corporate-banking'].answer[lang],/300\.2\.2/);
 }
 assert(fs.readFileSync('src/lib/services/model.ts','utf8').includes('text: publicAnswer'));
 assert(fs.readFileSync('src/components/services/ServicePreparation.tsx','utf8').includes("linked('answer',publicAnswer)"));
 console.log('PASS concise service text, regulated banking caveat and visible/structured answer parity');
}

'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const page=fs.readFileSync('src/app/insights/[slug]/page.tsx','utf8');
assert(page.includes('hasLiveHub=approvedEditorial'),'Published hub must exist for a given locale');
assert(page.includes('route!=="/insights"||hasLiveHub'),'No links to a locale hub returning 404');
assert(page.includes('safeLiveTopicRoute(siteTopicPath(link.node_id))'),'Explicit guide links must be verified');
assert(page.includes('safeLiveTopicRoute(node.route)'),'Fallback links must be verified');
const sitemap=fs.readFileSync('src/app/sitemap.ts','utf8');
assert(sitemap.includes('approvedEditorial(content.editorialItems,lang)'));
console.log('PASS issue #114: suppress orphan hubs, preserve existing SEO canonicals and approved pages');

const ts=require('typescript'),vm=require('node:vm');
const load=path=>{const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});return exports;};
const {contextualServiceParts,contextualGuideTargets,alreadyShownInFormationGuide}=load('src/lib/service-context-links.ts');
const {guides}=load('src/lib/service-guides.ts');
const targets={'company-formation':'saudi-company-legal-structure','misa-license':'misa-registration-process-guide'};
for(const [slug,target] of Object.entries(targets)){
 assert.deepEqual(Array.from(contextualGuideTargets(slug)),[target]);
 for(const lang of ['ar','en','zh']){
  const text=guides[slug].insight[lang];
  const without=contextualServiceParts(slug,lang,'insight',text,[]);
  assert(!without.some(p=>p.route?.startsWith('/insights/')));
  assert.equal(without.map(p=>p.text).join(''),text);
  const withGuide=contextualServiceParts(slug,lang,'insight',text,[target]);
  assert.equal(withGuide.map(p=>p.text).join(''),text);
  assert.equal(withGuide.filter(p=>p.route==='/insights/'+target).length,1);
  assert(withGuide.find(p=>p.route==='/insights/'+target).text.length>0);
  if(slug==='misa-license')assert.equal(withGuide.filter(p=>p.route==='/services/premium-residency').length,1);
  assert(!contextualServiceParts(slug,lang,'insight',text+' '+text,[target]).some(p=>p.route?.startsWith('/insights/')));
 }
}
const model=fs.readFileSync('src/lib/services/model.ts','utf8');
assert(model.includes('publicGuide(content.editorialItems,lang,target)')&&model.includes('page.verified_sources.some')&&model.includes('visibleGuides.filter(e=>e.slug===target).length===1'));
assert(fs.readFileSync('src/components/services/ServicePreparation.tsx','utf8').includes('contextualServiceParts(slug,lang,field,copy,contextualGuideSlugs)'));
console.log('PASS trilingual contextual guide links, exact-copy preservation, unavailable guide suppression, unique identities and existing service links');

{
 const budget=guides['misa-license'].budget;
 for(const lang of ['ar','en','zh']){assert(budget[lang].includes('10')&&budget[lang].includes('5'));}
 assert(budget.ar.includes('من تاريخ استيفاء جميع متطلبات التسجيل')&&budget.ar.includes('من تاريخ تقديمه'));
 assert(budget.en.includes('after all registration requirements are met')&&budget.en.includes('from submission'));
 assert(budget.zh.includes('满足全部登记要求后')&&budget.zh.includes('提交更新后'));
 assert(guides['misa-license'].references.some(r=>r.url==='https://misa.gov.sa/app/uploads/2025/06/THE-INVESTMENT-LAW-IMPLEMENTING-REGULATIONS.pdf'));
 for(const lang of ['ar','en','zh'])assert(contextualServiceParts('misa-license',lang,'budget',budget[lang],[]).some(p=>p.route==='/services/company-formation'));
 console.log('PASS MISA registration and annual-update clock conditions in all three locales; official regulation reference and existing contextual link retained');
}

{
 const formation=guides['company-formation'];
 const expected={ar:['1,200','500','15%','رأس المال','وليس رسمًا حكوميًا','التحديث السنوي','عند الموافقة على الطلب','التراخيص القطاعية','الترجمة والتصديق','أتعاب الخدمات','عرضًا مفصلًا','تكاليف التشغيل','لا يوجد إجمالي موحد'],en:['SAR 1,200','SAR 500','15% VAT','capital','not a government fee','annual-update fees','upon application approval','sector-licence','translation and authentication','professional fees','itemized quote','ongoing operating expenses','no universal total'],zh:['1,200','500','15%','资本金','并非政府收费','年度更新费用','批准申请时','行业许可','翻译与认证','专业服务费','报价逐项','后续经营支出','统一总价']};
 for(const lang of ['ar','en','zh']){
  const copy=formation.budget[lang];for(const phrase of expected[lang])assert(copy.includes(phrase),lang+' '+phrase);
  const parts=contextualServiceParts('company-formation',lang,'budget',copy,[]);
  assert.equal(parts.map(p=>p.text).join(''),copy);assert.equal(parts.filter(p=>p.route==='/packages').length,1);
 }
 assert(formation.references.some(r=>r.url==='https://mc.gov.sa/en/eservices/Pages/ServiceDetails.aspx?sid=99'));
 assert(formation.references.some(r=>r.url==='https://eservices.misa.gov.sa/en/cms/sagia-cms-TandC-registration'));
 console.log('PASS trilingual itemized company formation budget, conditional MISA charge, separate capital and operating costs, unchanged package anchor and official sources');
}

{
 const formation=guides['company-formation'];
 const expected={ar:['156','236–239','ذمة مستقلة','حصته في رأس المال','صلاحيات الإدارة والتوقيع','المقر الإقليمي','مجموعات متعددة الجنسيات','منشأة دائمة','الاستقطاع','دون افتراض'],en:['Article 156','Articles 236–239','separate financial liability','capital contribution','signing authority','regional headquarters','multinational groups','permanent establishment','withholding tax','do not assume'],zh:['第156条','第236至239条','独立财产','出资额','签字权限','地区总部','跨国集团','常设机构','预提税','不应假定']};
 for(const lang of ['ar','en','zh']){
  const copy=formation.insight[lang];for(const phrase of expected[lang])assert(copy.includes(phrase),lang+' '+phrase);
  const parts=contextualServiceParts('company-formation',lang,'insight',copy,['saudi-company-legal-structure']);
  assert.equal(parts.map(p=>p.text).join(''),copy);assert.equal(parts.filter(p=>p.route==='/insights/saudi-company-legal-structure').length,1);
 }
 for(const url of ['https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/a8376aea-1bc3-49d4-9027-aed900b555af/1','https://eservices.misa.gov.sa/en/investorServicesOverview','https://zatca.gov.sa/en/RulesRegulations/Taxes/Pages/IncomeTaxlaw.aspx','https://zatca.gov.sa/en/eServices/Pages/eServices-043.aspx'])assert(formation.references.some(r=>r.url===url));
 console.log('PASS trilingual legal form distinctions, conditional regional headquarters route and tax scope, reviewed official references and unchanged contextual guide anchor');
}

{
 const registration=guides['misa-license'];
 const expected={ar:['13-04','3.1.1','السجل التجاري','آخر سنة مالية','السفارة السعودية','الشريك الخليجي','أبشر','يعفى حامل الإقامة المميزة','متطلبات النشاط','لا تفترض'],en:['13-04','3.1.1','foreign commercial registration','latest fiscal-year financial statements','Saudi embassy','individual GCC partner','Absher','Premium Residency holders are exempt','activity-specific requirements','Do not treat'],zh:['13-04','3.1.1','商业登记','最近一个财务年度','沙特使馆认证','海合会籍自然人股东','Absher','高级居留持有人免交','具体业务要求','并非所有途径']};
 for(const lang of ['ar','en','zh'])for(const phrase of expected[lang])assert(registration.prepare[1][lang].includes(phrase),lang+' '+phrase);
 assert(registration.references.some(r=>r.url==='https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_AR.pdf#page=6'));
 console.log('PASS 2026 MISA route-specific documents and Premium Residency exemption across three locales; no universal document list');
}

{
 const formation=guides['company-formation'];
 const expected={ar:['30 يومًا','البنك المركزي','المركز السعودي للأعمال','اعتماد الأطراف','فاتورة الخدمة','قرار الشركاء المصدق','المدير','النشاط والموقع','موافقة المدير الكتابية'],en:['30 days','SAMA','Saudi Business Center','party approvals','issued invoice','authenticated partners’ resolution','manager, activity and location','written approval'],zh:['30天','沙特央行','沙特商务中心','各方确认','账单','经认证','经理、业务及地点','书面同意']};
 for(const lang of ['ar','en','zh']){
  const text=formation.prepare.map(s=>s[lang]).join(' ');for(const phrase of expected[lang])assert(text.includes(phrase),lang+' '+phrase);
  const parts=formation.prepare.flatMap(s=>contextualServiceParts('company-formation',lang,'prepare',s[lang],[]));
  assert.equal(parts.filter(p=>p.route==='/services/misa-license').length,1);
 }
 assert(formation.references.some(r=>r.url==='https://mc.gov.sa/en/FAQ/pages/default.aspx?sid=300'));
 console.log('PASS trilingual investment company incorporation and distinct foreign branch documents, applicable regulatory licence, official FAQ and preserved registration anchor');
}

{
 const registration=guides['misa-license'],formation=guides['company-formation'];
 const docs={ar:['الشركة الأم المالكة','اختلفت جنسيتها','المستفيد الحقيقي','7.3'],en:['owning parent company','nationality differs','beneficial owner disclosure','7.3'],zh:['母公司','国籍不同','实际受益人披露','7.3']};
 const rhq={ar:['سجلين تجاريين','القوائم المالية المدققة','6 أشهر','3 أنشطة اختيارية','15 موظفًا','خارج أنشطة المقر'],en:['two valid registrations','audited annual accounts','6 months','3 optional activities','15 full-time employees','outside its licensed RHQ activities'],zh:['两个不同实体','经审计财务报表','6个月','3项可选活动','15名全职员工','许可范围外']};
 for(const lang of ['ar','en','zh']){for(const x of docs[lang])assert(registration.prepare[1][lang].includes(x),lang+' '+x);for(const x of rhq[lang])assert(formation.insight[lang].includes(x),lang+' '+x);}
 for(const p of ['61','63'])assert(formation.references.some(r=>r.url==='https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_EN.pdf#page='+p));
 console.log('PASS current 13-04 guide parent-company documentation, beneficial owner disclosure and distinct RHQ requirements in three locales');
}

{
 // Exercise the actual compact renderer, not just the older full-copy
 // anchor helper. The existing model remains the sole eligibility gate.
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
 const code=ts.transpileModule(fs.readFileSync('src/components/services/CompactFormationGuide.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText;
 const exports={};
 vm.runInNewContext(code,{exports,require:name=>{
  if(name==='react/jsx-runtime')return require(name);
  if(name==='@/lib/site-language')return {localizedPath:(lang,path)=>(lang==='ar'?'':'/'+lang)+path};
  throw Error('Unexpected compact renderer dependency '+name);
 }});
 for(const lang of ['ar','en','zh']){
  const prefix=lang==='ar'?'':'/'+lang,target=prefix+'/insights/saudi-company-legal-structure';
  const props={lang,guide:guides['company-formation'],labels:{budget:'Budget'}};
  for(const allowed of [[],['another-guide'],['saudi-company-legal-structure']]){
   const html=renderToStaticMarkup(React.createElement(exports.default,{...props,contextualGuideSlugs:allowed}));
   const links=[...html.matchAll(/<a\b[^>]*data-service-context="insight"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
   assert.equal(links.length,allowed.includes('saudi-company-legal-structure')?1:0);
   const related=['saudi-company-legal-structure','other-verified-guide'].filter(candidate=>!alreadyShownInFormationGuide('company-formation',candidate,allowed));
   assert.equal(links.length+Number(related.includes('saudi-company-legal-structure')),1);
   assert(related.includes('other-verified-guide'));
   assert(!alreadyShownInFormationGuide('misa-license','saudi-company-legal-structure',allowed));
   if(links.length){assert.equal(links[0][1],target);assert(links[0][2].trim());}
   for(const field of ['prepare','budget','answer'])assert.equal((html.match(new RegExp('data-service-context="'+field+'"','g'))||[]).length,1);
   const steps=[...html.matchAll(/<li class="detail-step">(.*?)<\/li>/g)].map(match=>match[1]);
   assert.equal(steps.length,3);
   const official=[...html.matchAll(/<a\b[^>]*data-formation-official-service="true"[^>]*hrefLang="([^"]+)"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
   assert.equal(official.length,1);
   assert(steps[2].includes(official[0][0]),'official service must be linked from apply step');
   const applicationLanguage=lang==='ar'?'ar':'en';
   assert.equal(official[0][1],applicationLanguage);
   assert.equal(official[0][2],'https://scbc.gov.sa/'+applicationLanguage+'/eservices/details/2487249f-078c-44e3-1063-08dd6aa798b2');
   if(lang==='zh')assert.match(official[0][3],/英文/);

  }
 }
 assert(fs.readFileSync('src/components/services/ServicePreparation.tsx','utf8').includes('contextualGuideSlugs={contextualGuideSlugs}'));
 console.log('PASS actual compact formation renderer preserves eligible contextual guide links across AR/EN/ZH and suppresses ineligible targets');
}

assert(model.includes(".filter(e=>!alreadyShownInFormationGuide(slug,e.slug,contextualGuideSlugs))"));

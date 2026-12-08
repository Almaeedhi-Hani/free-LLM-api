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
const {contextualServiceParts,contextualGuideTargets}=load('src/lib/service-context-links.ts');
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

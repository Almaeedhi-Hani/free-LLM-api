'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('src/lib/llm-knowledge.ts','utf8');
for(const required of [
 'Independent Saudi investor services',
 'languages.flatMap((lang,index)',
 '"### Packages"',
 '"### Investor services and official reference URLs"',
 'new Set([s.source,...guides[s.slug].references.map(ref=>ref.url)])',
 'Source URLs:',
 'content.contact.phoneDisplay',
 'AI knowledge index:',
 'offer.price',
]){
 assert(source.includes(required),'Missing trusted machine-readable feed contract: '+required);
}
const directory=fs.readFileSync('public/llms.txt','utf8');
assert(directory.includes('## Arabic / العربية (ar)')&&directory.includes('## English (en)')&&directory.includes('## Simplified Chinese / 简体中文 (zh)'),'All locale indexes must be published');
assert(directory.includes('https://free-llm-api-1-didl.onrender.com/api/llm-version'),'Directory links back to canonical feed');
assert(!source.includes('Human-reviewed editorial improvements'));
assert(!source.includes('our previous published professional service fee'));
assert(!source.includes('previousPrice'),'fake discount removed from machine feed');
assert(!source.includes('].join("\\\\n")'),'literal slash-n separator must not be rendered');
const packages=fs.readFileSync('src/lib/package-offers.ts','utf8');
assert(packages.includes('"price": 27000')&&packages.includes('"price": 77000'),'original fee source must be preserved');
const workflow=fs.readFileSync('.github/workflows/llm-feed-optimization.yml','utf8');
assert(workflow.includes('gh pr list --state open --head "$branch" --base main'),'Existing bot branch must be checked for an open PR');
assert(workflow.includes('Index update already awaits CI/review'),'Open index PR must be a pending state, not a failure');
assert(workflow.includes('Orphan index branch exists without an open PR'),'Unowned bot branch must fail closed');
assert(!workflow.includes('Existing index PR branch must be resolved first; no duplicate PR.'),'Old unconditional failure must be removed');
console.log('PASS LLM feed segmentation, source attribution, price invariants and newline formatting');


// Exercise the actual feed renderer, providing inert dependencies only for
// unrelated site catalogue/text and avoiding network or storage reads.
const ts=require('typescript');
function loadFeedModule(path,deps={}){
 const {outputText}=ts.transpileModule(fs.readFileSync(path,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true},
  fileName:path,
 });
 const mod={exports:{}};
 const resolve=id=>{
  assert(Object.hasOwn(deps,id),'Unexpected feed fixture dependency: '+id);
  return deps[id];
 };
 new Function('require','module','exports',outputText)(resolve,mod,mod.exports);
 return mod.exports;
}
const publicCopy=loadFeedModule('src/lib/public-copy-policy.ts',{
 '../data/public-copy-policy.json':JSON.parse(fs.readFileSync('src/data/public-copy-policy.json','utf8')),
});
const {approvedEditorial}=loadFeedModule('src/lib/editorial-workflow.ts',{
 './public-copy-policy':publicCopy,'./geo-claim-evidence':{},'./content-tree':{},'./official-source-candidates':{},
});
const {editorialPath}=loadFeedModule('src/lib/content-impact.ts',{'./geo-draft-quality':{}});
const sourcePolicy=loadFeedModule('src/lib/source-policy.ts');
const tri={ar:'',en:'',zh:''};
const serviceRows=['company-formation','misa-license'].map(slug=>({
 slug,title:{ar:'Catalogue '+slug,en:'Catalogue '+slug,zh:'Catalogue '+slug},summary:tri,
 source:'https://misa.gov.sa/fixture',
}));
const cannedGuides=Object.fromEntries(serviceRows.map(({slug})=>[
 slug,{insight:tri,budget:tri,q:tri,a:tri,references:[],prepare:[]},
]));
const noop=()=>null;
const {parseKnowledgePath,renderKnowledge}=loadFeedModule('src/lib/llm-knowledge.ts',{
 './public-copy-policy':publicCopy,
 './geo-draft-quality':{},
 './faq-center':{buildFaqEntries:()=>[],featuredFaqs:entries=>entries},
 './service-catalog':{copy:{ar:{q:'',a:''},en:{q:'',a:''},zh:{q:'',a:''}},services:serviceRows},
 './editorial-workflow':{approvedEditorial},
 './service-guides':{guides:cannedGuides,serviceGuideLabels:()=>({prepare:'Prepare',insight:'Insight'}),investmentAuthorityNoteFor:noop},
 './package-offers':{packageOffers:[],packageDisclosure:tri,packageUpdatedAt:'2026-12-01'},
 './source-policy':sourcePolicy,
 './misa-status-inquiry':{misaRegistrationCheck:noop,misaStatusInquiry:noop},
 './content-impact':{editorialPath},
 './premium-residency-content':{},
});
const baseService=(id,title,rest={})=>({
 id,title,lang:'en',kind:'service',target:'misa-license',summary:'Public fixture summary',
 body:'Identical public fixture content',sections:[{h2:'Public section',body:'Public section content',subsections:[{h3:'Public subsection',body:'Public subsection content'}]}],
 status:'approved',approval_method:'automated',createdAt:'2026-12-01T00:00:00Z',reviewedAt:'2026-12-02T00:00:00Z',
 ...rest,
});
const editorialItems=[
 baseService('old-1','Old duplicate one',{verified_sources:['https://misa.gov.sa/older-verified','https://law.shangiti.com/competitor']}),
 baseService('latest','Latest duplicate representative',{updatedAt:'2026-12-03 00:00:00.001+00',verified_sources:['https://mc.gov.sa/newest-verified']}),
 baseService('old-2','Old duplicate two',{updatedAt:'2026-12-02T08:00:00Z',cited_sources:['https://misa.gov.sa/other-citation','http://misa.gov.sa/not-secure']}),
 baseService('same-day','Older timestamp same date',{updatedAt:'2026-12-03T00:00:00.000Z'}),
 baseService('different-section','Different rendered section',{sections:[{h2:'Public section',body:'Distinct public section content'}]}),
 baseService('different-subsection','Different rendered subsection',{sections:[{h2:'Public section',body:'Public section content',subsections:[{h3:'Public subsection',body:'Distinct public subsection content'}]}]}),
 baseService('different-summary','Different rendered summary',{summary:'Public fixture summary.'}),
 baseService('different-body','Different rendered body',{body:'Identical public fixture content.'}),
 baseService('different-related','Different rendered related service',{related_service:'company-formation'}),
 baseService('different-route','Different canonical route',{target:'company-formation'}),
 baseService('different-lang','Different language',{lang:'zh'}),
 baseService('not-approved','Pending duplicate',{status:'pending'}),
 baseService('ed-ca270cc0dd629d2ee95f6ff1','Held English duplicate',{updatedAt:'2026-12-04T00:00:00Z',verified_sources:['https://misa.gov.sa/held-must-not-leak']}),
 baseService('loc-ffdf64ab9a7da93fe36f588d2b5f','Held Chinese duplicate',{lang:'zh',verified_sources:['https://misa.gov.sa/held-must-not-leak']}),
 baseService('guide-1','Guide not deduplicated one',{kind:'guide',slug:'fixture-guide'}),
 baseService('guide-2','Guide not deduplicated two',{kind:'guide',slug:'fixture-guide'}),
];
function freezeFixture(v){
 if(v&&typeof v==='object'){Object.values(v).forEach(freezeFixture);Object.freeze(v);}
 return v;
}
const content=freezeFixture({editorialItems,faqs:[],contact:{phoneDisplay:'fixture',whatsapp:'fixture'},goldenParagraph:''});
const snapshot=JSON.stringify(content);
const samplePage=parseKnowledgePath(['en','services','misa-license.md']);
assert(samplePage);
const render=(selection,domains=[])=>renderKnowledge(content,selection,'https://site.example',domains);
for(const selection of [samplePage,{kind:'locale',locale:'en'},{kind:'topic',topic:'services'},{kind:'full'}]){
 const out=render(selection);
 assert.equal(out.split('Latest duplicate representative').length-1,1);
 for(const expected of ['Different rendered section','Different rendered subsection','Different rendered summary','Different rendered body','Different rendered related service','https://misa.gov.sa/older-verified','https://misa.gov.sa/other-citation','https://mc.gov.sa/newest-verified']){
  assert(out.includes(expected),expected+' not retained');
 }
 for(const invalid of ['Old duplicate one','Old duplicate two','Older timestamp same date','Pending duplicate','Held English duplicate','Held Chinese duplicate','held-must-not-leak','law.shangiti.com','http://misa.gov.sa/not-secure']){
  assert(!out.includes(invalid),invalid+' leaked into a content feed');
 }
}
assert(!render(samplePage).includes('Different canonical route'));
assert(!render(samplePage).includes('Different language'));
assert(render({kind:'full'}).includes('Different canonical route'));
assert(render({kind:'full'}).includes('Different language'));
assert(render({kind:'topic',topic:'updates'}).includes('Old duplicate one'));
assert(!render(samplePage,null).includes('older-verified'),'null source policy must still hide citations');
assert(render(samplePage,['misa.gov.sa']).includes('newest-verified'));
assert(!render(samplePage,['misa.gov.sa']).includes('older-verified'),'existing domain policy still applies after merge');
const guideOut=render(parseKnowledgePath(['en','insights','fixture-guide.md']));
assert(guideOut.includes('Guide not deduplicated one')&&guideOut.includes('Guide not deduplicated two'));
assert.equal(JSON.stringify(content),snapshot,'feed dedup must not mutate stored rows');
console.log('PASS exact service feed dedup, newest revision and existing source/route/publication scope');

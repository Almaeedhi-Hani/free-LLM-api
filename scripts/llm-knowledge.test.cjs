'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {parseKnowledgePath,renderKnowledge}=require('../.llm-knowledge-test-build/lib/llm-knowledge.js');
const c={editorialItems:[],faqs:[{q:'What is a public question?',a:'Public response'},{q:'STORAGE_TEST_PRIVATE',a:'Never public'}],goldenParagraph:'Public intro',keywords:['SECRET_INTERNAL_KEYWORD'],drafts:[{q:'Private draft',a:'Never public'}],contact:{phoneDisplay:'Public phone',whatsapp:'https://wa.me/123'},updatedAt:'2026-11-26T00:00:00Z'};
const site='https://free-llm-api-1-didl.onrender.com';
assert.equal(parseKnowledgePath(['en','services','company-formation.md']).page,'/services/company-formation');
for(const p of [['admin.txt'],['en','services','private.md'],['en','insights','../admin.md'],['en','insights','foo.md','extra']])assert.equal(parseKnowledgePath(p),null);
const full=renderKnowledge(c,{kind:'full'},site,[]),en=renderKnowledge(c,{kind:'locale',locale:'en'},site,[]);
assert(en.length<full.length);assert(!en.includes('## Language: zh'));assert(!full.includes('SECRET_INTERNAL_KEYWORD'));assert(!full.includes('Never public'));
const item={id:'ed-fixture-12345',kind:'guide',lang:'en',target:'fixture-guide',slug:'fixture-guide',title:'Published fixture',summary:'Public summary',body:'Public content',sections:[{h2:'Published heading',body:'Published section'}],status:'approved',risk_level:'low',approval_method:'automated',reviewedAt:'2026-11-25T20:00:00Z',evidence_ids:[],evidence_refs:[]};
const next={...c,editorialItems:[item,{...item,id:'ed-private',slug:'private-draft',target:'private-draft',status:'pending',title:'Private draft'}]};
assert(renderKnowledge(next,{kind:'index'},site,[]).includes('/llms/en/insights/fixture-guide.md'));
assert(!renderKnowledge(next,{kind:'index'},site,[]).includes('private-draft'));
assert(renderKnowledge(next,{kind:'full'},site,[]).includes('Published section'));
assert(renderKnowledge(next,{kind:'page',locale:'en',page:'/insights/fixture-guide'},site,[]).includes('Published section'));
assert.equal(renderKnowledge(c,{kind:'page',locale:'en',page:'/insights/fixture-guide'},site,[]),null);
const m=require('../.llm-knowledge-test-build/lib/llm-knowledge-metrics.js');
assert.equal(m.botFamily('Mozilla GPTBot/1.0'),'OpenAI');assert.equal(m.botFamily('Mozilla/5.0'),null);m.recordFeed('/llms/en.txt','Mozilla',200,10,5);m.recordFeed('/llms/en.txt','GPTBot',304,0,2);m.recordAiReferral();
const stats=m.knowledgeMetrics();assert.equal(stats.requests,2);assert.equal(stats.botRequests,1);assert.equal(stats.bodyBytes,10);assert.equal(stats.aiReferrals,1);
assert(!JSON.stringify(stats).includes('Mozilla'));
assert.equal(renderKnowledge({...c,updatedAt:'2026-12-01T00:00:00Z'},{kind:'full'},site,[]),full,'internal store revision must not invalidate public ETag');
console.log('PASS scoped knowledge, approved-only deletion, full sections, privacy-minimized metrics');

const localized={...c,faqs:[{q:'English question?',a:'English answer',lang:'en'},{q:'هل توجد خدمة؟',a:'نعم توجد خدمة.',lang:'ar'},{q:'Wrong language question?',a:'Wrong language answer',lang:'ar'}]};
const arHome=renderKnowledge(localized,{kind:'page',locale:'ar',page:'/'},site,[]),enHome=renderKnowledge(localized,{kind:'page',locale:'en',page:'/'},site,[]);
assert(arHome.includes('هل توجد خدمة؟')&&!arHome.includes('English question?'));assert(enHome.includes('English question?')&&!enHome.includes('هل توجد خدمة؟')&&!enHome.includes('Wrong language question?'));

const leaked={...next,goldenParagraph:'نُشر هذا المحتوى آليًا، وقد لا تكون مصادره متحققة استقلاليًا.',editorialItems:[item,{...item,id:'ed-leak',title:'Leaked fixture',target:'leaked-fixture',slug:'leaked-fixture',body:'Automatically published; references may not be independently verified.'}],faqs:[...c.faqs,{q:'What is a leaked question?',a:'Automatically published; references may not be independently verified.',lang:'en'}]};
for(const sel of [{kind:'full'},{kind:'index'},{kind:'locale',locale:'en'},{kind:'topic',topic:'faq'},{kind:'page',locale:'en',page:'/insights/fixture-guide'}]){const out=renderKnowledge(leaked,sel,site,[]);assert(out);for(const marker of ['Publication method:','Source status:','not independently verified','Automatically published','Leaked fixture','leaked-fixture','leaked question','نُشر هذا المحتوى'])assert(!out.includes(marker),marker);}
assert.equal(renderKnowledge(leaked,{kind:'page',locale:'en',page:'/insights/leaked-fixture'},site,[]),null);
console.log('PASS knowledge export contains no publishing boilerplate or leaked dynamic copy');

const {violations}=require('./check-public-copy.cjs');
assert(violations('نُشر هذا المحتوى آليًا، وقد لا تكون مصادره متحققة استقلاليًا.').length);
assert(violations('Publication method: automated').length);
assert(!violations('The company requires an authorised signatory.').length);
assert(!violations(renderKnowledge(leaked,{kind:'full'},site,[])).length);

assert(!violations(renderKnowledge(next,{kind:'full'},site,[])).length,'All static knowledge and published fixture text pass the expanded public notice policy');

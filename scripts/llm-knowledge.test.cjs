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

const {buildFaqEntries}=require('../.llm-knowledge-test-build/lib/faq-center.js');
const {faqAnchor}=require('../.llm-knowledge-test-build/lib/publication-anchors.js');
for(const [lang,q,raw,expected,control] of [
 ['zh','在沙特阿拉伯注册外国投资公司到MISA的步骤是什么？','外国投资者首先需向投资部（MISA）提交公司名称预留申请。获批后，准备详细的商业计划书，取得商务部颁发的商业登记证，并在必要时获取当地赞助商。随后将注册申请提交给MISA，包括公司章程、股东信息及资本证明。整个过程通常需要4–6周。','投资部登记路径因业务和投资者身份而异。公司设立和行业审批是独立环节。','具体要求因情况而异。'],
 ['en','What are the steps to register a foreign investment company with MISA in Saudi Arabia?','Foreign investors must first submit a company name reservation request to the Ministry of Investment (MISA). After approval, obtain a commercial registration certificate. Next, file the registration application with MISA. The entire process typically takes 4–6 weeks.','The MISA pathway depends on your activity and investor profile. Incorporation and sector approvals are separate.','Requirements depend on your activity.'],
]){
 const rows=[{q,a:raw,lang},{q,a:raw,lang},{q,a:raw+' Check again.',lang},{q:lang==='zh'?'投资前需要考虑什么？':'What should investors consider first?',a:control,lang}];
 const entries=buildFaqEntries(rows,lang);
 assert.equal(entries.length,3,'dedup only identical stored sources'); assert.equal(entries[0].q,q);
 assert.equal(entries[0].id,faqAnchor(q));assert.equal(entries[1].id,faqAnchor(q)+'-variant-2');
 assert.equal(entries[0].topic,'registration');assert.equal(entries[0].a,expected);assert.equal(entries[2].a,control);
 assert.equal(rows[0].a,raw,'stored source stays untouched');
 for(const sel of [{kind:'full'},{kind:'locale',locale:lang},{kind:'topic',locale:lang,topic:'faq'},{kind:'page',locale:lang,page:'/faq'},{kind:'page',locale:lang,page:'/'}]){
  const out=renderKnowledge({...c,faqs:rows},sel,site,[]);
  assert(out.includes('Q: '+q+'\nA: '+expected),'same projected FAQ answer for '+lang+'/'+sel.kind);
  assert(!out.includes('4–6'), 'no stale duration in the projected FAQ fixture');
  assert(out.includes('/faq#'+faqAnchor(q)), 'stable public FAQ anchor');
 }
}
console.log('PASS existing EN/ZH high-risk FAQ parity across HTML data and Markdown feeds; stable anchors and safe controls');

const heldEn={...item,id:'ed-ca270cc0dd629d2ee95f6ff1',lang:'en',kind:'service',target:'misa-license',title:'Held English marker',summary:'Held English summary',body:'Held English body'};
const heldZh={...item,id:'loc-ffdf64ab9a7da93fe36f588d2b5f',lang:'zh',kind:'service',target:'misa-license',title:'Held Chinese marker',summary:'Held Chinese summary',body:'Held Chinese body'};
const controls=['ar','en','zh'].map(lang=>({...heldEn,id:'control-'+lang,lang,title:'Unrelated service '+lang,summary:'Unrelated summary '+lang,body:'Unrelated body '+lang}));
const original={...c,editorialItems:[heldEn,heldZh,...controls]};
const snapshot=JSON.stringify(original);
for(const sel of [
 {kind:'index'},{kind:'full'},
 {kind:'topic',topic:'services'},{kind:'topic',topic:'updates'},
 ...['ar','en','zh'].flatMap(locale=>[{kind:'locale',locale},{kind:'page',locale,page:'/services/misa-license'}]),
]){
 const redacted=renderKnowledge(original,sel,site,[]);
 const clean=renderKnowledge({...original,editorialItems:controls},sel,site,[]);
 assert.equal(redacted,clean,'exact record hold only: '+JSON.stringify(sel));
}
assert.equal(JSON.stringify(original),snapshot,'feed projection must not modify stored input');
assert(renderKnowledge(original,{kind:'page',locale:'en',page:'/services/misa-license'},site,[]).includes('Unrelated body en'));
assert(renderKnowledge(original,{kind:'page',locale:'zh',page:'/services/misa-license'},site,[]).includes('Unrelated body zh'));
console.log('PASS exact bilingual registration feed hold across URL, locale, topic and full output');

const formationQuestions=["How can foreign investors set up a company in Saudi Arabia?","What are the basic steps to establish a foreign company in Saudi Arabia?","What are the main steps foreign investors need to take to set up a company in Saudi Arabia?"];
const bankIntent='Can I open a bank account before setting up a company?';
const bankRows=[...formationQuestions,bankIntent].map(q=>({q,a:'A bank reviews the file based on the business and account type.',lang:'en'}));
const bankEntries=buildFaqEntries(bankRows,'en');
assert.deepEqual(bankEntries.map(e=>e.topic),['formation','formation','formation','banking']);
assert.deepEqual(bankEntries.map(e=>e.q),bankRows.map(r=>r.q));
assert.deepEqual(bankEntries.map(e=>e.id),bankRows.map(r=>faqAnchor(r.q)));

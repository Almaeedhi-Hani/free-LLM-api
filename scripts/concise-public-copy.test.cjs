'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const source=fs.readFileSync('src/lib/concise-public-text.ts','utf8');
const mod={exports:{}};
new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod.exports);
const {concisePublicText,conciseFaqAnswer,consultationPath}=mod.exports;
assert.equal(concisePublicText('تختلف الشروط بحسب النشاط.','ar'),'تختلف الشروط بحسب النشاط.');
assert.equal(concisePublicText('Requirements depend on your activity.','en'),'Requirements depend on your activity.');
assert.equal(concisePublicText('具体要求因情况而异。','zh'),'具体要求因情况而异。');
const legacy='Get an investment license from SAGIA first. Then apply for a commercial registration.';
assert.match(conciseFaqAnswer('How do I establish a foreign company?',legacy,'en'),/register with MISA first/);
assert.doesNotMatch(conciseFaqAnswer('How do I establish a foreign company?',legacy,'en'),/SAGIA|investment license/);
assert.match(conciseFaqAnswer('هل يشترط حضور المستثمر الأجنبي لفتح الحساب؟','تشترط معظم البنوك حضور المفوض.','ar'),/سياسة البنك/);
assert.match(conciseFaqAnswer('ما المستندات لتأسيس شركة؟','الحصول على رخصة الاستثمار من الهيئة العامة للاستثمار شرط للتأسيس.','ar'),/عقد التأسيس/);
assert.match(conciseFaqAnswer('How do I renew a Saudi investment license?','Get an investment license from SAGIA first.','en'),/annual-update/);
assert.match(conciseFaqAnswer('What should I do after MISA application rejection?','Contact SAGIA immediately.','en'),/authority’s note/);
const longBank='Opening is guaranteed. '+('Additional information is shown in the original article. '.repeat(5))+'Approval depends on the bank.';
assert.match(conciseFaqAnswer('Can I open a bank account?',longBank,'en'),/approval is not guaranteed/);
const longNoCondition='Prepare your company profile. '+('The available supporting background information goes into more detail about the subject. '.repeat(5));
assert.match(concisePublicText(longNoCondition,'en'),/^Prepare your company profile\./);
for(const [lang,path] of Object.entries(consultationPath)) assert.equal(path,(lang==='ar'?'/':'/'+lang)+'#contact');
for(const file of ['src/app/faq/page.tsx','src/components/FaqExplorer.tsx']){
 const text=fs.readFileSync(file,'utf8');
 assert(text.includes('conciseFaqAnswer(e.q,e.a,lang)'),'FAQ view and structured answers share the formatter: '+file);
}
console.log('PASS concise AR/EN/ZH paragraphs, safety-critical caveats, FAQ parity and consultation paths');

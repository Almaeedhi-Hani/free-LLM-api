'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const source=fs.readFileSync('src/lib/concise-public-text.ts','utf8');
const mod={exports:{}};
new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod.exports);
const {concisePublicText,conciseFaqAnswer,conciseGuideSection,conciseInsightText,consultationPath}=mod.exports;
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
const registrationCases=[
 ['What are the required steps for a foreign investor to register with MISA in Saudi Arabia?',
  'Foreign investors must first submit a business plan and proof of capital to the Ministry of Investment (MISA).',
  'Choose the activity and investor profile, then apply through MISA. Incorporation and any sector approvals follow separately.'],
 ['What are the conditions for registering a foreign investor in Saudi Arabia?',
  'A foreign investor must register an investment in Saudi Arabia if they own a company or wish to open a bank account.',
  'Investment registration comes before investing when applicable. Securities governed by the Capital Market Law are excluded.'],
];
for(const [question,old,expected] of registrationCases){
 const storedTail=' Additional paragraphs describe the application and give more historical context about the process.';
 assert.equal(conciseFaqAnswer(question,old+storedTail,'en'),expected,'exercise a legacy stored answer longer than its visible excerpt');
 assert.equal(conciseFaqAnswer(question,old,'en'),expected);
 assert.equal(conciseFaqAnswer(question,old.replaceAll(' ','  '),'en'),expected);
 assert.equal(conciseFaqAnswer(question,'Confirm your route with MISA.','en'),'Confirm your route with MISA.','do not override a newer answer');
 assert.equal(conciseFaqAnswer(question+' Additional context',old,'en'),old,'do not change unrelated questions');
}
const arabicAuditCases=[
 ['ما هي خطوات تسجيل MISA للمستثمر الأجنبي في السعودية؟',
  'لتسجيل MISA، يجب على المستثمر تقديم طلب عبر منصة وزارة الاستثمار، مع إرفاق المستندات المطلوبة مثل خطة العمل، شهادة التأسيس، وبيانات الهوية.',/صفة المستثمر/],
 ['ما هي أهم أسباب رفض طلبات وزارة الاستثمار وكيف يمكن تجنبها؟',
  'تُرفض طلبات وزارة الاستثمار غالبًا بسبب نقص الوثائق المطلوبة، عدم التوافق مع معايير الاستثمار، أو عدم استيفاء شروط الكفاءة المالية.',/ملاحظة الجهة/],
 ['ما هي شروط تسجيل المستثمر الأجنبي في السعودية؟',
  'المستثمر الأجنبي يحتاج إلى تسجيل استثماري في السعودية إذا كان يملك شركة أو يرغب في فتح حساب بنكي.',/الأوراق المالية.*مستثناة/],
];
for(const [question,lead,expected] of arabicAuditCases){
 assert.match(conciseFaqAnswer(question,lead+' اختبار وجود فقرة تالية في النسخة الأصلية.','ar'),expected);
 assert.equal(conciseFaqAnswer(question,'تحقّق من مسار التسجيل لدى الوزارة.','ar'),'تحقّق من مسار التسجيل لدى الوزارة.');
}
assert.match(conciseFaqAnswer("ما هو المسار المطلوب للمستثمر الأجنبي للحصول على رخصة MISA في السعودية؟","يجب على المستثمرين الأجانب أولاً تقديم خطة عمل وبيانات مالية إلى وزارة الاستثمار (MISA). تفاصيل إضافية.",'ar'),/صفة المستثمر/);
assert.match(conciseFaqAnswer("ما هي الخطوات المطلوبة لتسجيل مستثمر أجنبي لدى هيئة الاستثمار (ميسا) في المملكة العربية السعودية؟","يجب على المستثمرين الأجانب أولاً تقديم خطة عمل وإثبات رأس المال إلى هيئة الاستثمار (ميسا). تفاصيل إضافية.",'ar'),/صفة المستثمر/);
assert.match(conciseFaqAnswer("ما هي الخطوات والمتطلبات لتسجيل شركة للمستثمرين الأجانب بموجب ترخيص هيئة الاستثمار (MISA) في المملكة العربية السعودية؟","يجب على المستثمرين الأجانب الراغبين في تأسيس شركة في المملكة العربية السعودية التقدم أولاً بطلب للحصول على ترخيص هيئة الاستثمار (MISA). تفاصيل إضافية.",'ar'),/المركز السعودي للأعمال/);
assert.match(conciseFaqAnswer("ما هي التكاليف المتوقعة لتأسيس شركة في السعودية؟",'SAGIA legacy answer.','ar'),/الأتعاب المهنية منفصلة/);
assert.equal(conciseFaqAnswer("ما هي التكاليف المتوقعة لتأسيس شركة في السعودية؟",'اطلب تفصيل الرسوم بحسب النشاط.','ar'),'اطلب تفصيل الرسوم بحسب النشاط.');
assert.match(conciseFaqAnswer("ما هي التكاليف الفعلية لتأسيس شركة أجنبية في السعودية؟",'SAGIA legacy answer.','ar'),/الأتعاب المهنية منفصلة/);
assert.equal(conciseFaqAnswer("ما هي التكاليف الفعلية لتأسيس شركة أجنبية في السعودية؟",'اطلب تفصيل الرسوم بحسب النشاط.','ar'),'اطلب تفصيل الرسوم بحسب النشاط.');
assert.match(conciseFaqAnswer("ما هي التكاليف النموذجية المرتبطة بتأسيس شركة في المملكة العربية السعودية للمستثمر الأجنبي؟",'SAGIA legacy answer.','ar'),/الأتعاب المهنية منفصلة/);
assert.equal(conciseFaqAnswer("ما هي التكاليف النموذجية المرتبطة بتأسيس شركة في المملكة العربية السعودية للمستثمر الأجنبي؟",'اطلب تفصيل الرسوم بحسب النشاط.','ar'),'اطلب تفصيل الرسوم بحسب النشاط.');
const longBank='Opening is guaranteed. '+('Additional information is shown in the original article. '.repeat(5))+'Approval depends on the bank.';
assert.match(conciseFaqAnswer('Can I open a bank account?',longBank,'en'),/approval is not guaranteed/);
const longNoCondition='Prepare your company profile. '+('The available supporting background information goes into more detail about the subject. '.repeat(5));
assert.match(concisePublicText(longNoCondition,'en'),/^Prepare your company profile\./);
for(const [lang,path] of Object.entries(consultationPath)) assert.equal(path,(lang==='ar'?'/':'/'+lang)+'#contact');
const faqCenter=fs.readFileSync('src/lib/faq-center.ts','utf8');
assert(faqCenter.includes('a:conciseFaqAnswer(f.q,f.a,lang)'),'project FAQ answers before serialization');
assert(fs.readFileSync('src/app/faq/page.tsx','utf8').includes("'@type':'Answer',text:e.a"),'FAQ schema consumes the projected answer');
assert(fs.readFileSync('src/components/FaqExplorer.tsx','utf8').includes('data-faq-answer>{e.a}'),'FAQ view consumes the same projected answer');
assert.match(conciseInsightText('Start your application at SAGIA.','Saudi foreign investor company documents','', 'en'),/constitutional documents/);
const insight=fs.readFileSync('src/app/insights/[slug]/page.tsx','utf8');
assert(insight.indexOf('data-insight-brief') < insight.indexOf('data-insight-consult'));
assert(insight.indexOf('data-insight-consult') < insight.indexOf('data-insight-details'));
assert(insight.includes('fullGuide?<details data-insight-details><summary>'));
assert(!insight.includes('<ContextualFaq'));
const docsTitle='Guide to incorporation documents for foreign investors';
const docsSection={h2:'Document categories to prepare',body:'Maintain a working checklist organized by corporate identity, investor identity, financial records, authority to sign, and activity-specific materials. Track which documents are available and which still require preparation.',subsections:[
 {h3:'Foreign corporate applicants',body:'The Ministry of Investment FAQ lists an authenticated foreign commercial registration and financial statements for the last financial year for the foreign company applying for registration, together with activity-specific requirements. Premium Residency holders are exempt from the commercial registration and financial statements in the stated requirements.'},
 {h3:'Investor and signatory information',body:'For practical preparation, organize identity information and authority to sign alongside the corporate records. Use consistent names and ownership details throughout the working file.'},
]};
const snapshot=JSON.stringify(docsSection);
const collapsed=conciseGuideSection(docsSection,docsTitle,'en');
assert.equal(conciseInsightText(docsSection.body,docsTitle,docsSection.h2,'en'),collapsed.subsections[0].body);
assert.equal(collapsed.body,'');assert.match(collapsed.subsections[1].body,/authority to sign/);
assert.equal(JSON.stringify(docsSection),snapshot);
for(const [lang,head,body1,body2] of [
 ['ar','التأسيس','اختر النشاط المناسب.','حدّد الممثل.'],
 ['en','Company formation','Choose an entity.','Confirm the signatory.'],
 ['zh','设立公司','确认公司形式。','确认签署人。'],
]){
 const unique=conciseGuideSection({h2:head,body:body1,subsections:[{h3:head,body:body2}]},head,lang);
 assert.equal(unique.body,body1);assert.equal(unique.subsections[0].body,body2);
 const repeated=conciseGuideSection({h2:head,body:body1,subsections:[{h3:head,body:body1}]},head,lang);
 assert.equal(repeated.body,'');assert.equal(repeated.subsections[0].body,body1);
}
assert.equal(conciseGuideSection({h2:'Heading',body:'Standalone paragraph.'},docsTitle,'en').body,'Standalone paragraph.');
assert(insight.includes('section.body&&<p>{section.body}</p>'));
console.log('PASS concise AR/EN/ZH paragraphs, safety-critical caveats, FAQ parity and consultation paths');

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
assert.match(conciseFaqAnswer('How do I renew a Saudi investment license?','Get an investment license from SAGIA first.','en'),/annual update.*existing registrations/);
assert.match(conciseFaqAnswer('What should I do after MISA application rejection?','Contact SAGIA immediately.','en'),/authority’s note/);
const registrationCases=[
 ['What are the required steps for a foreign investor to register with MISA in Saudi Arabia?',
  'Foreign investors must first submit a business plan and proof of capital to the Ministry of Investment (MISA).',
  'The MISA pathway depends on your activity and investor profile. Incorporation and sector approvals are separate.'],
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

// Exact public legacy fixtures from each locale; no DB access required.
for(const [lang,question,legacy,expected] of [
  [
    "en",
    "What are the steps to obtain a MISA investment license in Saudi Arabia?",
    "Apply for investment registration through the Ministry of Investment’s online portal. The required documents depend on your registration type and activity.",
    "Incorporation and sector approvals are separate"
  ],
  [
    "ar",
    "ما هي الخطوات المطلوبة لتسجيل شركة في منصة MISA؟",
    "قدّم طلب التسجيل الاستثماري إلكترونيًا عبر منصة وزارة الاستثمار. اختر النشاط، واطّلع على قائمة المستندات التي تظهر عند تقديم الطلب حسب نوع التسجيل والنشاط.",
    "تأسيس الشركة والتراخيص إجراءات مستقلة"
  ],
  [
    "zh",
    "沙特MISA投资登记需要哪些文件和流程？",
    "通过沙特投资部官方渠道提交投资登记申请。所需文件随登记类别和经营活动而变化，请以申请页面列出的材料和办理信息为准。",
    "材料审查"
  ],
  [
    "en",
    "What are the steps to renew a MISA license in Saudi Arabia?",
    "Use the Ministry of Investment’s Annual Registration Update service to review and update your registered company details.",
    "annual update applies to existing registrations"
  ],
  [
    "ar",
    "ما هي الخطوات الأساسية لتجديد الترخيص الاستثماري (MISA) في السعودية؟",
    "لتحديث التسجيل الاستثماري، استخدم خدمة التحديث السنوي في بوابة وزارة الاستثمار وراجع بيانات منشأتك المسجلة.",
    "يخص تسجيلًا قائمًا"
  ],
  [
    "zh",
    "在沙特阿拉伯续期 MISA 投资许可证需要哪些步骤？",
    "如果您持有沙特投资登记，请在沙特投资部电子服务平台办理年度更新，核对并更新企业登记资料。办理时以平台提示为准。",
    "适用于已有登记"
  ]
]){
 const answer=conciseFaqAnswer(question,legacy,lang);
 assert(answer.includes(expected), lang+': '+answer);
 assert.notEqual(answer,legacy);
 assert(Array.from(answer).length<=({ar:140,en:144,zh:59})[lang]);
}
assert.equal(conciseFaqAnswer('How do I verify a MISA registration certificate?','Open the official registration inquiry to confirm the registration number.','en'),'Open the official registration inquiry to confirm the registration number.');
assert.equal(conciseFaqAnswer('What are the steps and fees for MISA investment registration?','Apply online for investment registration. The Ministry sets the fee on approval.','en'),'Apply online for investment registration. The Ministry sets the fee on approval.');
console.log('PASS live registration FAQ fixtures and protected verification and pricing');

const guideConsultations=JSON.parse(insight.match(/const guideConsultations:[^\n]+ = (\{[\s\S]+?\n\});/)[1]);
assert.deepEqual(Object.keys(guideConsultations),['misa-registration-process-guide','foreign-investor-company-documents','misa-license-verification-guide']);
const intents=[[/النشاط|نشاطك/,/ownership/,/股权/],[/مستندات/,/shareholder/,/股东/],[/التحقق/,/verification/,/查验/]];
Object.values(guideConsultations).forEach((copy,i)=>{
 assert.deepEqual(Object.keys(copy),['ar','en','zh']);
 Object.values(copy).forEach(([context,label],j)=>{assert.match(context,intents[i][j]);assert.ok(label.length>4);});
});
assert(insight.includes("typeof page.slug==='string'&&Object.prototype.hasOwnProperty.call(guideConsultations,page.slug)"));
const fallback=Function('guideConsultations','page','lang','return '+insight.match(/const guideConsultation=(.+);/)[1]);
assert.equal(fallback(guideConsultations,{},'ar'),undefined);
assert.equal(fallback(guideConsultations,{slug:'constructor'},'en'),undefined);
assert.deepEqual(fallback(guideConsultations,{slug:'misa-license-verification-guide'},'zh'),guideConsultations['misa-license-verification-guide'].zh);
assert(insight.includes('guideConsultation?.[1]??consultationLabel[lang]'));
assert.equal((insight.match(/data-insight-consult href/g)||[]).length,1);
assert(insight.includes('href={whatsAppUrlForLanguage(content.contact,lang)||consultationPath[lang]}'));
for(const official of ['registrationCheck','statusInquiry'])assert.ok(insight.indexOf('href={'+official+'.url}')<insight.indexOf('data-insight-consult href')&&insight.includes('href={'+official+'.url}'));

for (const [lang,q,legacy,replacement,reviewed] of [["ar","ما هي الخطوات اللازمة للحصول على ترخيص استثمار من MISA في المملكة العربية السعودية؟","قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.","مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك.","تختلف المستندات بحسب النشاط."],["zh","获取沙特阿拉伯MISA投资许可证的步骤是什么？","请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。","投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。","具体要求因情况而异。"]]) {
 assert.equal(conciseFaqAnswer(q,legacy,lang), replacement);
 assert.equal(conciseFaqAnswer(q,reviewed,lang), reviewed);
 assert.notEqual(conciseFaqAnswer(lang==='ar'?'كيف يختلف هذا المسار؟':'这一流程有何区别？',legacy,lang),replacement);
}

// Verified exact legacy pairs on the public AR/ZH FAQ pages, plus mixed intent control.
for (const [lang,q,old,replacement] of [
  [
    "ar",
    "ما هي الخطوات الأساسية للحصول على ترخيص وزارة الاستثمار (MISA) في المملكة؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي خطوات تسجيل استثمار أجنبي لدى وزارة الاستثمار السعودية (ميسا) في المملكة العربية السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الخطوات الأساسية للمستثمر الأجنبي للحصول على رخصة استثمار من وزارة الاستثمار في المملكة العربية السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي خطوات التسجيل الاستثماري للمستثمر الأجنبي في السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الخطوات للحصول على رخصة MISA لشركة أجنبية في السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الوثائق والخطوات الرئيسية التي يجب إعدادها عند التسجيل في MISA بالمملكة العربية السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الخطوات الدقيقة التي يجب على المستثمر الأجنبي اتباعها للتسجيل في وزارة الاستثمار (مisa) في المملكة العربية السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الخطوات والمتطلبات للحصول على رخصة استثمار من وزارة الاستثمار في السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الخطوات الرئيسية للحصول على ترخيص استثمار من ميسا في المملكة العربية السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الوثائق والعمليات المطلوبة لتسجيل الاستثمار في MISA بالمملكة العربية السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الخطوات والمستندات الأساسية المطلوبة لتسجيل ميسا في السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي خطوات تسجيل الاستثمار الأجنبي لدى وزارة الاستثمار (ميسا)؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "ar",
    "ما هي الخطوات والوثائق المطلوبة للحصول على رخصة MISA للمستثمر الأجنبي في السعودية؟",
    "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.",
    "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."
  ],
  [
    "zh",
    "在沙特进行MISA注册时，需要准备哪些关键文件和步骤？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "沙特MISA注册流程需要哪些关键步骤和文件？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "在沙特阿拉伯进行MISA注册时，外国投资者需要准备哪些关键文件和步骤？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "外国投资者如何办理沙特MISA注册流程？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "外国投资者获取 MISA 许可证的流程是什么？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "获取沙特阿拉伯MISA许可证的步骤是什么？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "获取沙特阿拉伯MISA许可证所需的步骤和文件是什么？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "获取MISA许可证的步骤是什么？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ],
  [
    "zh",
    "外国投资者在沙特阿拉伯办理 MISA 许可的流程是什么？",
    "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。",
    "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"
  ]
]) {
 assert.equal(conciseFaqAnswer(q,old,lang),replacement);
 assert.notEqual(conciseFaqAnswer(q,old+' '+(lang==='ar'?'راجع المتطلبات قبل اتخاذ القرار.':'其他情形应单独核对。'),lang),replacement);
}
{
 const [lang,q,old]=["zh","在沙特阿拉伯获取 MISA 许可证的步骤和时间表是什么？","请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。"];
 assert.equal(conciseFaqAnswer(q,old,lang),old);
}

const dedup=mod.exports.removeRepeatedFormationDocsSummary;
const formationSummary={
 ar:'جهّز بيانات النشاط والشركاء والإدارة والعنوان وعقد التأسيس، وشهادة التسجيل والموافقات عند انطباقها.',
 en:'Prepare activity, shareholder, management and address details, constitutional documents, and applicable registration and approvals.',
 zh:'准备业务、股东、管理层及地址资料和公司章程，并按适用要求提供投资登记证及审批文件。',
};
for(const lang of ['ar','en','zh']){
 const repeated=formationSummary[lang], slug='foreign-investor-company-documents';
 const paragraphs=[repeated,'Independent intro.',repeated];
 const sections=[
  {h2:'Repeated only',body:repeated,subsections:[]},
  {h2:'Mixed',body:repeated,subsections:[{h3:'Real detail',body:'Unique qualification.'},{h3:'Repeated',body:repeated}]},
  {h2:'Unique',body:'Another detail.',subsections:[]},
 ];
 const initial=JSON.stringify({paragraphs,sections});
 const expected={paragraphs:['Independent intro.'],sections:[{h2:'Mixed',body:'',subsections:[{h3:'Real detail',body:'Unique qualification.'}]},sections[2]]};
 assert.deepEqual(dedup(slug,lang,repeated,paragraphs,sections),lang==='zh'?{paragraphs,sections}:expected);
 assert.deepEqual(dedup('another-guide',lang,repeated,paragraphs,sections),{paragraphs,sections});
 assert.deepEqual(dedup(slug,lang,'A different lead.',paragraphs,sections),lang==='zh'?{paragraphs,sections}:{...expected,paragraphs:[repeated,...expected.paragraphs]});
 assert.equal(JSON.stringify({paragraphs,sections}),initial);
}
assert(insight.includes('removeRepeatedFormationDocsSummary(page.slug,lang,lead,preparedParagraphs,preparedSections)'));
console.log('PASS repeat suppression scoped to exact summaries, with unique paragraphs, subsection details and languages retained');

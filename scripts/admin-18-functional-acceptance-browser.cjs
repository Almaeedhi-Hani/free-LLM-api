'use strict';
/** Production-safe acceptance: all writes run ONLY against the local isolated
 * Next.js app using temporary CONTENT_STORE_PATH and MARKET_INTEL_PATH.
 * Never redirect this suite to a production base URL. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base='http://127.0.0.1:3100';
const secret=process.env.E2E_ADMIN_SECRET;
if(!secret||!process.env.CONTENT_STORE_PATH||!process.env.MARKET_INTEL_PATH)
 throw Error('Isolated fixture credentials and storage paths required');
const groups={
 'الرئيسية':['الرئيسية'],
 'السوق والمنافسون':['المنافسون','كلمات البحث السوقية','الأدلة ومصادر النتائج'],
 'الفرص وخطة العمل':['الفرص','الأهداف'],
 'المحتوى والنشر':['مركز المحتوى والأثر','تطوير جميع صفحات الموقع','اعتماد المسودات','محتوى الموقع','المحتوى المنشور: الروابط'],
 'القياس والظهور':['SEO وظهور الذكاء الاصطناعي'],
 'طلبات العملاء':['طلبات الباقات'],
 'التشغيل والإعدادات':['وكيل GEO','سجل التشغيل','الإعدادات','التواصل','إدارة الكوكيز','SEO والتكاملات']
};
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1360,height:850}});
 page.on('dialog',dialog=>dialog.accept());
 const headers={'x-admin-secret':secret};
 const headersJson={...headers,'Content-Type':'application/json'};
 const request=async(method,path,data)=>{
  const response=await page.request.fetch(base+path,{
   method,headers:headersJson,...(data===undefined?{}:{data})
  });
  const body=await response.json().catch(()=>({}));
  if(!response.ok())throw Error(method+' '+path+' '+response.status()+' '+JSON.stringify(body).slice(0,260));
  return body;
 };
 const groupButton=(label)=>page.locator('aside nav > div > button').filter({hasText:label}).first();
 const navigate=async(label)=>{
  const hub=Object.entries(groups).find(([,pages])=>pages.includes(label));
  assert(hub,'Unknown section '+label);
  await groupButton(hub[0]).click();
  if(hub[1].length>1)await page.locator('aside nav > div > div > button').filter({hasText:label}).first().click();
  await page.locator('header h1').filter({hasText:label}).first().waitFor({timeout:16000});
 };
 let passed=0;
 const checkpoint=(name)=>{passed++;console.log('PASS_ADMIN_FUNCTION',name)};
 try{
  await page.goto(base+'/admin/dashboard',{waitUntil:'domcontentloaded',timeout:45000});
  await page.getByPlaceholder('المفتاح السري').waitFor({timeout:25000});
  for(const path of [
    '/api/admin/content','/api/admin/market/competitors','/api/admin/market/keywords',
    '/api/admin/market/opportunities','/api/admin/market/goals','/api/admin/market/runs',
    '/api/admin/geo-engine','/api/admin/geo-publication','/api/admin/package-requests',
    '/api/admin/technical-tasks','/api/admin/content-impact','/api/admin/impact-experiments',
    '/api/admin/impact-ai','/api/admin/gsc-history'
  ]){
   const response=await page.request.get(base+path);
   assert.equal(response.status(),401,path+' must reject unauthenticated reads');
  }
  checkpoint('14 guarded administration APIs reject unauthenticated requests');

  await page.getByPlaceholder('المفتاح السري').fill(secret);
  await page.getByRole('button',{name:'دخول لوحة التحكم'}).click();
  await groupButton('الرئيسية').waitFor({timeout:22000});
  const cookieReject=page.getByRole('button',{name:'رفض الاختيارية'});
  if(await cookieReject.isVisible())await cookieReject.click();

  // Contact: one-login hydration and real save/read/reload of three advisor fields.
  await navigate('التواصل');
  const arName=page.getByRole('textbox',{name:'اسم المسؤول - العربية'});
  await arName.waitFor();
  await arName.fill('مستشار اختبار معزول');
  await page.getByRole('textbox',{name:'منصب المسؤول - العربية'}).fill('مستشار تأسيس شركات');
  await page.getByRole('textbox',{name:'رقم واتساب العربية'}).fill('+966 50 111 1111');
  await page.getByRole('button',{name:'حفظ التواصل'}).click();
  await page.getByText('تم حفظ التغييرات بنجاح').waitFor({timeout:13000});
  let content=await request('GET','/api/admin/content');
  assert.equal(content.contact.whatsappAdvisors.ar.name,'مستشار اختبار معزول');
  assert.equal(content.contact.whatsappAdvisors.ar.title,'مستشار تأسيس شركات');
  assert.equal(content.contact.whatsappNumbers.ar,'966501111111');
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('التواصل');
  await arName.waitFor();
  assert.equal(await arName.inputValue(),'مستشار اختبار معزول','Contact fields must populate correctly after first login and reload');
  checkpoint('Contact save and persistent multilingual advisor readback');

  // Cookie consent policy and search settings are separate persisted controls.
  await navigate('إدارة الكوكيز');
  await page.getByRole('spinbutton').fill('37');
  await page.getByRole('button',{name:'حفظ إعدادات الكوكيز'}).click();
  await page.getByText('تم حفظ التغييرات بنجاح').waitFor({timeout:14000});
  content=await request('GET','/api/admin/content');
  assert.equal(content.cookiePolicy.consentDays,37);
  checkpoint('Cookie duration edit and content-store readback');

  await navigate('SEO والتكاملات');
  const property=page.getByRole('textbox',{name:'رابط موقع Search Console (Property)'});
  await property.fill('https://example.test/');
  await page.getByRole('button',{name:'حفظ الإعدادات',exact:true}).click();
  await page.getByText('تم حفظ التغييرات بنجاح').waitFor({timeout:14000});
  content=await request('GET','/api/admin/content');
  assert.equal(content.searchIntegrations.gscPropertyUrl,'https://example.test/');
  checkpoint('Search integration setting persisted without inventing GSC connection');

  await navigate('محتوى الموقع');
  const goldenSection=page.getByRole('heading',{name:'الفقرة الذهبية'}).locator('xpath=..');
  const goldenText='محتوى اختباري مؤقت لفحص حفظ فقرة الموقع واستعادتها بعد تحديث واجهة الإدارة.';
  await goldenSection.locator('textarea').fill(goldenText);
  await goldenSection.getByRole('button',{name:'حفظ',exact:true}).click();
  await page.getByText('تم حفظ التغييرات بنجاح').waitFor({timeout:15000});
  content=await request('GET','/api/admin/content');
  assert.equal(content.goldenParagraph,goldenText);
  checkpoint('Homepage golden paragraph editor saves and reloads real stored copy');
  await page.getByPlaceholder('السؤال',{exact:true}).fill('سؤال تدقيق الإدارة المعزول');
  await page.getByPlaceholder('الإجابة',{exact:true}).fill('إجابة اختبار محفوظة داخل بيئة معزولة.');
  await page.getByRole('button',{name:'إضافة سؤال'}).click();
  await page.getByText('سؤال تدقيق الإدارة المعزول',{exact:true}).waitFor();
  content=await request('GET','/api/admin/content');
  assert(content.faqs.some(f=>f.q==='سؤال تدقيق الإدارة المعزول'));
  await navigate('مركز المحتوى والأثر');
  const faqPreviewRow=page.locator('tr').filter({hasText:'سؤال تدقيق الإدارة المعزول'}).first();
  await faqPreviewRow.getByRole('button',{name:'معاينة وتفاصيل'}).click();
  const preview=page.locator('section[aria-label="معاينة المحتوى التفصيلية"]');
  await preview.getByText('إجابة اختبار محفوظة داخل بيئة معزولة.',{exact:true}).first().waitFor();
  await preview.getByRole('button',{name:'إغلاق المعاينة'}).click();
  checkpoint('FAQ full-detail preview opens and closes in Content Impact Center');
  await navigate('محتوى الموقع');
  const faqRow=page.locator('li').filter({hasText:'سؤال تدقيق الإدارة المعزول'}).first();
  await faqRow.getByRole('button',{name:'تعديل'}).click();
  // Once editing, the question moves from a text node into an input value.
  // A text-filtered Playwright locator would stop matching that same <li>.
  const faqEditor=page.locator('li').filter({has:page.locator('textarea')}).first();
  await faqEditor.locator('textarea').fill('إجابة اختبار بعد التعديل.');
  await faqEditor.getByRole('button',{name:'حفظ'}).click();
  await page.getByText('إجابة اختبار بعد التعديل.',{exact:true}).waitFor();
  content=await request('GET','/api/admin/content');
  assert.equal(content.faqs.find(f=>f.q==='سؤال تدقيق الإدارة المعزول').a,'إجابة اختبار بعد التعديل.');
  // The isolated file fixture has no persistent feedback storage. A deletion
  // must reach the authenticated versioned endpoint but fail without removal.
  const targetQuestion='سؤال تدقيق الإدارة المعزول';
  await navigate('اعتماد المسودات');
  const liveFaq=page.locator('li').filter({hasText:targetQuestion}).first();
  const faqLink=await liveFaq.getByRole('link',{name:'معاينة المنشور'}).getAttribute('href');
  assert(faqLink.startsWith('/#faq-'));
  const [faqDeleteResponse]=await Promise.all([
   page.waitForResponse(r=>new URL(r.url()).pathname==='/api/admin/content'&&r.request().method()==='POST'&&r.request().postDataJSON()?.deleteGeoContent?.question===targetQuestion,{timeout:15000}),
   liveFaq.getByRole('button',{name:'حذف',exact:true}).click()
  ]);
  assert.equal(faqDeleteResponse.status(),503,'Missing persistent memory must block deletion');
  content=await request('GET','/api/admin/content');
  assert(content.faqs.some(f=>f.q===targetQuestion),'FAQ remains if learning cannot be saved');
  checkpoint('FAQ add/edit persist; deletion fails closed without persistent learning storage');

  // Backend CRUD readbacks for competitors, keywords, opportunities and goals.
  const competitor=await request('POST','/api/admin/market/competitors',{
    name:'QA audit competitor',domain:'audit-only-competitor.example',languages:['en'],source:'manual'
  });
  assert(competitor.competitor?.id);
  let updated=await request('PATCH','/api/admin/market/competitors',{
    id:competitor.competitor.id,name:'QA audit competitor changed',status:'inactive'
  });
  assert.equal(updated.competitor.status,'inactive');
  assert((await request('GET','/api/admin/market/competitors')).competitors
    .some(x=>x.id===competitor.competitor.id&&x.status==='inactive'));
  await navigate('المنافسون');
  await page.getByRole('textbox',{name:'بحث المنافسين'}).fill('audit-only-competitor.example');
  await page.getByText('QA audit competitor changed',{exact:true}).waitFor();
  checkpoint('Competitor create/edit/filter with real backend readback');

  const keyword=await request('POST','/api/admin/market/keywords',{
    term:'isolated qa investment keyword',language:'en',source:'manual'
  });
  assert(keyword.keyword?.id);
  updated=await request('PATCH','/api/admin/market/keywords',{
    id:keyword.keyword.id,term:'isolated qa keyword updated',language:'en',
    intent:'informational',cluster:'audit'
  });
  assert.equal(updated.keyword.term,'isolated qa keyword updated');
  await navigate('كلمات البحث السوقية');
  await page.getByRole('textbox',{name:'تصفية الكلمات المفتاحية'}).fill('isolated qa keyword updated');
  await page.getByRole('cell',{name:'isolated qa keyword updated',exact:true}).waitFor();
  assert.equal(await page.locator('select option').filter({hasText:/^isolated qa keyword updated$/}).count(),1,'keyword must also be available once in correction picker');
  const removed=await request('DELETE','/api/admin/market/keywords',{id:keyword.keyword.id});
  assert.equal(removed.deleted,true);
  assert(!(await request('GET','/api/admin/market/keywords')).keywords.some(x=>x.id===keyword.keyword.id));
  checkpoint('Keyword create/update/delete plus UI filter and storage verification');

  const opportunity=await request('POST','/api/admin/market/opportunities',{
    title:'QA audit opportunity',type:'keyword_gap',evidence:[],languages:['en'],confidence:'low'
  });
  assert(opportunity.opportunity?.id);
  updated=await request('PATCH','/api/admin/market/opportunities',{
    id:opportunity.opportunity.id,title:'QA opportunity updated',priority:'high'
  });
  assert.equal(updated.opportunity.priority,'high');
  await navigate('الفرص');
  await page.getByText('QA opportunity updated',{exact:true}).waitFor();
  checkpoint('Market opportunity create and edit with visible admin row');

  await navigate('الأهداف');
  await page.getByRole('textbox',{name:'عنوان هدف جديد'}).fill('QA follow-up goal');
  await page.getByRole('textbox',{name:'وصف هدف جديد'}).fill('Temporary test objective');
  await page.getByRole('button',{name:'إضافة هدف'}).click();
  await page.getByText('أُضيف الهدف بنجاح. أضف مؤشرات قياس قبل التنفيذ.').waitFor({timeout:15000});
  const goals=(await request('GET','/api/admin/market/goals')).goals;
  const goal=goals.find(x=>x.title==='QA follow-up goal');
  assert(goal?.id,'New goal must persist in local market storage');
  await page.locator('tr').filter({hasText:'QA follow-up goal'}).first().waitFor({timeout:15000});
  updated=await request('PATCH','/api/admin/market/goals',{
    id:goal.id,status:'done',title:'QA follow-up goal'
  });
  assert.equal(updated.goal.status,'done');
  assert((await request('GET','/api/admin/market/goals')).goals.find(x=>x.id===goal.id)?.status==='done');
  checkpoint('Goal create/status update and readback');

  // Review screen: seed a draft in local content store, reject it through UI.
  content=await request('GET','/api/admin/content');
  const pending={q:'سؤال مسودة التدقيق المعزولة',a:'إجابة مختصرة للاختبار فقط',createdAt:new Date().toISOString(),status:'pending'};
  const seed=await request('POST','/api/admin/content',{
    drafts:[...(content.drafts||[]),pending],expectedUpdatedAt:content.updatedAt
  });
  assert(seed.content?.drafts?.some(x=>x.q===pending.q));
  // An API seed does not update the already-mounted React content state.
  // Reload to exercise real session recovery and persisted draft readback.
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('اعتماد المسودات');
  await page.getByRole('heading',{name:'الأسئلة المنشورة'}).waitFor();
  assert.equal(await page.getByText(pending.q,{exact:true}).count(),0,'Unpublished FAQ never appears as published');
  assert.equal(await page.getByRole('button',{name:'اعتماد ونشر'}).count(),0);
  content=await request('GET','/api/admin/content');
  assert.equal(content.drafts.find(x=>x.q===pending.q).status,'pending');
  checkpoint('Pending FAQ stays in automated processing without manual approval');

  // Archive in the isolated content store only. Verify actual browser controls,
  // the version-conflict path and public FAQ separation.
  const staleDraft={q:'سؤال مسودة اختبار تعارض الأرشفة',a:'إجابة اختبار معزولة لتعارض الأرشفة',createdAt:new Date().toISOString(),status:'pending'};
  const draftSeed=await request('POST','/api/admin/content',{
    drafts:[...content.drafts,staleDraft],expectedUpdatedAt:content.updatedAt
  });
  const beforeFaqs=draftSeed.content.faqs;
  const beforeDrafts=draftSeed.content.drafts;
  const fixturePublic=async()=>{
   const response=await page.request.get(base+'/faq');
   assert.equal(response.status(),200);
   const html=await response.text();
   assert(!html.includes(pending.q)&&!html.includes(staleDraft.q),'private draft text must not render publicly');
  };
  await fixturePublic();
  const viewDraft=async q=>{
   await page.getByRole('row').filter({has:page.getByText(q,{exact:true})})
    .getByRole('button',{name:'معاينة وتفاصيل'}).click();
   const preview=page.getByRole('region',{name:'معاينة المحتوى التفصيلية'});
   const archive=preview.getByRole('button',{name:'أرشفة المسودة',exact:true});
   await archive.waitFor();
   assert.equal(await preview.getByRole('button',{name:'حذف نهائي',exact:true}).count(),0);
   return {archive,preview};
  };
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('مركز المحتوى والأثر');
  let ui=await viewDraft(pending.q);
  let cancelArchiveDialog=true;
  page.removeAllListeners('dialog');
  page.on('dialog',async dialog=>{
   if(cancelArchiveDialog&&dialog.message().includes('أرشفة هذه المسودة')){
    cancelArchiveDialog=false;await dialog.dismiss();
   }else await dialog.accept();
  });
  await ui.archive.click();
  assert.equal(cancelArchiveDialog,false);
  assert.deepEqual((await request('GET','/api/admin/content')).drafts,beforeDrafts,'Cancelled archive must not mutate storage');
  const isSave=(resp)=>resp.url()===base+'/api/admin/content'&&resp.request().method()==='POST';
  const [archiveSave]=await Promise.all([page.waitForResponse(isSave),ui.archive.click()]);
  assert.equal(archiveSave.status(),200);
  await ui.preview.waitFor({state:'hidden'});
  content=await request('GET','/api/admin/content');
  const afterDrafts=beforeDrafts.map(d=>d.q===pending.q?{...d,status:'rejected'}:d);
  assert.deepEqual(content.drafts,afterDrafts,'Only the selected status changes');
  assert.deepEqual(content.faqs,beforeFaqs);
  await fixturePublic();
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('مركز المحتوى والأثر');
  await page.getByRole('row').filter({has:page.getByText(pending.q,{exact:true})})
   .getByRole('cell',{name:/مرفوض \/ مؤرشف/}).waitFor();
  ui=await viewDraft(staleDraft.q);
  const otherChange=await request('POST','/api/admin/content',{
   drafts:afterDrafts.map(d=>d.q===staleDraft.q?{...d,a:d.a+'، إصدار أحدث'}:d),
   expectedUpdatedAt:content.updatedAt
  });
  assert.notEqual(otherChange.content.updatedAt,content.updatedAt);
  const [staleSave]=await Promise.all([page.waitForResponse(isSave),ui.archive.click()]);
  assert.equal(staleSave.status(),409);
  await ui.preview.getByText('تعذّرت الأرشفة. حدّث البيانات ثم حاول مرة أخرى.').waitFor();
  content=await request('GET','/api/admin/content');
  assert.deepEqual(content.drafts,otherChange.content.drafts,'Stale archive must preserve all newer content');
  assert.deepEqual(content.faqs,beforeFaqs);
  await fixturePublic();
  checkpoint('FAQ archive cancels safely, archives one row across reload, rejects stale write, public FAQ unchanged');

  // Editorial items: validate real preview, revision and safe deletion while
  // leaving production publishing and GitHub task-creation untouched.
  content=await request('GET','/api/admin/content');
  const editorial={
    id:'qa-functional-editorial-20261118',
    kind:'technical_seo',lang:'ar',target:'/packages',
    title:'فحص بنية روابط الباقات ضمن لوحة المحتوى',
    summary:'مقترح تقني معزول لاختبار معاينة مهام تحسين روابط الباقات وإمكان تعديلها وحذفها دون نشر أو تعديل الموقع.',
    body:'تتطلب هذه المهمة التجريبية فحص روابط صفحة الباقات وسلامة العلاقات الداخلية والتأكد من إمكانية مراجعة المقترح من لوحة الإدارة قبل تعديل أي شفرة برمجية. '.repeat(2),
    risk_level:'low',status:'pending',createdAt:new Date().toISOString(),
    evidence_ids:[],evidence_refs:[]
  };
  await request('POST','/api/admin/content',{
    editorialItems:[...(content.editorialItems||[]),editorial],
    expectedUpdatedAt:content.updatedAt
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('مركز المحتوى والأثر');
  const editorialRow=page.locator('tr').filter({hasText:editorial.title}).first();
  await editorialRow.getByRole('button',{name:'معاينة وتفاصيل'}).click();
  await page.locator('section[aria-label="معاينة المحتوى التفصيلية"]')
    .getByText(editorial.summary,{exact:true}).waitFor();
  await page.getByRole('button',{name:'إغلاق المعاينة'}).click();
  // A sensitive draft can be edited in place without approving it or
  // unlocking the existing publication hold. Use production-shaped fixture.
  content=await request('GET','/api/admin/content');
  const held={...editorial,id:'qa-held-regulatory-draft',kind:'service',lang:'en',target:'misa-license',
   title:'Isolated regulatory draft before correction',risk_level:'high',
   summary:'This isolated regulatory draft is not approved for publication.',
   body:'This isolated regulatory draft is for a private review workflow only. It contains no instructions for actual investors.',
   review_preflight:{status:'blocked',archived:true,digest:'a'.repeat(64),checked_at:new Date().toISOString(),matched:0,total:3,reason:'specialist_review_required',evidence_lane:'regulatory'}};
  const beforeHeld=(await request('POST','/api/admin/content',{editorialItems:[...content.editorialItems,held],expectedUpdatedAt:content.updatedAt})).content;
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('مركز المحتوى والأثر');
  await page.locator('tr').filter({hasText:held.title}).getByRole('button',{name:'معاينة وتفاصيل'}).click();
  const heldPreview=page.getByRole('region',{name:'معاينة المحتوى التفصيلية'});
  const openHeld=heldPreview.getByRole('button',{name:'متابعة المعالجة',exact:true});
  await openHeld.click();
  const heldEditor=heldPreview.getByRole('form',{name:'تحرير المسودة التنظيمية'});
  const draftBody=heldEditor.getByRole('textbox',{name:'نص المسودة',exact:true});
  assert.equal(await draftBody.inputValue(),held.body);
  await draftBody.fill(held.body+' Cancelled edit.');
  await heldEditor.getByRole('button',{name:'إلغاء التعديل',exact:true}).click();
  assert.deepEqual((await request('GET','/api/admin/content')).editorialItems,beforeHeld.editorialItems);
  await openHeld.click();
  const correctedBody=held.body+' This additional sentence was saved only to the selected draft.';
  await draftBody.fill(correctedBody);
  const [heldSave]=await Promise.all([page.waitForResponse(isSave),heldEditor.getByRole('button',{name:'حفظ كمسودة',exact:true}).click()]);
  assert.equal(heldSave.status(),200);
  await heldPreview.getByText('حُفظت المسودة دون نشر.',{exact:true}).waitFor();
  const afterHeld=(await request('GET','/api/admin/content')).editorialItems;
  const savedHeld=afterHeld.find(x=>x.id===held.id);
  assert.equal(savedHeld.body,correctedBody);
  assert.equal(savedHeld.status,'pending');
  assert.equal(savedHeld.risk_level,'high');
  assert.equal(savedHeld.reviewedAt,undefined);
  assert.deepEqual(savedHeld.review_preflight,beforeHeld.editorialItems.find(x=>x.id===held.id).review_preflight);
  assert.deepEqual(afterHeld.filter(x=>x.id!==held.id),beforeHeld.editorialItems.filter(x=>x.id!==held.id));
  assert(!(await (await page.request.get(base+'/en/services/misa-license')).text()).includes(correctedBody));
  await heldPreview.getByRole('button',{name:'إغلاق المعاينة',exact:true}).click();
  checkpoint('Regulatory draft opens, cancels, and saves only itself without publishing or lifting review hold');
  // Seed an approved, route-backed fixture through existing local API.
  content=await request('GET','/api/admin/content');
  const guide={...editorial,id:'qa-functional-guide-20261125',kind:'guide',lang:'en',target:'qa-public-guide',slug:'qa-public-guide',
   title:'Isolated published investor guide',summary:'This is an isolated test fixture for published investor guidance only.',
   body:'An isolated public guide fixture describes the steps for organizing a fictional investor file. '.repeat(3),
   evidence_ids:['qa-official'],evidence_refs:[{id:'qa-official',label:'Fixture authority',kind:'official_candidate',source:'fixture',url:'https://misa.gov.sa/en/'}]};
  let seeded=await request('POST','/api/admin/content',{editorialItems:[...content.editorialItems,guide],expectedUpdatedAt:content.updatedAt});
  const approved={...guide,status:'approved',reviewedAt:new Date().toISOString(),verified_sources:['https://misa.gov.sa/en/']};
  await request('POST','/api/admin/content',{editorialItems:seeded.content.editorialItems.map(x=>x.id===guide.id?approved:x),expectedUpdatedAt:seeded.content.updatedAt});
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('تطوير جميع صفحات الموقع');
  await page.getByRole('heading',{name:'المحتوى المنشور'}).waitFor();
  assert.equal(await page.getByText(editorial.title,{exact:true}).count(),0,'Technical pending item must not be shown as published');
  await page.getByRole('textbox',{name:'البحث في المنشورات'}).fill(guide.title);
  const guideRow=page.locator('li').filter({hasText:guide.title}).first();
  const guideHref=await guideRow.getByRole('link',{name:'معاينة المنشور'}).getAttribute('href');
  assert.equal(guideHref,'/en/insights/qa-public-guide');
  assert.equal(await page.getByRole('button',{name:'اعتماد ونشر'}).count(),0);
  const [deleteResponse]=await Promise.all([
   page.waitForResponse(r=>new URL(r.url()).pathname==='/api/admin/content'&&r.request().method()==='POST'&&r.request().postDataJSON()?.deleteGeoContent?.id===guide.id,{timeout:15000}),
   guideRow.getByRole('button',{name:'حذف',exact:true}).click()
  ]);
  assert.equal(deleteResponse.status(),503,'No deletion without confirmed persistent learning');
  content=await request('GET','/api/admin/content');
  assert(content.editorialItems.some(x=>x.id===guide.id&&x.status==='approved'));
  checkpoint('Editorial published-only preview and deletion fail closed when learning storage is absent');
  const [marked]=await Promise.all([
   page.waitForResponse(r=>new URL(r.url()).pathname==='/api/admin/content'&&r.request().method()==='POST'&&r.request().postDataJSON()?.markGeoReviewed?.id===guide.id),
   guideRow.getByRole('button',{name:'مُراجَع',exact:true}).click()
  ]);
  assert.equal(marked.status(),200);
  await guideRow.waitFor({state:'detached'});
  content=await request('GET','/api/admin/content');
  assert(content.editorialItems.some(x=>x.id===guide.id&&x.status==='approved'&&x.body===guide.body),'Review does not unpublish or change public content');
  assert(content.adminReviewedContent.some(m=>m.key==='editorial:'+guide.id));
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('تطوير جميع صفحات الموقع');
  assert.equal(await page.getByText(guide.title,{exact:true}).count(),0);
  await page.getByLabel('إظهار ما تمت مراجعته').check();
  await page.getByText(guide.title,{exact:true}).waitFor();
  await navigate('اعتماد المسودات');
  const faqMarkedRow=page.locator('li').filter({hasText:targetQuestion}).first();
  await faqMarkedRow.getByRole('button',{name:'مُراجَع',exact:true}).click();
  await faqMarkedRow.waitFor({state:'detached'});
  content=await request('GET','/api/admin/content');
  assert(content.faqs.some(x=>x.q===targetQuestion));
  assert(content.adminReviewedContent.some(m=>m.key==='faq:'+targetQuestion));
  checkpoint('Reviewed publications persist and disappear without changing public content');

  // Bulk selection is restricted to visible, route-backed published records.
  content=await request('GET','/api/admin/content');
  const bulkFaqs=[
   {q:'سؤال مجموعة التدقيق ألف',a:'هذه إجابة عربية لاختبار المجموعة.'},
   {q:'سؤال مجموعة التدقيق باء',a:'هذه إجابة عربية أخرى لاختبار المجموعة.'},
   {q:'سؤال خارج المجموعة جيم',a:'هذه إجابة لاختبار حماية العناصر غير المحددة.'}
  ];
  await request('POST','/api/admin/content',{faqs:[...content.faqs,...bulkFaqs],expectedUpdatedAt:content.updatedAt});
  await page.reload({waitUntil:'domcontentloaded'});
  await navigate('المحتوى المنشور: الروابط');
  const searchPublished=page.getByRole('textbox',{name:'بحث في روابط المحتوى المنشور'});
  const toolbar=page.locator('[aria-label="الإجراءات الجماعية للمحتوى المنشور"]');
  await searchPublished.fill('سؤال مجموعة التدقيق');
  await toolbar.getByRole('checkbox',{name:'تحديد الكل',exact:true}).check();
  await toolbar.getByText('المحدد: 2 من 2',{exact:true}).waitFor();
  await toolbar.getByRole('button',{name:'معاينة المحدد',exact:true}).click();
  const bulkPreview=page.locator('section[aria-label="معاينة العناصر المحددة"]');
  await bulkPreview.getByRole('heading',{name:bulkFaqs[0].q}).waitFor();
  assert((await bulkPreview.getByRole('link',{name:'فتح الصفحة العامة'}).getAttribute('href')).startsWith('/#faq-'));
  await bulkPreview.getByRole('button',{name:'التالي',exact:true}).click();
  await bulkPreview.getByRole('heading',{name:bulkFaqs[1].q}).waitFor();
  await bulkPreview.getByRole('button',{name:'إغلاق معاينة المحدد'}).click();
  await searchPublished.fill('سؤال خارج المجموعة');
  await toolbar.getByText('المحدد: 0 من 1',{exact:true}).waitFor();
  await searchPublished.fill('سؤال مجموعة التدقيق');
  await toolbar.getByRole('checkbox',{name:'تحديد الكل',exact:true}).check();
  await page.setViewportSize({width:390,height:844});
  assert(await toolbar.getByRole('button',{name:'حذف المحدد'}).isVisible());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Bulk page must not overflow on mobile');
  await page.setViewportSize({width:1360,height:850});
  // File fixture deliberately lacks persistent deletion memory.
  await toolbar.getByRole('button',{name:'حذف المحدد'}).click();
  await toolbar.getByText('نتيجة الإجراءات: نجح 0 · غير مؤكد 1 · لم ينفذ 1',{exact:true}).waitFor({timeout:15000});
  content=await request('GET','/api/admin/content');
  assert(bulkFaqs.every(f=>content.faqs.some(x=>x.q===f.q)));
  await toolbar.getByRole('checkbox',{name:'تحديد الكل',exact:true}).check();
  await toolbar.getByRole('button',{name:'مراجعة المحدد'}).click();
  await toolbar.getByText('نتيجة الإجراءات: نجح 2 · غير مؤكد 0 · لم ينفذ 0',{exact:true}).waitFor({timeout:20000});
  content=await request('GET','/api/admin/content');
  assert(bulkFaqs.slice(0,2).every(f=>content.adminReviewedContent.some(m=>m.key==='faq:'+f.q)));
  assert(!content.adminReviewedContent.some(m=>m.key==='faq:'+bulkFaqs[2].q));
  assert(bulkFaqs.every(f=>content.faqs.some(x=>x.q===f.q&&x.a===f.a)));
  checkpoint('Bulk published selection, filter reset, preview queue, deletion fails closed, atomic versioned review and unselected isolation');

  // Remaining screens have read-only or explicitly gated functions; do not
  // pretend that missing external tokens constitute operational evidence.
  await navigate('الأدلة ومصادر النتائج');
  await page.getByRole('button',{name:'تحديث',exact:true}).first().click();
  assert(Array.isArray((await request('GET','/api/admin/market/competitors')).competitors));
  checkpoint('Evidence refresh and linked market records');

  for(const target of [
    'الرئيسية','وكيل GEO','سجل التشغيل','مركز المحتوى والأثر',
    'تطوير جميع صفحات الموقع','SEO وظهور الذكاء الاصطناعي','طلبات الباقات','الإعدادات'
  ]){
   await navigate(target);
   assert.equal(await page.locator('header h1').count(),1,target+' heading');
   checkpoint('Rendered view and protected navigation: '+target);
  }
  // The archive is a navigation-only inventory. Follow every actual
  // replacement rather than assuming that merely rendering it proves access.
  const legacyCalls=[];
  const watchLegacy=r=>{if(/^\/api\/(?:cron-agent|cron-unified|admin\/market\/(?:analyze|radar))\/?$/.test(new URL(r.url()).pathname)&&r.method()!=='GET')legacyCalls.push(r.method()+' '+new URL(r.url()).pathname);};
  page.on('request',watchLegacy);
  try{
   const targets=[
    ['كلمات المحتوى القديمة','كلمات البحث السوقية'],
    ['توصيات الأدلة المؤقتة','الفرص'],
    ['عينات ظهور AI القديمة','SEO وظهور الذكاء الاصطناعي'],
    ['أزرار تحليل السوق والرادار اليدوية السابقة','وكيل GEO'],
    ['واجهات cron-agent / cron-unified القديمة','سجل التشغيل'],
    ['اختصارات الإعدادات المكررة','الإعدادات']
   ];
   for(const [tool,label] of targets){
    await navigate('الإعدادات');
    const archive=page.locator('#admin-legacy-archive');
    await archive.waitFor();
    assert.equal(await archive.count(),1);
    assert.equal(await archive.locator('article').count(),6);
    assert.equal(await archive.getAttribute('open'),null,'Archive must start folded on each visit');
    await archive.locator('summary').click();
    const card=archive.locator('article').filter({has:page.getByRole('heading',{name:tool,exact:true})});
    assert.equal(await card.count(),1,'Exactly one archived tool '+tool);
    await card.getByRole('button',{name:/البديل المعتمد/}).click();
    await page.locator('header h1').filter({hasText:label}).first().waitFor({timeout:16000});
    if(label!=='الإعدادات')assert.equal(await archive.count(),0,'Archive must not be duplicated in replacement '+label);
    checkpoint('Legacy replacement navigable: '+tool+' -> '+label);
   }
   assert.deepEqual(legacyCalls,[],'Archive navigation must not invoke a legacy execution endpoint');
   checkpoint('Single closed archive, six working replacements and zero legacy execution requests');
  }finally{page.off('request',watchLegacy);}
  await navigate('مركز المحتوى والأثر');
  // Missing GSC/lead credentials must not fabricate successful performance.
  const impact=await page.request.get(base+'/api/admin/content-impact?days=28',{headers});
  assert([200,503].includes(impact.status()),'Impact endpoint must explicitly expose availability');
  const body=await impact.json();
  assert(body.status==='unavailable'||body.source==='gsc_daily_page','Impact payload must label source/availability');
  checkpoint('Content impact API reports measured/unavailable, never invented data');

  await navigate('سجل التشغيل');
  const runResult=await request('GET','/api/admin/market/runs');
  assert(Array.isArray(runResult.runs));
  checkpoint('Historical market runs readable independently from current GitHub source');

  await page.getByRole('button',{name:'تسجيل الخروج'}).click();
  await page.getByPlaceholder('المفتاح السري').waitFor();
  checkpoint('Logout returns to server-authenticated entry screen');
  console.log('ADMIN_18_FUNCTIONAL_ACCEPTANCE_RESULT',JSON.stringify({
   checked:passed,mode:'isolated_file_fixture',productionWrites:false,
   note:'External GSC, GitHub and Supabase live execution are separately verified read-only.'
  }));
 }catch(e){
  await page.screenshot({path:'/tmp/admin-functional-acceptance-failure.png',fullPage:true}).catch(()=>{});
  console.error('ADMIN_FULL_FUNCTIONAL_FAIL',e?.stack||e);
  process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error('ADMIN_FUNCTIONAL_FATAL',e?.stack||e);process.exitCode=1});

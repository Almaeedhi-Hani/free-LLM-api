'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.CINEMATIC_TEST_BASE_URL||'http://127.0.0.1:3000';
const origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const slugs=['misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds'];
const langs=[{id:'ar',locale:'ar-SA',reject:'رفض الاختيارية',accept:'قبول الكل'},{id:'en',locale:'en-US',reject:'Reject optional',accept:'Accept all'},{id:'zh',locale:'zh-CN',reject:'拒绝可选项',accept:'全部接受'}];
(async()=>{
 const browser=await chromium.launch({headless:true});const results=[];
 try{
 for(const lang of langs)for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900},locale:lang.locale,reducedMotion:'reduce'});
  await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await ctx.newPage(),prefix=lang.id==='ar'?'':'/'+lang.id;
  try{
   const home=await page.goto(base+(prefix||'/'),{waitUntil:'domcontentloaded',timeout:90000});
   assert.equal(home.status(),200,prefix||'/');
   const homeSchema=(await page.locator('script[type="application/ld+json"]').allTextContents())
    .flatMap(json=>{const data=JSON.parse(json);return data['@graph']||[data]});
   const website=homeSchema.filter(node=>node['@type']==='WebSite');
   const collection=homeSchema.find(node=>node['@type']==='CollectionPage');
   const canonical=new URL(await page.locator('link[rel="canonical"]').getAttribute('href'));
   const rootId=canonical.origin+'/#website';
   assert.equal(website.length,lang.id==='ar'?1:0,'one root site identity, no competing locale declaration');
   assert.equal(collection.isPartOf['@id'],rootId);
   assert.equal(collection.inLanguage,lang.id==='zh'?'zh-Hans':lang.id);
   if(lang.id==='ar'){
    assert.equal(website[0]['@id'],rootId);
    assert.equal(website[0].url,canonical.origin);
    assert.equal(website[0].name,collection.name);
   }
   const journeyCards=await page.locator('.entry-route-card').evaluateAll(cards=>cards.map(a=>a.getAttribute('href')));
   assert.deepEqual(journeyCards,['misa-license','company-formation','corporate-banking'].map(slug=>prefix+'/services/'+slug+'#service-preparation'));
   for(const slug of slugs){
    const route=prefix+'/services/'+slug;
    const response=await page.goto(base+route,{waitUntil:'networkidle',timeout:90000});assert.equal(response.status(),200,route);
    if(slug==='corporate-banking'){
     const serviceCanonical=new URL(await page.locator('head link[rel="canonical"]').getAttribute('href'));
     const servicePath='/services/'+slug;
     const htmlAlternates=await page.locator('head link[rel="alternate"][hreflang]').evaluateAll(links=>links.map(link=>[link.getAttribute('hreflang'),link.getAttribute('href')]).sort());
     assert.deepEqual(htmlAlternates,[['ar',serviceCanonical.origin+servicePath],['en',serviceCanonical.origin+'/en'+servicePath],['x-default',serviceCanonical.origin+servicePath],['zh-Hans',serviceCanonical.origin+'/zh'+servicePath]],route+' HTML alternates must form one reciprocal set');
     assert.equal(await page.locator('head link[rel="alternate"][type="text/plain"][href="/llms/'+lang.id+'.txt"]').count(),1,route+' retains its localized machine-readable feed');
    }
    const reject=page.getByRole('button',{name:lang.reject,exact:true});if(await reject.isVisible()){
     const dialog=page.getByRole('dialog',{name:lang.id==='ar'?'خصوصيتك تهمنا':lang.id==='en'?'Your privacy matters':'您的隐私很重要'});
     assert.equal(await dialog.getByRole('button').count(),2);
     assert.equal(await dialog.locator('input').count(),0);
     await reject.click();
     const rejectedCookie=(await ctx.cookies()).find(c=>c.name==='site-cookie-consent');
     const choice=JSON.parse(decodeURIComponent(rejectedCookie.value));
     assert.equal(choice.analytics,false);assert.equal(choice.marketing,false);assert.equal(choice.preferences,false);
    }
    assert.equal(await page.locator('h1').count(),1);
    const hero=page.locator(slug==='premium-residency'?'#main article > header':'#main .investor-service-hero');
    await hero.waitFor();
    assert(await hero.locator('a.action-primary').count(),route+' consultation action');
    if(slug!=='premium-residency'){
     const topChat=new URL(await hero.locator('a.action-primary').first().getAttribute('href'));
     const bottomChat=new URL(await page.locator('.investor-next-actions>a.action-primary').getAttribute('href'));
     assert.equal(topChat.origin,'https://wa.me',route+' approved chat origin');
     assert.equal(topChat.href,bottomChat.href,route+' same contextual inquiry and advisor');
     assert.deepEqual([...topChat.searchParams.keys()],['text'],route+' draft has only static copy');
     assert(topChat.searchParams.get('text').length>30,route+' usable inquiry draft');
    }
    const dims=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,nav:performance.getEntriesByType('navigation').map(n=>({ttfb:n.responseStart-n.requestStart,domContentLoaded:n.domContentLoadedEventEnd,transferSize:n.transferSize}))[0]}));
    assert(dims.scroll<=width+1,route+' horizontal overflow '+JSON.stringify(dims));
    assert.equal(await page.locator('.site-footer .investor-footer-intro').count(),1,route+' existing service footer card preserved');
    const phone=page.locator('.site-footer a[href^="tel:"]');
    assert.equal(await phone.count(),1,route+' footer call link');
    assert.match(await phone.getAttribute('href'),/^tel:\+[0-9().-]+$/,route+' valid dial URI, no display-only characters');
    if(slug==='corporate-banking'&&width===390){
     const preparation=hero.locator('a[href="#service-preparation"]');
     assert.equal(await preparation.count(),1,route+' inline preparation CTA');
     await preparation.click();
     assert.equal(new URL(page.url()).pathname,route,route+' remains on the service');
     assert.equal(new URL(page.url()).hash,'#service-preparation');
     assert.equal(await page.locator('#service-preparation:visible').count(),1,route+' unique visible destination');
    }
    if(slug==='premium-residency'){
     await page.locator('#assessment[data-ready="true"]').waitFor({state:'visible',timeout:30000});
     assert(await page.locator('#assessment button[type="submit"]').isEnabled(),route+' assessment hydrated');
     const products=page.locator('#products [data-residency-product]');
     assert.equal(await products.count(),7,route+' all seven residency cards');
     const firstGap=await products.first().evaluate(card=>card.getBoundingClientRect().top-card.parentElement.previousElementSibling.getBoundingClientRect().bottom);
     assert(firstGap>=24,route+' fee note to cards spacing '+firstGap);
     for(const product of await products.all()){
      const button=product.locator('a.action-primary');assert.equal(await button.count(),1);
      const style=await button.evaluate(a=>{const s=getComputedStyle(a),box=a.parentElement,prev=box.previousElementSibling;return {bg:s.backgroundColor,color:s.color,shadow:s.boxShadow,radius:s.borderTopLeftRadius,approved:s.getPropertyValue('--discovery-card-radius').trim(),gap:box.getBoundingClientRect().top-prev.getBoundingClientRect().bottom,href:a.getAttribute('href')}});
      assert.equal(style.bg,'rgb(32, 42, 54)',route+' charcoal CTA');
      assert.equal(style.color,'rgb(255, 255, 255)',route+' white CTA label');
      assert(style.shadow.includes('rgb(184, 134, 11)')&&style.shadow.includes('inset'),route+' gold inset outline');
      assert.equal(style.radius,style.approved,route+' unchanged approved radius');
      assert(style.gap>=24&&style.href,route+' description spacing and existing contact');
     }
    }
    if(slug!=='premium-residency'){
     assert(await page.locator('.investor-preparation-list .detail-step').count(),route+' preparation');
     const link=page.locator('.investor-next-actions .discovery-compact');
     if(slug==='contract-drafting'){
      const expected={ar:'نوع العقد أو مسألة الحوكمة',en:'contract type or governance question',zh:'合同类型或公司治理问题'};
      const consultation=page.locator('#service-consultation');
      assert((await consultation.locator('p').innerText()).includes(expected[lang.id]),route+' localized contracts inquiry instructions');
      assert.equal(await link.count(),0,route+' no unrelated packages CTA');
      const primary=consultation.locator('.investor-next-actions a.action-primary');
      assert.equal(await primary.count(),1,route+' one primary consultation CTA');
      const chat=new URL(await primary.getAttribute('href'));
      assert.equal(chat.origin,'https://wa.me',route+' approved chat origin');
      assert(chat.searchParams.get('text'),route+' consultation draft is present');
     }else if(slug==='corporate-banking'){
      const href=await link.getAttribute('href');
      const expected={ar:'ما الرسوم التي تسأل عنها البنك؟',en:'What account fees should you ask about?',zh:'需要向银行确认哪些账户费用？'};
      assert.equal(href,'#service-budget',route+' account fees link');
      assert.equal(await link.textContent(),expected[lang.id]);
      assert.equal(await page.locator(href+':visible').count(),1,route+' visible, unique destination');
      await link.click();
      assert.equal(new URL(page.url()).hash,href,route+' normal in-page navigation');
     }else{
      const destination=new URL(await link.getAttribute('href'),origin);
      assert.equal(destination.pathname,prefix+'/packages');
      assert.equal(destination.searchParams.get('from'),route);
     }
    }
    if(slug==='company-formation'){
     const compact=page.locator('[data-compact-formation]');
     assert.equal(await compact.count(),1,route+' compact guide');
     assert.equal(await compact.locator('.detail-step').count(),3,route+' exactly three steps');
     assert.equal(await compact.locator(':scope > ul > li').count(),3,route+' visible document list');
     assert.equal(await page.locator('main [id^="editorial-"]').count(),0,route+' legacy editorial blocks not injected');
     const applicant=compact.locator('#formation-applicant-checklist');
     assert.equal(await applicant.evaluate(e=>e.open),false,route+' applicant checks initially collapsed');
     await applicant.locator('summary').click();
     assert.equal(await applicant.evaluate(e=>e.open),true,route+' applicant checks open on demand');
     assert.equal(await applicant.locator('li:visible').count(),3,route+' three applicant routes');
     const applicantLengths=await applicant.locator('li').evaluateAll(items=>items.map(li=>{
      const r=document.createRange();r.selectNodeContents(li);
      return new Set([...r.getClientRects()].map(rect=>Math.round(rect.top))).size;
     }));
     assert(applicantLengths.every(lines=>lines>=1&&lines<=5),route+' short applicant checks '+JSON.stringify(applicantLengths));
     const officialSource=await applicant.locator('a').first().getAttribute('href');
     assert.equal(new URL(officialSource).hostname,'misa.gov.sa',route+' official source');
     const consult=applicant.locator('a[href="#service-consultation"]');
     assert.equal(await consult.isVisible(),true,route+' applicant consultation link');
     assert.equal(await page.locator('#service-consultation:visible').count(),1,route+' consultation destination');
     await applicant.locator('summary').click();
     const more=compact.locator('#service-decisions');
     assert.equal(await more.evaluate(e=>e.open),false,route+' optional requirements collapsed');
     assert.equal(await more.locator('ul').isVisible(),false,route+' optional requirements initially hidden');
     await more.locator('summary').click();
     assert.equal(await more.evaluate(e=>e.open),true,route+' requirements open on demand');
     assert.equal(await more.locator('ul').isVisible(),true,route+' optional requirements readable');
     const checks=await more.locator('.formation-branch-checks > li').evaluateAll(items=>items.map(li=>{
      const r=document.createRange();r.selectNodeContents(li);
      const clips=[...r.getClientRects()];
      return{display:getComputedStyle(li).display,width:li.getBoundingClientRect().width,lines:new Set(clips.map(x=>Math.round(x.top))).size};
     }));
     assert.equal(checks.length,3,route+' three readable branch checks');
     assert(checks.every(c=>c.display==='list-item'&&c.width>=160&&c.lines<=5),route+' no narrow overflow in branch disclosure '+JSON.stringify(checks));
     await more.locator('summary').click();
     for(const target of await page.locator('.service-quick-nav a').all()){
      assert.equal(await page.locator(await target.getAttribute('href')).count(),1,route+' navigation anchor preserved');
     }
     if(lang.id==='ar') assert((await compact.innerText()).trim().split(/\s+/u).length<190,route+' visible Arabic guide stays short');
    }
    if(slug==='company-formation'||slug==='premium-residency')await page.screenshot({path:'cinematic-screenshots/'+lang.id+'-'+width+'-experience-'+slug+'.png',fullPage:true,animations:'disabled'});
    results.push({route,width,...dims});
   }
   const data={event:'page_view',page:'home',locale:lang.id};
   const headers={origin,'Content-Type':'application/json'};
   const rejected=await ctx.request.post(base+'/api/investor-events',{headers,data});assert.equal(rejected.status(),403);
   await page.locator('.investor-cookie-settings').click();
   const pageView=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/investor-events'&&r.request().method()==='POST'&&r.request().postDataJSON()?.event==='page_view');
   await page.getByRole('button',{name:lang.accept,exact:true}).click();
   await page.locator('[aria-labelledby="cookie-title"]').waitFor({state:'hidden'});
   const cookie=(await ctx.cookies()).find(c=>c.name==='site-cookie-consent');
   assert(cookie,'consent cookie was saved');
   const saved=JSON.parse(decodeURIComponent(cookie.value));
   assert.equal(saved.analytics,true,'explicit analytics opt-in recorded');
   assert.equal(saved.preferences,true,'optional language persistence consent recorded');
   const automatic=await pageView;
   assert.equal(automatic.status(),204,'real browser analytics accepted after opt-in');
   assert.deepEqual(Object.keys(automatic.request().postDataJSON()).sort(),['event','locale','page']);
   const consent=await ctx.request.post(base+'/api/investor-events',{headers,data});assert.equal(consent.status(),204,'fixture configured origin and consent accepted');
   assert.equal((await ctx.request.post(base+'/api/investor-events',{headers,data:{...data,phone:'fake'}})).status(),400);
   assert.equal((await ctx.request.post(base+'/api/investor-events',{headers:{...headers,origin:'https://example.invalid'},data})).status(),403);
   await page.locator('.investor-cookie-settings').click();await page.getByRole('button',{name:lang.reject,exact:true}).click();
   assert.equal((await ctx.request.post(base+'/api/investor-events',{headers,data})).status(),403);
   const denied=JSON.parse(decodeURIComponent((await ctx.cookies()).find(c=>c.name==='site-cookie-consent').value));
   assert.equal(denied.analytics,false);assert.equal(denied.marketing,false);assert.equal(denied.preferences,false);
   assert(!(await ctx.cookies()).some(c=>c.name==='site-language'));
   console.log('PASS investor experience and consent',lang.id,width);
  }finally{await ctx.close()}
 }
 }finally{fs.writeFileSync('cinematic-screenshots/investor-experience-results.json',JSON.stringify(results,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

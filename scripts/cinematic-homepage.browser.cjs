'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.env.CINEMATIC_TEST_BASE_URL||'http://127.0.0.1:3000';
const origin=new URL(base).origin;
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname),'fixture only; never use production');
const output='cinematic-screenshots';
fs.mkdirSync(output,{recursive:true});
const locales=[
  {id:'ar',path:'/',locale:'ar-SA',html:'ar',dir:'rtl',reject:'رفض الاختيارية',packages:'/packages'},
  {id:'en',path:'/en',locale:'en-US',html:'en',dir:'ltr',reject:'Reject optional',packages:'/en/packages'},
  {id:'zh',path:'/zh',locale:'zh-CN',html:'zh-Hans',dir:'ltr',reject:'拒绝可选项',packages:'/zh/packages'}
];
const viewports=[{width:320,height:640},{width:390,height:844},{width:768,height:1024},{width:1440,height:900},{width:1920,height:1080}];
(async()=>{
  const browser=await chromium.launch({headless:true});
  const results=[];
  try {
    for(const lang of locales)for(const viewport of viewports){
      const context=await browser.newContext({viewport,locale:lang.locale,reducedMotion:'reduce',deviceScaleFactor:1});
      await context.route('**/*',route=>{
        const url=new URL(route.request().url());
        return url.origin===origin?route.continue():route.abort();
      });
      const page=await context.newPage();
      const name=lang.id+'-'+viewport.width;
      const diagnostics=[];
      const capture=(kind,value)=>{if(diagnostics.length<40)diagnostics.push({kind,value:String(value).slice(0,700)});};
      page.on('pageerror',e=>capture('pageerror',e.message));
      page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')capture(m.type(),m.text());});
      page.on('requestfailed',r=>{if(new URL(r.url()).origin===origin)capture('requestfailed',new URL(r.url()).pathname+' '+r.failure()?.errorText);});
      page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===origin)capture('http_error',r.status()+' '+new URL(r.url()).pathname);});
      try {
        const response=await page.goto(base+lang.path,{waitUntil:'domcontentloaded',timeout:90000});
        assert.equal(response.status(),200,name);
        await page.locator('.cinematic-hero').waitFor();
        await page.evaluate(()=>document.fonts.ready);
        await page.locator('.cinematic-art img').evaluate(async img=>{await img.decode();if(!img.naturalWidth)throw Error('Local licensed poster did not load');});
        assert(await page.locator('.cinematic-art img').evaluate(img=>new URL(img.currentSrc).origin===location.origin),'same-origin media');
        const reject=page.getByRole('button',{name:lang.reject,exact:true});
        await reject.click({timeout:30000});
        await page.locator('[role="dialog"][aria-labelledby="cookie-title"]').waitFor({state:'hidden'});
        assert.equal(await page.locator('html').getAttribute('lang'),lang.html,name);
        assert.equal(await page.locator('html').getAttribute('dir'),lang.dir,name);
        assert.equal(await page.locator('h1').count(),1,name);
        assert.equal(await page.locator('.cinematic-secondary').getAttribute('href'),lang.packages,name);
        const consultation=await page.locator('.cinematic-primary').getAttribute('href');
        assert.match(consultation,/^https:\/\/wa\.me\/[1-9]\d{7,14}$/,name+' valid locale WhatsApp URL');
        assert.equal(consultation,await page.locator('#contact .action-primary').getAttribute('href'),name+' same locale advisor');
        assert.equal(await page.locator('.cinematic-primary').getAttribute('target'),'_blank');
        assert.equal(await page.locator('.cinematic-primary').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)',name+' gold CTA');
        assert.equal(await page.locator('.cinematic-primary').evaluate(e=>getComputedStyle(e).color),'rgb(17, 24, 39)');
        assert.notEqual(await page.locator('.cinematic-secondary').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)',name+' neutral secondary');
        assert.equal(await page.locator('.investor-footer-intro').count(),1,name+' single next-step card');
        const nextStep=page.locator('#journey .investor-footer-intro');
        assert.equal(await nextStep.count(),1,name+' next-step card in journey');
        assert.equal(await page.locator('.site-footer .investor-footer-intro').count(),0,name+' no duplicate footer card');
        assert.equal(await page.locator('#journey .cost-note').count(),0,name+' replaces marked note');
        assert.equal(await nextStep.locator('a').getAttribute('href'),consultation,name+' preserves localized consultation destination');
        assert.equal(await nextStep.locator('a').getAttribute('target'),'_blank');
        const nextStepGeometry=await nextStep.evaluate(el=>({afterStages:el.previousElementSibling?.classList.contains('journey-grid'),left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,scroll:el.scrollWidth,width:el.clientWidth,buttonHeight:el.querySelector('a').getBoundingClientRect().height}));
        assert(nextStepGeometry.afterStages&&nextStepGeometry.left>=-1&&nextStepGeometry.right<=viewport.width+1&&nextStepGeometry.scroll<=nextStepGeometry.width+1&&nextStepGeometry.buttonHeight>=44,name+' card location and responsive geometry');
        assert.equal(await page.locator('#contact').count(),1,name);
        assert.equal(await page.locator('#services').count(),1,name);
        const banner=page.locator('#formation-packages-banner');
        assert.equal(await banner.count(),1);
        const bannerLink=banner.locator('[data-formation-packages-cta]');
        assert.equal(await bannerLink.getAttribute('href'),lang.packages,name+' localized banner link');
        assert.equal(await bannerLink.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)');
        assert.equal(await banner.locator('[data-formation-category]').count(),3);
        assert.deepEqual(await banner.locator('[data-package-count]').evaluateAll(els=>els.map(e=>Number(e.dataset.packageCount)).sort((a,b)=>a-b)),[3,3,4]);
        const bounds=await banner.evaluate(e=>{
          const r=e.getBoundingClientRect();
          return {left:r.left,right:r.right,scroll:e.scrollWidth,width:e.clientWidth,
            cards:[...e.querySelectorAll('[data-formation-category]')].map(c=>({scroll:c.scrollWidth,width:c.clientWidth})),
            mesh:getComputedStyle(e.querySelector('[data-formation-packages-visual]'),'::before').backgroundImage};
        });
        assert(bounds.left>=-1&&bounds.right<=viewport.width+1&&bounds.scroll<=bounds.width+1,name+' banner overflow');
        assert(bounds.cards.every(c=>c.scroll<=c.width+1),name+' card text overflow');
        assert(bounds.mesh.includes('radial-gradient'),name+' mesh background');
        // Compare the same rendered DOM with and without the radius-only rules.
        // Removing only these declarations recreates the previous geometry without
        // changing CSS for cards, colors, layouts, fonts or any interaction.
        const verifyCornerRadius=async()=>{
          const result=await page.evaluate(()=>{
            const selectors='.site-header,.site-header .mobile-floating-nav-bar,.site-header .mobile-floating-menu,.site-header .mobile-floating-menu-link,.site-header .mobile-floating-menu-cta,.site-header .mobile-floating-menu-toggle,.site-header .language-switch,.site-header .language-switch a,.site-header .mobile-floating-header-languages,.site-header .mobile-floating-header-languages a,.site-header .desktop-nav a,.site-header .mobile-nav a,#main .cinematic-primary,#main .cinematic-secondary,#main .action-primary,#main .action-secondary,#main .btn-primary,#main .btn-secondary,#main .btn-gold,#main [data-formation-packages-cta],.conversion-chat-toggle';
            const nodes=[...document.querySelectorAll(selectors)].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
            const snapshot=()=>nodes.map(e=>{
              const r=e.getBoundingClientRect(),s=getComputedStyle(e);
              return {width:r.width,height:r.height,left:r.left,top:r.top,padding:s.padding,margin:s.margin,borderWidth:s.borderWidth,background:s.background,color:s.color,font:s.font,display:s.display,position:s.position,gap:s.gap};
            });
            const corners=nodes.map(e=>({selector:e.className,radii:['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius'].map(p=>getComputedStyle(e)[p])}));
            const before=snapshot(),rules=[];
            const scan=list=>{for(const rule of list){if(rule.selectorText&&rule.style&&rule.style.getPropertyValue('border-radius').trim()==='var(--discovery-card-radius)'&&(/\.site-header|\.cinematic-hero/.test(rule.selectorText))){rules.push([rule.style,rule.style.getPropertyValue('border-radius'),rule.style.getPropertyPriority('border-radius')]);}else if(rule.cssRules)scan(rule.cssRules);}};
            for(const sheet of document.styleSheets){try{scan(sheet.cssRules);}catch{}}
            let baseline;
            try{for(const [style] of rules)style.removeProperty('border-radius');baseline=snapshot();}
            finally{for(const [style,value,priority] of rules)style.setProperty('border-radius',value,priority);}
            return {before,baseline,corners,ruleCount:rules.length,arrowRadius:getComputedStyle(document.querySelector('#services .discovery-arrow')).borderTopLeftRadius};
          });
          assert(result.ruleCount>=2,name+' radius override rules found');
          assert(result.corners.length>=6,name+' visible header and homepage controls');
          for(const corner of result.corners)assert(corner.radii.every(v=>v==='20px'),name+' corner radius '+corner.selector+' '+corner.radii);
          assert.deepEqual(result.before,result.baseline,name+' no geometry, padding, colors or font changes');
          assert.equal(result.arrowRadius,'50%',name+' preserve round discovery arrow');
        };
        await verifyCornerRadius();
        const geometry=await page.evaluate(()=>{
          const hero=document.querySelector('.cinematic-hero');
          const title=hero.querySelector('h1');
          const cta=hero.querySelector('.cinematic-primary');
          const secondary=hero.querySelector('.cinematic-secondary');
          const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
          return {viewport:innerWidth,hero:rect(hero),title:rect(title),cta:rect(cta),secondary:rect(secondary),heroScroll:hero.scrollWidth,heroClient:hero.clientWidth,documentScroll:document.documentElement.scrollWidth,header:rect(document.querySelector('.site-header')),transition:getComputedStyle(cta).transitionDuration};
        });
        if(viewport.width===390||viewport.width===1440){
          await page.screenshot({path:path.join(output,name+'-hero.png'),animations:'disabled'});
          await page.screenshot({path:path.join(output,name+'-full.png'),fullPage:true,animations:'disabled'});
        }
        assert(geometry.heroScroll<=geometry.heroClient+1,name+' hero horizontal overflow');
        if(geometry.documentScroll>geometry.viewport+1){
          const overflow=await page.evaluate(()=>[...document.querySelectorAll('body *')].flatMap(el=>{
            const r=el.getBoundingClientRect(),s=getComputedStyle(el);
            if(!el.getClientRects().length||s.visibility==='hidden'||s.display==='none'||(r.left>=-1&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1))return [];
            return [{tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scroll:el.scrollWidth,client:el.clientWidth,overflowX:s.overflowX,position:s.position}];
          }).slice(0,60));
          console.error('HORIZONTAL_OVERFLOW '+name+' '+JSON.stringify({geometry,overflow}));
          await page.screenshot({path:path.join(output,name+'-overflow.png'),fullPage:true,animations:'disabled'});
        }
        assert(geometry.documentScroll<=geometry.viewport+1,name+' page horizontal overflow');
        for(const rect of [geometry.title,geometry.cta,geometry.secondary])assert(rect.left>=-1&&rect.right<=viewport.width+1,name+' clipped content');
        assert(geometry.cta.height>=44&&geometry.secondary.height>=44,name+' CTA target size');
        assert(geometry.title.top>=geometry.header.bottom-1,name+' heading obscured by navigation');
        assert.equal(geometry.transition,'0s',name+' reduced motion');
        const overlap=await page.evaluate(()=>{
          const floating=[...document.querySelectorAll('button[aria-controls]')].find(el=>el.classList.contains('bg-[#202a36]'));
          if(!floating)return [];
          const a=floating.getBoundingClientRect();
          return [...document.querySelectorAll('.cinematic-discover,.cinematic-tagline,.cinematic-actions a')].filter(el=>{
            const b=el.getBoundingClientRect();
            return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
          }).map(el=>el.className);
        });
        assert.deepEqual(overlap,[],name+' floating WhatsApp must not obscure hero links or tagline');
        if(viewport.width===390||viewport.width===1440){
          await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
          const axe=await page.evaluate(async()=>await window.axe.run('.cinematic-hero',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
          const violations=axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}));
          results.push({name,geometry,violations,incomplete:axe.incomplete.map(v=>v.id)});
          assert(!violations.some(v=>['critical','serious'].includes(v.impact)),name+' serious hero accessibility violations');
        }else results.push({name,geometry});
        if(viewport.width<=760){
          const toggle=page.locator('.mobile-floating-menu-toggle');
          await toggle.click();
          assert.equal(await toggle.getAttribute('aria-expanded'),'true',name);
          assert(await page.locator('.mobile-floating-menu').isVisible(),name);
          await verifyCornerRadius();
          const menuActive=page.locator('.mobile-floating-menu-link.is-active');
          const menuColors=await menuActive.evaluate(e=>({bg:getComputedStyle(e).backgroundColor,text:getComputedStyle(e).color,line:getComputedStyle(e,'::after').backgroundColor}));
          assert.deepEqual(menuColors,{bg:'rgb(32, 42, 54)',text:'rgb(255, 255, 255)',line:'rgb(184, 134, 11)'},name+' dark selected menu with gold underline');
          assert.equal(await page.locator('.mobile-floating-menu-cta').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(32, 42, 54)');
          if(viewport.width===390)await page.screenshot({path:path.join(output,name+'-menu.png'),animations:'disabled'});
          await page.keyboard.press('Escape');
          assert.equal(await toggle.getAttribute('aria-expanded'),'false',name);
        }
        // Intercept the navigation locally: no real WhatsApp traffic or messages.
        await context.route(consultation,route=>route.fulfill({status:200,contentType:'text/plain',body:'WhatsApp fixture'}));
        const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('.cinematic-primary').click()]);
        await popup.waitForLoadState('domcontentloaded');
        assert.equal(popup.url(),consultation,name+' direct consultation route');
        await popup.close();
        if(viewport.width===390||viewport.width===1440){
          const serviceCards=page.locator('#services .service-card.discovery-card');
          assert.equal(await serviceCards.count(),6);
          assert.equal(await page.locator('.entry-route-card.discovery-card').count(),3);
          assert((await serviceCards.first().evaluate(e=>getComputedStyle(e).backgroundImage)).includes('radial-gradient'));
          assert(await serviceCards.first().locator('.discovery-arrow svg').count());
          await page.locator('#services .discovery-grid').screenshot({path:path.join(output,name+'-discovery-services.png'),animations:'disabled'});
          await banner.scrollIntoViewIfNeeded();
          await banner.screenshot({path:path.join(output,name+'-formation-banner.png'),animations:'disabled'});
          const bannerAxe=await page.evaluate(async()=>await window.axe.run('#formation-packages-banner',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
          assert(!bannerAxe.violations.some(v=>['critical','serious'].includes(v.impact)),name+' banner accessibility: '+JSON.stringify(bannerAxe.violations.map(v=>v.id)));
          await Promise.all([page.waitForURL(base+lang.packages),bannerLink.click()]);
          // Dev-server connections may remain active after the page is ready.
          // Require the rendered category and the existing interaction assertions.
          await page.locator('.license-category-grid').waitFor({state:'visible'});
          if(viewport.width===1440){
            const active=page.locator('.desktop-nav a[aria-current="page"]');
            await active.waitFor();
            assert.equal(await active.getAttribute('href'),lang.packages);
            assert((await active.evaluate(e=>getComputedStyle(e).boxShadow)).includes('184, 134, 11'));
          }
          const category=page.locator('.license-category-card').first();
          await category.waitFor();
          await page.mouse.move(0,0);
          assert.equal(await category.locator('.discovery-arrow').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(32, 42, 54)',name+' default charcoal arrow');
          await category.hover();
          assert.equal(await category.locator('.discovery-arrow').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)',name+' interactive gold arrow');
          await page.mouse.move(0,0);
          assert.equal(await category.locator('.discovery-number').evaluate(e=>getComputedStyle(e).color),'rgb(184, 134, 11)');
          assert.equal(await page.locator('.license-category-card.discovery-card').count(),3);
          assert((await category.evaluate(e=>getComputedStyle(e).backgroundImage)).includes('radial-gradient'));
          await page.locator('.license-category-grid').screenshot({path:path.join(output,name+'-discovery-categories.png'),animations:'disabled'});
          const selected=page.locator('.license-offer[aria-pressed="true"]');
          // Development SSR can display the button before React attaches handlers.
          // Wait for the rendered category above, then retry a lost pre-hydration click only
          // while the original category button remains present.
          for(let attempt=0;attempt<3;attempt++){
            if(await selected.count())break;
            await category.click();
            try{await selected.waitFor({state:'visible',timeout:2000});break;}catch(error){if(attempt===2)throw error;}
          }
          await page.mouse.move(0,0);
          const back=page.locator('.license-back');
          assert.equal(await back.locator('svg.package-arrow[data-direction="back"]').count(),1);
          assert(!/[↩↪🔙]/u.test(await back.innerText()),'no emoji return icon');
          const backTransform=await back.locator('svg').evaluate(e=>getComputedStyle(e).transform);
          assert.equal(backTransform,lang.id==='ar'?'none':'matrix(-1, 0, 0, -1, 0, 0)');
          await back.click();
          await category.waitFor();
          assert.equal(await category.locator('svg.package-arrow[data-direction="forward"]').count(),1);
          await category.click();
          await selected.waitFor();
          if(viewport.width===390)await page.screenshot({path:path.join(output,name+'-package-selection.png'),fullPage:true,animations:'disabled'});
          assert.equal(await selected.evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(184, 134, 11)');
          assert.equal(await selected.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
          assert.equal(await selected.locator('.discovery-choice-marker').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)');
          assert.equal(await page.locator('.license-detail>button').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)');
          if(await page.locator('.license-offer[aria-pressed="false"]').count()){
            // Use a stable index: the previous aria-pressed=false locator
            // changed identity as soon as the selected state updated.
            const next=page.locator('.license-offer').nth(1);
            await next.click();
            await page.locator('.license-offer').nth(1).and(page.locator('[aria-pressed="true"]')).waitFor();
            assert.equal(await next.getAttribute('aria-pressed'),'true');
          }
          assert.equal(await page.locator(".investor-package-compare,.investor-compare-scroll").count(),0,name+" no redundant comparison");
          assert.equal(await page.locator(".license-offer").count(),4);
          await page.locator(".license-offer").nth(2).click();
          assert.equal(await page.locator(".license-offer").nth(2).getAttribute("aria-pressed"),"true");
          await page.locator('.license-detail>button').click();
          await page.locator('.package-form button[type="submit"]').waitFor();
          assert.equal(await page.locator(".investor-wizard-steps li[aria-current=step]").count(),1);
          assert.equal(await page.locator('.package-form .package-secondary svg.package-arrow[data-direction="back"]').count(),1);
          assert.equal(await page.locator('.package-form button[type="submit"] svg.package-arrow[data-direction="forward"]').count(),1);
          await page.screenshot({path:path.join(output,name+'-package.png'),fullPage:true,animations:'disabled'});
          await page.goto(base+(lang.id==='ar'?'':'/'+lang.id)+'/services/company-formation',{waitUntil:'domcontentloaded'});
          await page.locator('.service-related-grid .discovery-card').first().waitFor({state:'visible'});
          const related=page.locator('.service-related-grid .discovery-card');
          assert.equal(await related.count(),3);
          assert((await related.first().evaluate(e=>getComputedStyle(e).backgroundImage)).includes('radial-gradient'));
          await page.locator('.service-related-grid').screenshot({path:path.join(output,name+'-discovery-related.png'),animations:'disabled'});
          const target=await related.first().getAttribute('href');
          await Promise.all([page.waitForURL(base+target),related.first().click()]);
          await page.goto(base+(lang.id==='ar'?'':'/'+lang.id)+'/services/premium-residency',{waitUntil:'domcontentloaded'});
          const assessment=page.locator('#assessment');
          await assessment.waitFor();
          await page.locator('#assessment[data-ready="true"]').waitFor({state:'visible',timeout:30000});
          assert(await assessment.locator('button[type="submit"]').isEnabled(),name+' assessment hydrated');
          assert.equal(await assessment.locator('select').count(),3);
          for(const select of await assessment.locator('select').all())assert.equal(await select.evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(184, 134, 11)');
          assert.equal(await assessment.locator('button[type="submit"]').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)');
          await assessment.locator('select').nth(0).selectOption('investor');
          await assessment.locator('select').nth(1).selectOption('inside');
          await assessment.locator('select').nth(2).selectOption('soon');
          await assessment.locator('button[type="submit"]').click();
          await assessment.locator('a.action-primary').waitFor();
          assert.equal(await assessment.locator('a.action-primary').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(184, 134, 11)');
          await assessment.scrollIntoViewIfNeeded();
          await page.screenshot({path:path.join(output,name+'-residency.png'),fullPage:true,animations:'disabled'});
        }
        console.log('PASS',name);
      }catch(error){
        console.error('BROWSER_FAILURE '+JSON.stringify({name,url:page.url(),diagnostics,document:await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir,dialog:document.querySelector('[aria-labelledby="cookie-title"]')?.textContent||null,buttons:[...document.querySelectorAll('button')].slice(0,20).map(b=>b.textContent),scripts:[...document.scripts].map(s=>s.getAttribute('src')).filter(Boolean).slice(0,25),consentPresent:document.cookie.includes('site-cookie-consent=')})).catch(()=>null)}));
        await page.screenshot({path:path.join(output,name+'-failure.png'),fullPage:true}).catch(()=>{});
        throw error;
      }finally{await context.close();}
    }
  }finally{
    fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});

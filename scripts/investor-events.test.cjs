'use strict';
const assert=require('node:assert/strict');
const {parseConsent,allowsLanguagePreference,publicPage,validateInvestorSignal,aiReferralSource,validateAiReferral,localeMeasurementStart}=require('../.investor-test-build/investor-events.js');
const consent={version:2,necessary:true,analytics:true,marketing:false};
assert(parseConsent(JSON.stringify(consent)));
assert(parseConsent(encodeURIComponent(JSON.stringify(consent))));
assert(!parseConsent(JSON.stringify({...consent,version:1})));
assert(!parseConsent(JSON.stringify({...consent,analytics:false})));
assert(!parseConsent('bad'));
assert.equal(publicPage('/en/services/company-formation'),'company-formation');
assert.equal(publicPage('/zh/insights/a-guide'),'insight');
for(const lang of ['','/en','/zh']){
 assert.equal(publicPage(lang+'/guides/company-formation-timeline'),'company-formation-timeline');
 assert.equal(publicPage(lang+'/guides/saudi-arabia-vs-uae-company-formation'),'saudi-arabia-vs-uae-company-formation');
}
for(const lang of ['','/en','/zh'])assert.equal(publicPage(lang+'/guides/chinese-investor-guide'),'chinese-investor-guide');
assert.equal(publicPage('/en/services/corporate-banking'),'corporate-banking');
assert.equal(publicPage('/ar/admin'),null);
assert.equal(publicPage('/admin/dashboard'),null);
assert.equal(publicPage('/en/packages?phone=123'),null);
const signal={event:'whatsapp_click',page:'home',locale:'ar'};
assert.deepEqual(validateInvestorSignal(signal),signal);
assert.deepEqual(validateInvestorSignal({event:'page_view',page:'company-formation-timeline',locale:'en'}),{event:'page_view',page:'company-formation-timeline',locale:'en'});
assert.deepEqual(validateInvestorSignal({event:'call_click',page:'saudi-arabia-vs-uae-company-formation',locale:'zh'}),{event:'call_click',page:'saudi-arabia-vs-uae-company-formation',locale:'zh'});
assert.equal(validateInvestorSignal({...signal,phone:'123'}),null);
assert.equal(validateInvestorSignal({...signal,page:'/en/insights/test'}),null);
assert.equal(validateInvestorSignal({...signal,event:'lead_saved'}),null);
assert.equal(aiReferralSource('chatgpt.com'),'chatgpt.com');
assert.equal(aiReferralSource('www.perplexity.ai'),'www.perplexity.ai');
assert.equal(aiReferralSource('evil.example'),null);
assert.deepEqual(validateAiReferral({event:'ai_referral',page:'company-formation-timeline',locale:'en',source:'claude.ai'}),{page:'company-formation-timeline',locale:'en',source:'claude.ai'});
assert.equal(validateAiReferral({event:'ai_referral',page:'home',locale:'ar',source:'https://chatgpt.com/c/secret'}),null,'full referrer URL must be rejected');
assert.equal(validateAiReferral({event:'ai_referral',page:'home',locale:'ar',source:'chatgpt.com',referrer:'https://chatgpt.com/c/secret'}),null);
for(const lang of ['ur','hi','bn']){
 assert.equal(publicPage('/'+lang),'home');
 assert.equal(publicPage('/'+lang+'/packages'),'packages');
 assert.equal(publicPage('/'+lang+'/services/corporate-banking'),'corporate-banking');
 assert.equal(publicPage('/'+lang+'/guides/corporate-bank-account'),'corporate-bank-account');
 assert.deepEqual(validateInvestorSignal({event:'page_view',page:'corporate-bank-account',locale:lang}),{event:'page_view',page:'corporate-bank-account',locale:lang});
 assert.deepEqual(validateInvestorSignal({event:'whatsapp_click',page:'home',locale:lang}),{event:'whatsapp_click',page:'home',locale:lang});
 assert.equal(localeMeasurementStart[lang],'2026-12-29','measurement start documented per new locale');
}
assert.equal(validateInvestorSignal({event:'page_view',page:'home',locale:'fr'}),null);
console.log('PASS closed vocabulary and explicit fresh analytics consent');

assert.equal(allowsLanguagePreference(JSON.stringify({...consent,preferences:true})),true);
assert.equal(allowsLanguagePreference(JSON.stringify({...consent,preferences:false})),false);
assert.equal(allowsLanguagePreference(JSON.stringify(consent)),false);
assert.equal(allowsLanguagePreference(null),false);

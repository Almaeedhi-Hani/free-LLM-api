'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {auditPublicSitemap,PUBLIC_PATHS}=require('./public-sitemap-audit.cjs');
const origin='https://example.test';
const baseline=PUBLIC_PATHS;
const extras=['/insights','/insights/saudi-company-formation'];
const sitemap=paths=>'<urlset>'+paths.map(path=>'<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>';
const result=auditPublicSitemap(sitemap([...baseline,...extras]),origin,baseline);
assert.equal(result.baseline,27);
for(const path of ['/faq','/en/faq','/zh/faq'])assert(baseline.includes(path));
assert.throws(()=>auditPublicSitemap(sitemap(baseline.filter(p=>p!=='/zh/faq')),origin,baseline),/Missing baseline/);
assert.equal(result.total,29);
assert.deepEqual(result.extra.map(x=>x.path),extras);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline.slice(1),...extras]),origin,baseline),/Missing baseline/);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline,'/admin/dashboard']),origin,baseline),/non-editorial/);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline,...extras,...extras]),origin,baseline),/Duplicate/);
assert.throws(()=>auditPublicSitemap(sitemap([...baseline,'https://evil.test/hijack']),origin,baseline),/Sitemap must contain only canonical-origin/);
const smoke=fs.readFileSync('scripts/check-public-seo.cjs','utf8');
assert(smoke.includes('auditPublicSitemap(sitemap,canonicalBase,baselinePaths)'));
assert(smoke.includes('for(const extra of audited.extra)'),'every extra URL must receive a real HTTP validation');
assert(!smoke.includes('length, 24'),'no hardcoded sitemap total');
console.log('PASS dynamic sitemap: 27 base URLs + growing published insights, no duplicates, no external URLs, all extra URLs must be HTTP checked');

async function checkReader(){
 const {createReader,verifyRevision}=require('./check-public-copy.cjs');
 const response=(status,header,body='ok')=>new Response(body,{status,headers:header===undefined?{}:{'Retry-After':header}});
 const mock=(responses,options={})=>{
  const delays=[],calls=[];
  const reader=createReader({origin,fetchImpl:async(url,init)=>{
   calls.push(url);assert.equal(init.method,'GET');assert(responses.length,'unexpected extra retry');return responses.shift();
  },wait:async ms=>delays.push(ms),...options});
  return {...reader,delays,calls};
 };
 const ok=mock([response(429,'3'),response(200)]);
 assert.equal(await ok.read('/api/health'),'ok');assert.deepEqual(ok.delays,[3000]);assert.equal(ok.calls.length,2);
 assert.deepEqual(ok.retries,[{path:'/api/health',initial:429,final:200}]);
 const missing=mock([response(429),response(200)]);
 await missing.read('/api/health');assert.deepEqual(missing.delays,[10000]);
 const exceeded=mock([response(429,'61')]);await assert.rejects(exceeded.read('/api/health'),/Retry-After exceeds scan budget/);assert.equal(exceeded.calls.length,1);assert.deepEqual(exceeded.delays,[]);
 const persistent=mock([response(429,'1'),response(429,'1')]);await assert.rejects(persistent.read('/api/health'),/api\/health/);assert.equal(persistent.calls.length,2);
 const exhausted=mock([response(429,'1')],{maxRetries:0});await assert.rejects(exhausted.read('/api/health'));assert.equal(exhausted.calls.length,1);
 const forbidden=mock([response(403)]);await assert.rejects(forbidden.read('/private'));assert.equal(forbidden.calls.length,1);
 const transient=mock([response(503),response(200)]);await transient.read('/page');assert.deepEqual(transient.delays,[1500]);
 const mismatch=mock([response(200,undefined,JSON.stringify({status:'ok',revision:'old'}))]);
 await assert.rejects(verifyRevision(mismatch.read,'new'),/revision changed/);
 console.log('PASS production copy scan honors bounded Retry-After, preserves failure and revision checks, and never retries forbidden responses');
}
checkReader().catch(e=>{console.error(e);process.exitCode=1});

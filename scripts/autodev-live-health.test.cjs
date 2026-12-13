'use strict';
const assert=require('node:assert/strict');
const {PUBLIC_PATHS}=require('./public-sitemap-audit.cjs');
const {SITE,SERVICES,links,run}=require('./autodev-live-health.cjs');
const missing='/zh/insights/missing-guide',good='/en/faq';
assert.equal(SERVICES.length,18);
assert.deepEqual(links('<main><a href="/en/faq#answer">Good</a><script><a href="/zh/insights/fake">internal</a></script><a href="https://evil.test/faq">Other</a><a href="/admin">Admin</a></main>',SERVICES[0]),[good]);
const xml='<urlset>'+PUBLIC_PATHS.map(p=>'<url><loc>'+SITE+p+'</loc></url>').join('')+'</urlset>';
const response=(status,text)=>({status,ok:status===200,text:async()=>text});
async function fixture(mode){
 const calls=[];
 const result=await run({wait:async()=>{},fetchImpl:async(url,options)=>{
  assert.equal(options.redirect,'manual');
  assert(url.startsWith(SITE+'/'));calls.push(url);
  const p=url.slice(SITE.length);
  if(p==='/sitemap.xml')return response(200,xml);
  if(p===good)return response(mode==='unavailable'||mode==='transient'&&calls.filter(x=>x===url).length===1?503:200,'<main>FAQ</main>');
  if(p===missing)return response(404,'not found');
  assert(SERVICES.includes(p));
  return response(200,'<main><a href="'+good+'">FAQ</a>'+(mode==='broken'?'<a href="'+missing+'">Missing guide</a>':'')+'</main>');
 }});
 assert(calls.length<=52);
 return result;
}
(async()=>{
 const clean=await fixture('clean');
 assert.equal(clean.status,'verified_clean');assert.equal(clean.verified,18);assert.equal(clean.distinct_links,1);
 const bad=await fixture('broken');assert.equal(bad.status,'findings');assert.equal(bad.missing[0].path,missing);assert.equal(bad.missing[0].from.length,18);
 const partial=await fixture('unavailable');assert.equal(partial.status,'incomplete');assert.deepEqual(partial.unavailable,[good]);
 const recovered=await fixture('transient');assert.equal(recovered.status,'verified_clean');assert.deepEqual(recovered.recovered,[good]);assert.equal(recovered.retry_attempts,1);assert.equal(partial.retry_attempts,1);assert.equal(bad.retry_attempts,0);
 console.log('PASS W06 bounded read-only recovery; persistent failures and real missing links remain blocked');
 console.log('PASS W06 live link health: 18 service pages, own-origin only, missing targets distinct from unavailable, no writes');
})().catch(e=>{console.error(e);process.exitCode=1});

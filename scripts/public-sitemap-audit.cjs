'use strict';
const assert=require('node:assert/strict');
const SERVICE_SLUGS=Object.freeze(['misa-license','company-formation','corporate-banking','contract-drafting','premium-residency','investment-funds']);
const PUBLIC_PATHS=Object.freeze(['','/packages','/faq',...SERVICE_SLUGS.map(s=>'/services/'+s)].flatMap(p=>['ar','en','zh'].map(l=>(l==='ar'?'':'/'+l)+p||'/')));
/** Audit all 27 localized core URLs and every published insight.
 * Keep a common baseline for quality monitoring and SEO verification. */
function auditPublicSitemap(xml,canonicalBase,expectedPaths=PUBLIC_PATHS){
 assert(typeof xml==='string'&&/<urlset(?:\s|>)/i.test(xml),'Invalid sitemap document');
 const entries=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1].replace(/&amp;/g,'&'));
 const expected=new Set(expectedPaths.map(x=>new URL(x,canonicalBase).href));
 const seen=new Set();
 const extra=[];
 for(const candidate of entries){
  let url;
  try{url=new URL(candidate)}catch{throw Error('Invalid sitemap URL: '+candidate)}
  assert.equal(url.origin,new URL(canonicalBase).origin,'Sitemap must contain only canonical-origin URLs');
  assert(!url.search&&!url.hash,'Sitemap URLs must not contain query strings or fragments');
  assert(!seen.has(url.href),'Duplicate sitemap entry: '+url.href);
  seen.add(url.href);
  if(expected.has(url.href))continue;
  assert(/^\/(?:(?:en|zh)\/)?insights(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(url.pathname),
   'Unexpected non-editorial sitemap route: '+url.pathname);
  extra.push({url:url.href,path:url.pathname});
 }
 for(const expectedUrl of expected)assert(seen.has(expectedUrl),'Missing baseline public URL: '+expectedUrl);
 return {total:entries.length,baseline:expected.size,extra};
}
module.exports={auditPublicSitemap,PUBLIC_PATHS,SERVICE_SLUGS};

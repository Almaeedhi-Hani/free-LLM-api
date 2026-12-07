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

// Validate the actual rendered guide, not a model's schema suggestion.
// Only published insight destinations are admitted as local guide links.
function auditGuideMarkup(html,path,canonicalBase,publishedPaths,{reportMissingLinks=false}={}){
 assert(typeof html==='string'&&Array.isArray(publishedPaths),'Guide markup and sitemap inventory required');
 assert(/^\/(?:(?:en|zh)\/)?insights\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path),'Expected a published guide detail route');
 const prefix=path.startsWith('/en/')?'/en':path.startsWith('/zh/')?'/zh':'';
 const expected=[prefix||'/',prefix+'/insights',path].map(p=>new URL(p,canonicalBase).href);
 const schemas=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{
  const data=JSON.parse(m[1]);return Array.isArray(data)?data:Array.isArray(data?.['@graph'])?data['@graph']:[data];
 });
 const breadcrumbs=schemas.filter(x=>x?.['@type']==='BreadcrumbList');
 assert.equal(breadcrumbs.length,1,path+' exactly one breadcrumb schema');
 const items=breadcrumbs[0].itemListElement;
 assert(Array.isArray(items)&&items.length===3,path+' breadcrumb depth');
 items.forEach((item,index)=>{
  assert.equal(item['@type'],'ListItem',path+' breadcrumb item type');
  assert.equal(item.position,index+1,path+' breadcrumb position');
  assert(typeof item.name==='string'&&item.name.trim(),path+' breadcrumb label');
  assert.equal(item.item,expected[index],path+' breadcrumb URL');
 });
 const articles=schemas.filter(x=>x?.['@type']==='Article');
 assert.equal(articles.length,1,path+' exactly one article schema');
 assert.equal(articles[0].url,expected[2],path+' article URL');
 assert.equal(articles[0].inLanguage,prefix==='/zh'?'zh-Hans':prefix==='/en'?'en':'ar',path+' article language');
 const canonical=(html.match(/<link rel="canonical" href="([^"]+)"/)||[])[1];
 assert.equal(canonical,expected[2],path+' guide canonical');
 const published=new Set(publishedPaths.map(p=>new URL(p,canonicalBase).pathname));
 assert(published.has(prefix+'/insights'),path+' guide hub missing from sitemap');
 const missingLinks=[];
 for(const m of html.matchAll(/<a\b[^>]*\shref="([^"]*)"[^>]*>/gi)){
  let url;try{url=new URL(m[1].replace(/&amp;/g,'&'),expected[2]);}catch{continue;}
  if(url.origin!==new URL(canonicalBase).origin)continue;
  if(/^\/(?:(?:en|zh)\/)?insights(?:\/|$)/.test(url.pathname)&&!published.has(url.pathname)){
   if(!reportMissingLinks)assert.fail(path+' link to unpublished insight '+url.pathname);
   missingLinks.push(url.pathname);
  }
 }
 return reportMissingLinks?Array.from(new Set(missingLinks)):true;
}

module.exports={auditPublicSitemap,auditGuideMarkup,PUBLIC_PATHS,SERVICE_SLUGS};

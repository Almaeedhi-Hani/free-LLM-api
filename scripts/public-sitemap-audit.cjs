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

// A localized alternate must refer to the same public path in a language
// actually present in the route inventory. Checking every member against the
// identical set also checks reciprocity. No guessed translation URLs.
function expectedAlternates(path,origin,publishedPaths){
 const local=path.replace(/^\/(?:en|zh)(?=\/|$)/,'')||'/';
 const available=new Set(publishedPaths.map(p=>new URL(p,origin).href));
 const core=PUBLIC_PATHS.includes(path);
 const result={};
 for(const [lang,prefix] of [['ar',''],['en','/en'],['zh-hans','/zh']]){
  const target=prefix+(local==='/'?'':local)||'/';
  const url=new URL(target,origin).href;
  if(available.has(url))result[lang]=url;
 }
 if(core)result['x-default']=new URL(local,origin).href;
 return result;
}
function alternateFailures(html,path,origin,publishedPaths){
 const expected=expectedAlternates(path,origin,publishedPaths),actual=new Map(),failures=[];
 // RSC scripts and JSON-LD may carry serialized markup, not document
 // link elements. Do not interpret comments or raw-text elements as links.
 const markup=html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 for(const [tag] of markup.matchAll(/<link\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)){
  const attrs=Object.fromEntries([...tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/g)].map(m=>[m[1].toLowerCase(),(m[2]??m[3]??m[4]).replace(/&amp;/g,'&')]));
  if(!attrs.rel?.split(/\s+/).includes('alternate')||!attrs.hreflang)continue;
  const lang=attrs.hreflang.toLowerCase();
  // RootLayout advertises the locale-specific plain-text knowledge feed.
  // This is a different media representation, not an HTML language alternate.
  // Exclude only the explicit known feed; an arbitrary relative page still fails.
  const feedLocale={'ar':'ar','en':'en','zh-hans':'zh'}[lang];
  if(attrs.type==='text/plain'&&feedLocale&&attrs.href==='/llms/'+feedLocale+'.txt')continue;
  let href;
  try{href=new URL(attrs.href).href;}catch{failures.push('invalid:'+lang+':'+(attrs.href===undefined?'missing_href':attrs.href.startsWith('/')?'relative_href':'malformed_href'));continue;}
  if(actual.has(lang))failures.push('duplicate:'+lang);
  actual.set(lang,href);
 }
 for(const [lang,url] of Object.entries(expected))if(actual.get(lang)!==url)failures.push('missing_or_wrong:'+lang);
 for(const lang of actual.keys())if(!Object.hasOwn(expected,lang))failures.push('unexpected:'+lang);
 return failures;
}

// Check all localized public content namespaces, including unexpected nested
// routes. Exclude non-content endpoints, external origins and in-page anchors.
function inventoryContentLinks(html,path,origin){
 const own=new URL(path,origin),links=new Set();
 for(const m of html.matchAll(/<a\b[^>]*\shref="([^"]*)"[^>]*>/gi)){
  let url;try{url=new URL(m[1].replace(/&amp;/g,'&'),own);}catch{continue;}
  if(url.origin!==own.origin)continue;
  const local=url.pathname.replace(/\/$/,'')||'/';
  if(/^\/(?:en|zh)?$/.test(local)||/^\/(?:(?:en|zh)\/)?(?:services|packages|faq|insights)(?:\/|$)/.test(local))links.add(local);
 }
 return [...links];
}
function missingContentLinks(html,path,origin,publishedPaths){
 const published=new Set(publishedPaths.map(p=>new URL(p,origin).pathname.replace(/\/$/,'')||'/'));
 return inventoryContentLinks(html,path,origin).filter(p=>!published.has(p));
}

// Audit selected package HTML, not merely a URL string in a JSON-LD script.
function packageOfferLinkFailures(html,path,origin,slug){
 const schema=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{
  const j=JSON.parse(m[1]);return Array.isArray(j?.['@graph'])?j['@graph']:[j];
 });
 const items=schema.filter(s=>s?.['@type']==='CollectionPage').flatMap(s=>s.mainEntity?.itemListElement||[]);
 const destination=new URL(path,origin).href+'?offer='+slug+'#'+slug;
 const item=items.find(s=>s.url===destination&&s.item?.offers?.url===destination);
 if(!item)return ['offer_destination_missing'];
 const markup=html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 // The selected detail is nested in the package-page section, so an outer
 // section match can consume it. Locate the exact opening tag independently.
 const opening=[...markup.matchAll(/<section\b[^>]*>/gi)].filter(m=>m[0].includes('id="'+slug+'"')&&m[0].includes('class="license-detail"'));
 if(opening.length!==1)return ['offer_detail_missing'];
 const body=markup.slice(opening[0].index+opening[0][0].length).split('</section>')[0];
 const decode=s=>String(s).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
 const plain=decode(body.replace(/<[^>]*>/g,' '));
 const failures=[];for(const field of [item.item.name,item.item.description,item.item.offers.description])if(typeof field!=='string'||!field||!plain.includes(decode(field)))failures.push('offer_copy_mismatch');
 const price=(body.match(/<strong\b[^>]*class="license-big-price"[^>]*>([\s\S]*?)<\/strong>/)||[])[1]||'';
 const numeric=price.replace(/<[^>]*>/g,'').replace(/[^0-9]/g,'');
 if(!numeric||Number(numeric)!==item.item.offers.price||item.item.offers.priceCurrency!=='SAR')failures.push('offer_price_mismatch');
 const canonical=(html.match(/<link rel="canonical" href="([^"]+)"/)||[])[1];
 if(canonical!==new URL(path,origin).href)failures.push('offer_canonical_mismatch');
 return failures;
}

// Article citations must be displayed in the guide's reference panel.
 // Serialized RSC content and script text are not visible references.
function guideCitationFailures(html){
 const articles=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{
  const data=JSON.parse(m[1]);return Array.isArray(data)?data:Array.isArray(data?.['@graph'])?data['@graph']:[data];
 }).filter(s=>s?.['@type']==='Article');
 const markup=html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const panels=[...markup.matchAll(/<aside\b[^>]*\bclass="[^"]*\bservice-reference-panel\b[^"]*"[^>]*>([\s\S]*?)<\/aside>/gi)].map(m=>m[1]);
 const visible=new Set();
 const normalized=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}};
 for(const panel of panels)for(const m of panel.matchAll(/<a\b[^>]*\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)){
  if(!m[2].replace(/<[^>]*>/g,'').trim())continue;
  const href=normalized(m[1].replace(/&amp;/g,'&'));if(href)visible.add(href);
 }
 const failures=[];
 for(const article of articles){
  if(article.citation===undefined)continue;
  if(!Array.isArray(article.citation)){failures.push('invalid_citation_list');continue;}
  const seen=new Set();
  for(const source of article.citation){
   const href=typeof source==='string'?normalized(source):null;
   if(!href||!visible.has(href))failures.push('citation_not_visible');
   if(href&&seen.has(href))failures.push('duplicate_citation');
   if(href)seen.add(href);
  }
 }
 return failures;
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
 const missingLinks=missingContentLinks(html,path,canonicalBase,publishedPaths);
 if(!reportMissingLinks&&missingLinks.length){
  const first=missingLinks[0],kind=/^\/(?:(?:en|zh)\/)?insights(?:\/|$)/.test(first)?'insight':'content';
  assert.fail(path+' link to unpublished '+kind+' '+first);
 }
 return reportMissingLinks?Array.from(new Set(missingLinks)):true;
}


function coreLinkEvidence(html,path,origin){
 const own=new URL(path,origin),links=inventoryContentLinks(html,path,origin),contextual=[];
 const schemas=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{
  const data=JSON.parse(m[1]);return Array.isArray(data)?data:Array.isArray(data?.['@graph'])?data['@graph']:[data];
 });
 const markup=html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 for(const m of markup.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)){
  const field=(m[1].match(/\sdata-service-context="([^"]+)"/)||[])[1],href=(m[1].match(/\shref="([^"]+)"/)||[])[1];
  if(!field||!href)continue;
  const anchor=m[2].replace(/<[^>]*>/g,'').trim();
  try{const target=new URL(href.replace(/&amp;/g,'&'),own);if(target.origin===own.origin)contextual.push({field,path:target.pathname,anchor});}catch{}
 }
 return {links,schemas,contextual};
}
function contextualLinkFailures(evidence,path){
 const prefix=path.startsWith('/en/')?'/en':path.startsWith('/zh/')?'/zh':'';
 const local=path.slice(prefix.length);
 const expected=local==='/services/company-formation'?[['prepare','/services/misa-license'],['budget','/packages'],['answer','/services/corporate-banking']]:
  local==='/services/misa-license'?[['budget','/services/company-formation'],['insight','/services/premium-residency'],['insight','/services/corporate-banking']]:[];
 const links=evidence.contextual||[];
 return expected.filter(([field,route])=>links.filter(l=>l.field===field&&l.path===prefix+route&&typeof l.anchor==='string'&&l.anchor.trim()).length!==1).map(([field,route])=>'contextual:'+field+':'+prefix+route);
}
// The guide page's Article citation list is derived from reviewed sources
// actually displayed in its reference panel. No extra network reads.
function hasVisibleReviewedGuideCitation(html){
 const articles=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{
  const data=JSON.parse(m[1]);return Array.isArray(data)?data:Array.isArray(data?.['@graph'])?data['@graph']:[data];
 }).filter(s=>s?.['@type']==='Article');
 return articles.length===1&&Array.isArray(articles[0].citation)&&articles[0].citation.length>0&&guideCitationFailures(html).length===0&&articles[0].citation.every(source=>{
  try{const u=new URL(source);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}
 });
}
function contextualGuideLinkEvidence(core,reviewedGuidePaths){
 const eligible=new Set(reviewedGuidePaths),results=[];
 for(const prefix of ['', '/en','/zh'])for(const [service,guide] of [['company-formation','saudi-company-legal-structure'],['misa-license','misa-registration-process-guide']]){
  const path=prefix+'/services/'+service,target=prefix+'/insights/'+guide;
  const links=(core.get(path)?.contextual||[]).filter(l=>l.path===target);
  const expected=eligible.has(target);
  const matches=links.filter(l=>l.field==='insight'&&typeof l.anchor==='string'&&l.anchor.trim());
  results.push({path,target,expected,found:links.length,ok:expected?links.length===1&&matches.length===1:links.length===0});
 }
 return results;
}
function auditCoreEvidence(evidence,path,origin,publishedPaths,{reportMissingLinks=false}={}){
 const published=new Set(publishedPaths.map(p=>new URL(p,origin).pathname.replace(/\/$/,'')||'/'));
 const prefix=path.startsWith('/en/')||path==='/en'?'/en':path.startsWith('/zh/')||path==='/zh'?'/zh':'';
 const local=path.slice(prefix.length)||'/';
 const failures=evidence.links.filter(x=>!published.has(x)).map(x=>'unpublished:'+x);
 const required=local==='/'?['/services/company-formation','/services/misa-license','/services/corporate-banking','/packages','/insights']:
  local==='/services/company-formation'?['/','/services/misa-license','/services/corporate-banking','/packages']:
  local==='/services/misa-license'?['/','/services/company-formation','/packages','/insights']:[];
 for(const route of required){
  const target=prefix+(route==='/'?'':route)||'/';
  if(published.has(target)&&!evidence.links.includes(target))failures.push('missing:'+target);
 }
 if(local.startsWith('/services/')){
  const expected=[prefix||'/',path].map(x=>new URL(x,origin).href);
  const bc=evidence.schemas.filter(s=>s?.['@type']==='BreadcrumbList');
  assert.equal(bc.length,1,path+' service breadcrumb schema');
  assert.equal(bc[0].itemListElement?.length,2,path+' service breadcrumb depth');
  for(let i=0;i<2;i++){const item=bc[0].itemListElement[i];assert.equal(item.position,i+1,path+' service breadcrumb position');assert.equal(item.item,expected[i],path+' service breadcrumb URL');}
  const services=evidence.schemas.filter(s=>s?.['@type']==='Service');
  assert.equal(services.length,1,path+' service schema');
  assert.equal(services[0].url,expected[1],path+' service URL');
 }
 if(!reportMissingLinks)assert.equal(failures.length,0,path+' '+failures.join(', '));
 return failures;
}


// Metadata checks operate on actual markup, not serialized RSC or JSON-LD.
// Uniqueness is scoped to a locale; equivalent translations are allowed.
function pageMetadataEvidence(html,path,origin){
 const markup=html.replace(/<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const attrs=tag=>Object.fromEntries([...tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/g)].map(m=>[m[1].toLowerCase(),m[2]??m[3]??m[4]]));
 const normal=s=>s.replace(/&#(\d+);|&#x([a-f0-9]+);|&(amp|quot|apos|lt|gt|nbsp);/gi,(m,d,h,n)=>{
  if(d||h){const cp=parseInt(d||h,h?16:10);return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):m;}
  return ({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '})[n.toLowerCase()]||m;
 }).normalize('NFKC').replace(/\s+/g,' ').trim();
 const titles=[...markup.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m=>normal(m[1]));
 const metas=[...markup.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)].map(m=>attrs(m[0]));
 const desc=metas.filter(m=>m.name?.toLowerCase()==='description').map(m=>normal(m.content||''));
 const canon=[...markup.matchAll(/<link\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)].map(m=>attrs(m[0])).filter(m=>m.rel?.toLowerCase().split(/\s+/).includes('canonical'));
 const failures=[];
 if(titles.length!==1||!titles[0])failures.push('title_count_or_empty');
 if(desc.length!==1||!desc[0])failures.push('description_count_or_empty');
 let canonicalMatches=false;
 try{canonicalMatches=canon.length===1&&new URL(normal(canon[0]?.href||'')).href===new URL(path,origin).href;}catch{}
 if(!canonicalMatches)failures.push('canonical_count_or_target');
 if(metas.some(m=>['robots','googlebot','bingbot'].includes(m.name?.toLowerCase())&&/\b(?:noindex|none)\b/i.test(m.content||'')))failures.push('public_noindex');
 const locale=/^\/zh(?:\/|$)/.test(path)?'zh':/^\/en(?:\/|$)/.test(path)?'en':'ar';
 return {path,locale,title:titles.length===1?titles[0]:null,description:desc.length===1?desc[0]:null,failures};
}
function metadataInventoryFailures(rows){
 const failures=[],seen=new Map();
 for(const row of rows){
  for(const reason of row.failures)failures.push({path:row.path,reason});
  for(const field of ['title','description']){
   if(!row[field])continue;
   const key=JSON.stringify([row.locale,field,row[field].toLowerCase()]);
   if(seen.has(key)&&seen.get(key)!==row.path)failures.push({path:row.path,reason:'duplicate_'+field,other:seen.get(key)});
   else seen.set(key,row.path);
  }
 }
 return failures;
}

module.exports={pageMetadataEvidence,metadataInventoryFailures,hasVisibleReviewedGuideCitation,contextualGuideLinkEvidence,packageOfferLinkFailures,guideCitationFailures,expectedAlternates,alternateFailures,auditPublicSitemap,auditGuideMarkup,coreLinkEvidence,auditCoreEvidence,contextualLinkFailures,inventoryContentLinks,missingContentLinks,PUBLIC_PATHS,SERVICE_SLUGS};

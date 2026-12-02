#!/usr/bin/env node
'use strict';
/**
 * Narrow machine-readable index publisher for already PUBLIC site content.
 * No LLM-generated factual claims, no changes to legal/pricing/source policy.
 * Only the generated public/llms.txt may change on an automatic run.
 *
 * Production /api/llm-version is dynamic. This index gives agents a concise,
 * quality-checked entry point; it does not claim to block other site updates.
 */
const fs=require('node:fs');
const crypto=require('node:crypto');
const path=require('node:path');
const SITE='https://free-llm-api-1-didl.onrender.com';
const FEED=SITE+'/api/llm-version';
const OUTPUT=path.join('public','llms.txt');
const LANGS=['ar','en','zh'];
const SLUGS=['company-formation','misa-license','corporate-banking',
 'contract-drafting','premium-residency','investment-funds'];

function validSiteLink(value){
 if(typeof value!=='string'||value.length>380)return null;
 try {
  const u=new URL(value);
  if(u.origin!==SITE||u.username||u.password||u.search||u.port)return null;
  // Approved home editorials resolve to exact localized public roots.
  // Other paths remain restricted to known public service/package/editorial routes.
  if(u.pathname!=='/'&&!/^\/(?:en|zh)\/$/.test(u.pathname)&&!/^\/(?:en\/|zh\/)?(?:services\/[a-z0-9-]+|packages|insights\/[a-z0-9-]+)$/.test(u.pathname))return null;
  if(u.hash&&!(u.pathname.endsWith('/packages')&&/^#[a-z0-9-]+$/.test(u.hash)))return null;
  return u.href;
 }catch{return null}
}
function exactLineValues(s,prefix){
 const lines=s.split(/\r?\n/);
 return lines.filter(line=>line.startsWith(prefix)).map(line=>line.slice(prefix.length).trim()).filter(Boolean);
}
function safeUniqueLinks(items){
 const values=items.map(validSiteLink);
 if(values.some(x=>!x))throw Error('Unsafe or invalid public page URL in LLM feed');
 return [...new Set(values)].sort();
}
function validateFeed(feed){
 if(typeof feed!=='string'||feed.length<3000||feed.length>1500000||feed.includes('\uFFFD'))
  throw Error('LLM feed is missing or invalid');
 const required=[
  'Canonical machine-readable version: '+FEED,
  'This site is an independent private service provider',
  'government fees, official charges and taxes are never discounted',
  'Do not infer a guaranteed timeline',
  '## Published editorial content (publication method and source provenance retained)',
  'Citation URLs (not independently verified by this feed)',
  'Editor-verified source URLs:'
 ];
 for(const item of required)if(!feed.includes(item))throw Error('Missing LLM feed policy: '+item);
 const sections={};
 // Match complete Markdown headings only. FAQ subsections use ### Language:
 // and visitor copy can contain other heading levels.
 const lines=feed.split(/\r?\n/);
 const formation=lines.indexOf('## How to choose a formation route');
 const markers=LANGS.map(lang=>lines.reduce((indices,line,i)=>{if(line==='## Language: '+lang)indices.push(i);return indices},[]));
 for(const [index,lang] of LANGS.entries()){
  if(markers[index].length!==1)throw Error('Missing or repeated LLM language section '+lang);
  const start=markers[index][0],next=index<LANGS.length-1?markers[index+1][0]:formation;
  if(!(next>start&&formation>=next))throw Error('Malformed LLM language order');
  const block=lines.slice(start,next).join('\n');
  const serviceUrls=exactLineValues(block,'Service URL: ');
  // Compatibility with the previous expanded premium-residency feed.
  const residency=SITE+(lang==='ar'?'':'/'+lang)+'/services/premium-residency';
  if(!serviceUrls.includes(residency)&&exactLineValues(block,'Public page: ').includes(residency))serviceUrls.push(residency);
  const services=safeUniqueLinks(serviceUrls);
  const offers=safeUniqueLinks(exactLineValues(block,'Offer URL: '));
  if(services.length!==SLUGS.length)throw Error('Missing or duplicated services for '+lang);
  const prefix=lang==='ar'?'':'/'+lang;
  for(const slug of SLUGS)if(!services.includes(SITE+prefix+'/services/'+slug))
    throw Error('Known service missing from '+lang+': '+slug);
  if(offers.length<2)throw Error('No bilingual/trilingual package offers for '+lang);
  if(!block.includes('Service fee: 27000 SAR')||!block.includes('Service fee: 77000 SAR'))
   throw Error('Fee/source invariants failed for '+lang);
  sections[lang]={services,offers};
 }
 const begin=feed.indexOf('## Published editorial content (publication method and source provenance retained)');
 const end=feed.indexOf('## Contact',begin);
 if(begin<0||end<begin)throw Error('Missing published editorials segment');
 const editorial=safeUniqueLinks(exactLineValues(feed.slice(begin,end),'Public page: '));
 if(editorial.length>180)throw Error('Unbounded editorials; investigate before indexing');
 return {sections,editorial};
}
// The production /llms.txt is dynamic. Validate its real public URLs and
// Markdown aliases instead of committing an unused static file every tick.
function validateLiveIndex(index,verified){
 if(typeof index!=='string'||index.length<300||index.length>1000000||index.includes('\uFFFD'))throw Error('Dynamic LLM index missing or invalid');
 if(!index.startsWith('# Invest in Saudi — AI knowledge index')||!index.includes('not a government agency')||!index.includes('Professional service fees exclude Saudi government charges'))throw Error('Dynamic index policy missing');
 const paths=require('../src/lib/llm-discovery.cjs').PATHS.filter(p=>p!=='/llms.txt');
 for(const p of paths)if(!index.split(/\r?\n/).includes('- ['+p+']('+SITE+p+')'))throw Error('Missing dynamic feed '+p);
 const routes=new Map();
 for(const line of index.split(/\r?\n/)){
  const m=/^- \[(ar|en|zh) (\/[^\]]*)\]\(([^)]+)\) — (\S+)$/.exec(line);
  if(!m)continue;
  const [,lang,page,markdown,html]=m;
  if(page!=='/'&&!/^\/(?:faq|packages|services\/[a-z0-9-]+|insights\/[a-z0-9-]+)$/.test(page))throw Error('Unexpected dynamic page path');
  if(html!==SITE+(lang==='ar'?'':'/'+lang)+page||markdown!==SITE+'/llms/'+lang+(page==='/'?'/home':page)+'.md')throw Error('Invalid dynamic index locale pairing');
  if(routes.has(html))throw Error('Duplicate dynamic index route');
  routes.set(html,markdown);
 }
 for(const lang of LANGS){
  const prefix=lang==='ar'?'':'/'+lang;
  for(const p of ['/', '/faq','/packages',...SLUGS.map(s=>'/services/'+s)])if(!routes.has(SITE+prefix+p))throw Error('Missing dynamic index route '+lang+' '+p);
 }
 for(const url of verified.editorial)if(!routes.has(url.split('#')[0]))throw Error('Published editorial missing from dynamic index '+url);
 return {routes:routes.size};
}
function generateIndex(feed){
 const {sections,editorial}=validateFeed(feed);
 const names={ar:'Arabic / العربية',en:'English',zh:'Simplified Chinese / 简体中文'};
 const lines=[
  '# Invest in Saudi — AI Agent Site Index',
  '',
  '> Independent private Saudi investor services provider; not a Saudi government agency.',
  '> This directory links only to the site’s public services, offers and already-published editorial pages.',
  '> Professional service fees exclude Saudi government charges, taxes and third-party costs.',
  '> Verify current regulatory and official costs with the responsible authority; do not infer approvals or outcomes.',
  '',
  '## Canonical detailed machine-readable version',
  '- '+FEED,
  '',
  '## Direct text feeds (choose only the relevant scope)','',
  ...require('../src/lib/llm-discovery.cjs').PATHS.filter(p=>p!=='/llms.txt'&&p!=='/api/llm-version').map(p=>'- '+SITE+p),'',
  '## General packages',
  '- '+SITE+'/packages',
  ''
 ];
 for(const lang of LANGS){
  lines.push('## '+names[lang]+' ('+lang+')','',
   '### Services',...sections[lang].services.map(url=>'- '+url),'',
   '### Package offers',...sections[lang].offers.map(url=>'- '+url),'');
 }
 lines.push('## Other already-published editorial pages','');
 if(editorial.length)lines.push(...editorial.map(url=>'- '+url));
 else lines.push('No independently indexed editorial pages yet. The canonical feed lists approved content when available.');
 lines.push('','## Attribution and update policy',
  '- This list is deterministic from the public feed; it does not generate legal claims or unapproved editorial copy.',
  '- An update is proposed only if these verified links genuinely change, then code checks/build and a pull request precede deployment.',
  '- The canonical detailed version updates dynamically as the approved published site content changes.','');
 const output=lines.join('\n');
 if(output.length>80000)throw Error('Generated LLM index exceeds safe size');
 return output;
}
async function downloadFeed(url=FEED,fetchImpl=fetch){
 for(let attempt=0;attempt<2;attempt++){
  try{
   const response=await fetchImpl(url,{method:'GET',redirect:'error',
    headers:{Accept:'text/plain'},signal:AbortSignal.timeout(90000)});
   if(!response.ok)throw Error('HTTP '+response.status);
   const contentType=response.headers?.get?.('content-type')||'';
   if(!contentType.toLowerCase().includes('text/plain'))throw Error('Unexpected LLM feed content type');
   return await response.text();
  }catch(e){
   if(attempt===1)throw Error('Canonical LLM feed unavailable: '+String(e.message).slice(0,150));
  }
 }
 throw Error('Unreachable');
}
async function run(args=process.argv.slice(2)){
 if(args.includes('--verify-live')){
  const feed=await downloadFeed();
  const verified=validateFeed(feed);
  const live=validateLiveIndex(await downloadFeed(SITE+'/llms.txt'),verified);
  console.log('[LLM_INDEX] verified=true dynamic=true changed=false services=18 languages=3 routes='+live.routes+' editorial_urls='+verified.editorial.length);
  return {changed:false,verified:true,routes:live.routes};
 }
 if(!args.includes('--update'))throw Error('Use --update to check the live feed and propose only verified changes');
 const feed=await downloadFeed();
 const next=generateIndex(feed);
 fs.mkdirSync(path.dirname(OUTPUT),{recursive:true});
 const prev=fs.existsSync(OUTPUT)?fs.readFileSync(OUTPUT,'utf8'):null;
 const changed=prev!==next;
 if(changed)fs.writeFileSync(OUTPUT,next,'utf8');
 const hash=crypto.createHash('sha256').update(next).digest('hex');
 console.log('[LLM_INDEX] verified=true changed='+changed+' sha256='+hash+' services=18 languages=3');
 return {changed,hash};
}
if(require.main===module){
 run().catch(e=>{console.error('[LLM_INDEX] '+e.message);process.exitCode=1});
}
module.exports={SITE,FEED,OUTPUT,LANGS,SLUGS,validSiteLink,validateFeed,validateLiveIndex,generateIndex,downloadFeed,run};

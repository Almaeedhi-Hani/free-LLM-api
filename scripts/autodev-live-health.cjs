'use strict';
// W06 live readback: inspect the existing service-page links, never follow
// external URLs, never call providers, never modify production.
const {auditPublicSitemap,PUBLIC_PATHS}=require('./public-sitemap-audit.cjs');
const SITE='https://free-llm-api-1-didl.onrender.com';
const SERVICES=PUBLIC_PATHS.filter(p=>p.includes('/services/'));
const isPublicTarget=p=>/^\/(?:(?:en|zh)\/)?(?:services\/[a-z0-9-]+|packages|faq|insights\/[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(p);
function links(html,from){
 const visible=String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 const result=new Set();
 for(const m of visible.matchAll(/<a\b[^>]*\bhref\s*=\s*(['"])([^'"]+)\1/gi)){
  try{
   const u=new URL(m[2].replace(/&amp;/g,'&'),SITE+from);
   if(u.origin!==SITE||u.username||u.password||u.search)continue;
   const p=u.pathname.replace(/\/$/,'')||'/';
   if(isPublicTarget(p))result.add(p);
  }catch{}
 }
 return [...result].sort();
}
async function readOnce(fetchImpl,path,xml=false){
 try{
  const r=await fetchImpl(SITE+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(13000),headers:{Accept:xml?'application/xml,text/xml':'text/html'}});
  if(r.status===404||r.status===410)return {status:'missing'};
  if(r.status!==200||!r.ok)return {status:'unavailable'};
  const length=Number(r.headers?.get?.('content-length')||0);
  if(length>2400000)return {status:'unavailable'};
  const text=await r.text();
  if(typeof text!=='string'||text.length>2400000||(!xml&&!/<(?:html|main|body|section)\b/i.test(text)))return {status:'unavailable'};
  return {status:'ok',text};
 }catch{return {status:'unavailable'}}
}
async function run({fetchImpl=fetch,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 const result={status:'incomplete',expected:SERVICES.length,verified:0,distinct_links:0,sitemap_routes:0,unavailable:[],missing:[],not_in_sitemap:[],unchecked_targets:0,retry_attempts:0,recovered:[]};
 // One retry per unavailable URL; a shared cap of three prevents a failing
 // deployment from amplifying traffic. A 404/410 is never retried or hidden.
 async function read(fetchImpl,path,xml=false){
  const first=await readOnce(fetchImpl,path,xml);
  if(first.status!=='unavailable'||result.retry_attempts>=3)return first;
  result.retry_attempts++;
  await wait(500);
  const second=await readOnce(fetchImpl,path,xml);
  if(second.status==='ok')result.recovered.push(path);
  return second;
 }
 const sitemap=await read(fetchImpl,'/sitemap.xml',true);
 if(sitemap.status!=='ok'){result.unavailable.push('/sitemap.xml');return result}
 let inventory;
 try{inventory=auditPublicSitemap(sitemap.text,SITE)}catch{result.unavailable.push('sitemap_invalid');return result}
 result.sitemap_routes=inventory.total;
 const listed=new Set([...PUBLIC_PATHS,...inventory.extra.map(x=>x.path)]);
 const targets=new Map(),known=new Map();
 for(let i=0;i<SERVICES.length;i+=3){
  await Promise.all(SERVICES.slice(i,i+3).map(async path=>{
   const page=await read(fetchImpl,path);known.set(path,page.status);
   if(page.status==='missing'){result.missing.push({path,from:['sitemap']});return}
   if(page.status!=='ok'){result.unavailable.push(path);return}
   result.verified++;
   for(const dest of links(page.text,path)){
    if(!targets.has(dest))targets.set(dest,new Set());
    targets.get(dest).add(path);
   }
  }));
 }
 result.distinct_links=targets.size;
 // Service pages have already been read. Probe other distinct internal
 // link destinations directly (max 30), prioritizing missing sitemap entries.
 const pending=[...targets.keys()].filter(p=>!known.has(p)).sort((a,b)=>Number(listed.has(a))-Number(listed.has(b))||a.localeCompare(b));
 const cap=30;
 result.unchecked_targets=Math.max(0,pending.length-cap);
 for(let i=0;i<Math.min(cap,pending.length);i+=3){
  await Promise.all(pending.slice(i,Math.min(i+3,cap)).map(async p=>{known.set(p,(await read(fetchImpl,p)).status)}));
 }
 for(const [path,from] of targets){
  const status=known.get(path);
  if(status==='missing'&&!result.missing.some(x=>x.path===path))result.missing.push({path,from:[...from].sort()});
  if(status==='unavailable'&&!result.unavailable.includes(path))result.unavailable.push(path);
  if(status==='ok'&&!listed.has(path))result.not_in_sitemap.push(path);
 }
 result.recovered.sort();result.missing.sort((a,b)=>a.path.localeCompare(b.path));result.unavailable.sort();result.not_in_sitemap.sort();
 result.status=result.missing.length?'findings':result.unavailable.length||result.unchecked_targets?'incomplete':'verified_clean';
 return result;
}
if(require.main===module)run().then(r=>{
 console.log('[W06_LIVE_HEALTH] '+JSON.stringify(r));
 if(process.env.GITHUB_STEP_SUMMARY)require('node:fs').appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## W06 internal link health\n- Status: '+r.status+'\n- Service pages: '+r.verified+'/'+r.expected+'\n- Distinct targets: '+r.distinct_links+'\n- Missing: '+(r.missing.map(x=>x.path).join(', ')||'none observed')+'\n- Unavailable: '+(r.unavailable.join(', ')||'none')+'\n- Unchecked targets: '+r.unchecked_targets+'\n- Reachable but not in sitemap: '+(r.not_in_sitemap.join(', ')||'none observed')+'\n');
 if(r.status!=='verified_clean')process.exitCode=2;
}).catch(()=>{console.log('[W06_LIVE_HEALTH] {"status":"incomplete","reason":"audit_unavailable"}');process.exitCode=2});
module.exports={SITE,SERVICES,links,run};

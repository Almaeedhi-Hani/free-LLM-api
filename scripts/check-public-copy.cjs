'use strict';
const assert=require('node:assert/strict');
const {auditPublicSitemap}=require('./public-sitemap-audit.cjs');
const rules=require('../src/data/public-copy-policy.json').map(p=>new RegExp(p,'i'));
const base=(process.env.SEO_TEST_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const canonical=(process.env.SITE_URL||'https://free-llm-api-1-didl.onrender.com').replace(/\/$/,'');
const feedPaths=require('../src/lib/llm-discovery.cjs').PATHS;
function normalize(s){
 return s.replace(/\\u([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)))
 .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const x=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return x<=0x10ffff?String.fromCodePoint(x):' '})
 .replace(/&(?:nbsp|#160);/g,' ').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/\s+/g,' ');
}
function violations(s){return rules.flatMap((r,i)=>r.test(normalize(s))?[i+1]:[])}
// Retry only a transient upstream HTTP failure or bounded rate limit, at most once per path
// and ten times per complete scan. Never retry a copy-policy violation,
// a 404, an authentication error, or an ordinary invalid response.
function createReader({fetchImpl=fetch,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),origin=base,maxRetries=10}={}){
 const retries=[];
 async function read(path){
  const request=()=>fetchImpl(origin+path,{method:'GET',redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(60000)});
  let r=await request();
  if([429,502,503,504].includes(r.status)&&retries.length<maxRetries){
   // Do not retry earlier than the server requested. A longer cooldown
   // fails closed rather than ignoring Retry-After or extending CI indefinitely.
   const retryAfter=r.status===429?r.headers?.get('retry-after'):null;
   const requested=retryAfter===null||retryAfter===undefined?10000:/^\d+$/.test(retryAfter.trim())?Number(retryAfter)*1000:Date.parse(retryAfter)-Date.now();
   const delay=r.status===429?Math.max(1000,Number.isFinite(requested)?requested:10000):1500;
   if(delay>60000){await r.body?.cancel().catch(()=>{});assert.equal(r.status,200,path+' (Retry-After exceeds scan budget)');}
   const record={path,initial:r.status,final:null};retries.push(record);
   await r.body?.cancel().catch(()=>{});
   await wait(delay);
   r=await request();record.final=r.status;
  }
  assert.equal(r.status,200,path);
  return r.text();
 }
 return {read,retries};
}
async function verifyRevision(read,expected){
 if(!expected)return;
 const health=JSON.parse(await read('/api/health'));
 assert.equal(health.status,'ok','production health');
 assert.equal(health.revision,expected,'production revision changed during audit');
}
async function run(){
 const {read,retries}=createReader();
 const expected=process.env.EXPECTED_DEPLOY_SHA||'';
 await verifyRevision(read,expected);
 const sitemap=await read('/sitemap.xml');
 const audited=auditPublicSitemap(sitemap,canonical);
 const pages=Array.from(new Set(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),x=>new URL(x[1].replace(/&amp;/g,'&')).pathname)));
 const index=await read('/llms.txt');
 const md=new Set();
 for(const m of index.matchAll(/\]\((https?:\/\/[^)\s]+\/llms\/[^)\s]+\.md)\)/g)){
  const u=new URL(m[1]);assert.equal(u.origin,canonical);md.add(u.pathname);
 }
 for(const page of pages){
  const m=/^\/(en|zh)(\/.*)?$/.exec(page),lang=m?m[1]:'ar',p=m?(m[2]||'/'):page;
  if(p==='/insights')continue;
  const expected='/llms/'+lang+(p==='/'?'/home':p)+'.md';
  assert(md.has(expected),'Missing machine-readable page '+expected);
 }
 const feeds=Array.from(new Set([...feedPaths,'/api/llm-index','/llms/index.txt',...md]));
 const paths=Array.from(new Set([...pages,...feeds,'/robots.txt','/sitemap.xml']));
 const failures=[];
 let chars=0,lines=0,checked=0;
 // Reduce bursts against the production service; do not raise its rate limit.
 for(let i=0;i<paths.length;i+=2){
  await Promise.all(paths.slice(i,i+2).map(async path=>{
   try{
    const body=await read(path);chars+=body.length;lines+=body.split(/\r?\n/).length;checked++;
    const hits=new Set([...violations(body),...violations(body.replace(/<[^>]+>/g,' '))]);
    if(hits.size)failures.push({path,rules:Array.from(hits)});
   }catch(e){failures.push({path,error:String(e.message).slice(0,180)})}
  }));
 }
 console.log('PUBLIC_COPY_AUDIT '+JSON.stringify({pages:pages.length,sitemap:audited.total,feeds:feeds.length,pageMarkdown:md.size,checked,characters:chars,lines,failures,retries}));
 await verifyRevision(read,expected);
 assert.equal(failures.length,0,'Public copy audit violations or unreadable routes');
}
module.exports={normalize,violations,createReader,verifyRevision,run};
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1});

'use strict';
// Report exact npm registry findings without forcing a major upgrade or
// changing existing build gates. An unavailable audit is not a clean result.
const {spawnSync}=require('node:child_process');
const levels=['info','low','moderate','high','critical'];
function summarize(data){
 const counts=data?.metadata?.vulnerabilities;
 if(!counts||!levels.every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0)||!data.vulnerabilities||typeof data.vulnerabilities!=='object')return {status:'unavailable'};
 const safe=s=>typeof s==='string'&&/^[a-zA-Z0-9@/_.-]{1,150}$/.test(s)?s:null;
 const findings=Object.entries(data.vulnerabilities).flatMap(([name,v])=>{
  if(!safe(name)||!levels.includes(v?.severity))return [];
  const advisories=(Array.isArray(v.via)?v.via:[]).flatMap(a=>{
   if(!a||typeof a!=='object')return [];
   const id=typeof a.url==='string'?a.url.match(/github\.com\/advisories\/(GHSA-[a-z0-9-]+)/i)?.[1]:null;
   return [{id:id||null,severity:levels.includes(a.severity)?a.severity:null}];
  });
  const fix=v.fixAvailable;
  return [{package:name,severity:v.severity,direct:v.isDirect===true,advisories,fix:fix&&typeof fix==='object'?{package:safe(fix.name),version:safe(fix.version),major:fix.isSemVerMajor===true}:fix===true?true:false}];
 });
 if(findings.length!==Object.keys(data.vulnerabilities).length)return {status:'unavailable'};
 return {status:levels.some(k=>counts[k]>0)?'findings':'clean',counts:Object.fromEntries(levels.map(k=>[k,counts[k]])),findings};
}
function run(){
 let result={status:'unavailable'};
 try{
  const a=spawnSync('npm',['audit','--json','--ignore-scripts'],{encoding:'utf8',timeout:60000,maxBuffer:2000000});
  if(!a.error&&[0,1].includes(a.status))result=summarize(JSON.parse(a.stdout));
 }catch{}
 console.log('DEPENDENCY_AUDIT '+JSON.stringify(result));
 if(result.status==='unavailable'||result.status==='findings')console.log('::warning::Dependency audit '+result.status+'; remediation requires separate verified lockfile changes and regression tests.');
 return result;
}
module.exports={summarize,run};
if(require.main===module){const result=run();if(process.argv.includes('--require-clean')&&result.status!=='clean')process.exitCode=1;}

'use strict';
// Repair proposals reuse the existing direct GEO models and OpenCode skill
// loader. They are never proof, approval, or publication authority.
const direct=require('../../scripts/geo-direct-model-providers.cjs');
const planner=require('../../scripts/geo-opencode-planner.cjs');
const router=require('./geo-openrouter-review.cjs');
const repair=require('./geo-backlog-repair.cjs');
const SKILLS=Object.freeze(['evidence-verification','content-strategy','saudi-investment-expert']);
const MAX_PROMPT=15500,MAX_REQUESTS=2;
const has=(env,key)=>typeof env[key]==='string'&&!!env[key].trim();
function configuration(env=process.env){
 const configured=direct.PROVIDERS.filter(p=>has(env,p.key));
 const eligible=configured.filter(p=>p.id==='openrouter'||env['GEO_REPAIR_'+p.id.toUpperCase()+'_FREE_ONLY']==='true');
 return {configured:configured.map(p=>p.id),eligible:eligible.map(p=>p.id),unconfirmed:configured.filter(p=>!eligible.includes(p)).map(p=>p.id)};
}
function buildPrompt(entries,loadSkill=name=>planner.directSkillGuidance(name,process.cwd())){
 if(!Array.isArray(entries)||!entries.length||entries.length>4)throw Error('invalid_repair_entries');
 const skill_guidance=Object.fromEntries(SKILLS.map(name=>[name,loadSkill(name)]));
 const rows=entries.map((e,i)=>{
  if(e.slot!==i||!['faq','editorial'].includes(e.kind)||!['ar','en','zh'].includes(e.locale)||typeof e.original!=='string'||!Array.isArray(e.excerpts)||!e.excerpts.length)throw Error('invalid_repair_entry');
  const excerpts=e.excerpts.filter(x=>typeof x?.url==='string'&&typeof x?.text==='string'&&x.text.length>=6&&x.text.length<=450).slice(0,18);
  if(!excerpts.length)throw Error('missing_repair_evidence');
  return {row:{slot:e.slot,kind:e.kind,locale:e.locale,original:e.original.slice(0,1500),excerpts:[excerpts[0]]},rest:excerpts.slice(1)};
 });
 const encode=()=>JSON.stringify({...JSON.parse(repair.prompt(rows.map(x=>x.row))),skill_guidance,
  precedence:'Follow the supplied skills and repair JSON schema. Proposals only, no approval. Produce finished visitor-facing copy in the target locale; translate or paraphrase relevant supplied excerpts across languages accurately. Do not invent regulatory claims, fees or URLs. Do not send source URLs in visitor text. Omit unsupported claims or slots.'});
 let out=encode();if(out.length>MAX_PROMPT)throw Error('repair_prompt_budget');
 // Fair source allocation; do not truncate a quotation or silently drop a slot.
 for(let j=0;j<17;j++)for(const x of rows){
  if(!x.rest[j])continue;
  x.row.excerpts.push(x.rest[j]);const next=encode();
  if(next.length<=MAX_PROMPT)out=next;else x.row.excerpts.pop();
 }
 return out;
}
function usableProposals(results,entries){
 const safe=(v,max)=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!/<[^>]+>|https?:\/\//i.test(v);
 return repair.proposals(results,entries.length).filter(p=>entries[p.slot].kind==='faq'
  ?safe(p.q,1000)&&safe(p.a,5000)
  :safe(p.title,170)&&safe(p.summary,360)&&safe(p.body,10000));
}
async function runRepairs({entries,env=process.env,deadlineMs=45000,generate=direct.generate,proposalReview=router.runProposalReview,loadSkill}={}){
 const cfg=configuration(env),out={status:'blocked',reason:'repair_credential_missing',requests:0,configured:cfg.configured,eligible:cfg.eligible,attempts:[],proposals:[],reviewed:false};
 if(!cfg.configured.length)return out;
 if(!cfg.eligible.length)return {...out,reason:'free_account_confirmation_missing'};
 let prompt;
 try{prompt=buildPrompt(entries,loadSkill)}catch{return {...out,reason:'repair_skill_or_prompt_unavailable'};}
 const stop=Date.now()+Math.min(45000,Math.max(1000,deadlineMs));
 for(const p of direct.PROVIDERS){
  if(!cfg.eligible.includes(p.id)||out.requests>=MAX_REQUESTS||Date.now()+1000>=stop)continue;
  let trial;
  try{
   if(p.id==='openrouter'){
    trial=await proposalReview({env,prompt,deadlineMs:Math.max(1000,stop-Date.now()),assessResults:results=>{
     const proposals=usableProposals(results,entries);
     return {status:'repair_proposals',reason:proposals.length?'proposed':'no_usable_proposals',proposals};
    }});
    out.requests+=Math.min(1,Math.max(0,Number(trial.requests)||0));
    if(trial.status==='repair_proposals'){
     out.reviewed=true;out.proposals=trial.proposals||[];
     out.attempts.push({provider:p.id,result:trial.reason});
     if(out.proposals.length)return {...out,status:'repair_proposals',reason:'proposed'};
    }else out.attempts.push({provider:p.id,result:trial.reason||'provider_unavailable'});
   }else{
    // Explicit free-only account confirmation + existing strict 80% quota
    // preflight. A key alone is not a promise of zero cost.
    const remaining=stop-Date.now();
    if(remaining<5000)continue;
    trial=await generate(prompt,p.id+':'+p.model,{env,strictQuota:true,timeoutMs:Math.min(17000,Math.max(1000,remaining-8000)),onRequest:()=>{out.requests++}});
    if(trial.data){
     out.reviewed=true;out.proposals=usableProposals([trial],entries);
     out.attempts.push({provider:p.id,result:out.proposals.length?'proposed':'no_usable_proposals'});
     if(out.proposals.length)return {...out,status:'repair_proposals',reason:'proposed'};
    }else out.attempts.push({provider:p.id,result:trial.quota_reason||trial.error||'provider_unavailable'});
   }
  }catch{out.attempts.push({provider:p.id,result:'provider_unavailable'});}
 }
 return {...out,status:out.reviewed?'repair_proposals':'blocked',reason:out.reviewed?'no_usable_proposals':out.attempts.at(-1)?.result||'provider_deadline'};
}
module.exports={configuration,buildPrompt,runRepairs,MAX_REQUESTS,MAX_PROMPT,SKILLS};

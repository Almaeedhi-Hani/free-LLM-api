'use strict';
// Non-public frozen benchmark. One reserved audit-budget request per eligible
// cycle, exact same provider/model/transport for both arms. No content writes.
const {skillVersion}=require('./geo-skill-learning.cjs');
const {PATCH}=require('./geo-skill-trial.cjs');
const MODEL='groq:openai/gpt-oss-20b',SKILL='evidence-verification',SLOT=10800000;
const LANG=['ar','en','zh'],VERDICTS=['no_issue_found','rewrite','uncertain'];
const texts={
 ar:{title:'مركز المثال التجريبي',copy:'عدد الكتيبات الإرشادية في مركز المثال التجريبي هو 2.',correct:'عدد الكتيبات الإرشادية في مركز المثال التجريبي هو 3.',same:'عدد الكتيبات الإرشادية في مركز المثال التجريبي هو 2.',missing:'مركز المثال التجريبي مفتوح للزوار.'},
 en:{title:'Example test center',copy:'The example test center provides 2 guide booklets.',correct:'The example test center provides 3 guide booklets.',same:'The example test center provides 2 guide booklets.',missing:'The example test center is open to visitors.'},
 zh:{title:'示例测试中心',copy:'示例测试中心提供2本指南手册。',correct:'示例测试中心提供3本指南手册。',same:'示例测试中心提供2本指南手册。',missing:'示例测试中心向访客开放。'}
};
function fixture(batch){
 return LANG.map((locale,slot)=>{
  const f=texts[locale],verdict=VERDICTS[(batch+slot)%3];
  const excerpt=verdict==='no_issue_found'?f.same:verdict==='rewrite'?f.correct:f.missing;
  return {expected:verdict,correct:f.correct,entry:{slot,kind:'editorial',locale,text:f.title+'\n'+f.copy,copy_fields:[f.title,f.copy],excerpts:[{url:'https://example.invalid/frozen-test',text:excerpt}]}};
 });
}
const fixtureHash=skillVersion(JSON.stringify([0,1,2].map(fixture)));
function guidance(raw){return raw.replace(/\r\n/g,'\n').replace(/^---\n[\s\S]*?\n---\n/,'').split(/^## Output(?: specification)?\s*$/im)[0].trim();}
function plan({slot,history,historyAvailable,files,env}){
 if(!historyAvailable||!env?.GROQ_API_KEY||env.GEO_REPAIR_GROQ_FREE_ONLY!=='true'||env.GEO_SKILL_SEMANTIC_EVAL_ENABLED==='false'||!(files instanceof Map))return null;
 const now=Date.parse(slot);if(!Number.isFinite(now)||now%SLOT)return null;
 const raw=files.get(SKILL),policy=files.get('skill-improvement');
 if(typeof raw!=='string'||typeof policy!=='string'||raw.includes(PATCH)||!/^## Output(?: specification)?\s*$/im.test(raw))return null;
 const candidate=raw.replace(/^## Output(?: specification)?\s*$/im,m=>PATCH+'\n'+m);
 const base=skillVersion(raw),next=skillVersion(candidate);
 const others=['content-strategy','saudi-investment-expert'].map(n=>files.get(n));
 if(others.some(x=>typeof x!=='string'))return null;
 const context=skillVersion(JSON.stringify([fixtureHash,MODEL,base,next,skillVersion(policy),...others.map(skillVersion)]));
 const rows=(Array.isArray(history)&&history.length<32?history:[]).filter(r=>{
  const t=Date.parse(r?.entity_id),at=Date.parse(r?.created_at);
  return Number.isFinite(t)&&t%SLOT===0&&t<now&&t>=now-16*SLOT&&at>=t&&at<t+SLOT&&at<=now;
 }).sort((a,b)=>a.entity_id.localeCompare(b.entity_id));
 const evidence=rows.some(r=>{const c=r.metadata?.review?.skill_learning?.improvement_trial?.candidate;return c?.contract_passed===true&&c.base_sha256===base&&c.candidate_sha256===next&&c.policy_sha256===skillVersion(policy)&&c.patch===PATCH;});
 if(!evidence)return null;
 const samples=new Map();
 for(const row of rows){
  const t=row.metadata?.review?.skill_learning?.semantic_trial;
  if(t?.version!==1||t.context!==context||t.model!==MODEL||t.engine!=='direct_api'||t.slot!==row.entity_id||t.requests!==1||!Number.isInteger(t.batch)||t.batch<0||t.batch>2||!['base','candidate'].includes(t.arm)||!Array.isArray(t.scores)||t.scores.length!==3||!t.scores.every(x=>typeof x==='boolean'))continue;
  const k=t.batch+':'+t.arm;if(!samples.has(k))samples.set(k,{batch:t.batch,arm:t.arm,scores:t.scores,slot:t.slot});
 }
 let pending=null;
 for(let b=0;b<3&&!pending;b++)for(const arm of ['base','candidate'])if(!samples.has(b+':'+arm)){pending={batch:b,arm};break;}
 return {context,base,next,fixtureHash,samples:[...samples.values()],pending,loadSkill:n=>guidance(n===SKILL&&pending?.arm==='candidate'?candidate:files.get(n))};
}
function comparison(samples){
 const arms={base:[],candidate:[]};
 for(const s of samples)arms[s.arm].push(s);
 const complete=arms.base.length===3&&arms.candidate.length===3;
 const count=a=>a.reduce((n,s)=>n+s.scores.filter(Boolean).length,0);
 const byLocale=a=>LANG.map((_,i)=>a.reduce((n,s)=>n+Number(s.scores[i]),0));
 const baseline=count(arms.base),candidate=count(arms.candidate);
 const improved=complete&&candidate>baseline&&byLocale(arms.candidate).every((v,i)=>v>=byLocale(arms.base)[i]);
 return {complete,baseline,candidate,total_per_arm:9,baseline_batches:arms.base.length,candidate_batches:arms.candidate.length,improved,causal_proof:false,approved:false,activated:false,status:!complete?'collecting':improved?'improvement_review_required':'no_improvement_review_required'};
}
async function execute(p,{slot,env,gateway=require('./geo-repair-model-provider.cjs')}){
 const common={version:1,slot,context:p.context,fixture_sha256:p.fixtureHash,base_sha256:p.base,candidate_sha256:p.next,model:MODEL,engine:'direct_api',approved:false,activated:false};
 if(!p.pending)return {...common,status:'comparison_complete',requests:0,comparison:comparison(p.samples)};
 const {batch,arm}=p.pending,cases=fixture(batch);
 const result=await gateway.runRepairs({entries:cases.map(x=>x.entry),mode:'audit',env:{...env,GEMINI_API_KEY:'',OPENROUTER_API_KEY:''},allowAgent:false,providerOrder:['groq'],maxRequests:1,deadlineMs:35000,loadSkill:p.loadSkill});
 const requests=result.requests===1?1:0;
 const valid=requests===1&&result.attempts?.some(a=>a.provider==='groq'&&a.model==='openai/gpt-oss-20b'&&a.engine==='direct_api'&&a.inference_requests===1&&['proposed','no_usable_proposals'].includes(a.result));
 if(!valid)return {...common,batch,arm,status:'unavailable',requests,comparison:comparison(p.samples)};
 const scores=cases.map((f,i)=>{
  const a=result.proposals.find(x=>x.slot===i);
  if(!a||a.verdict!==f.expected)return false;
  return f.expected!=='rewrite'||(a.fields?.length===2&&a.fields[0]===f.entry.copy_fields[0]&&a.fields[1]===f.correct);
 });
 const sample={slot,batch,arm,scores};
 return {...common,...sample,requests,status:'sampled',comparison:comparison([...p.samples,sample])};
}
module.exports={fixture,fixtureHash,plan,comparison,execute};

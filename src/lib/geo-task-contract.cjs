'use strict';
// Task-specific routing is local and deterministic. It is not a model decision
// or an inference request. Never infer instructions from external evidence.
const TASK_SKILLS=Object.freeze({research:'growth-learning',audit:'evidence-verification',translation:'content-strategy',repair:'evidence-verification'});
function taskKind(prompt){
 try{
  const p=JSON.parse(prompt);
  if(!p||typeof p!=='object'||Array.isArray(p))return null;
  if(Array.isArray(p.research_evidence)&&Array.isArray(p.instructions)&&p.output_shape)return 'research';
  if(!Array.isArray(p.entries)||!p.entries.length||typeof p.task!=='string')return null;
  if(p.task.startsWith('Faithfully localize '))return 'translation';
  if(p.task.startsWith('Audit the full published '))return 'audit';
  if(p.task.startsWith('Rewrite existing pending '))return 'repair';
 }catch{}
 return null;
}
function bindTask(body,prompt){
 if(!taskKind(prompt)||!Array.isArray(body?.messages))return null;
 const indices=body.messages.map((m,i)=>m?.role==='user'?i:-1).filter(i=>i>=0);
 // A normal isolated session has exactly one task message. If unexpected
 // additional user turns appear, reject rather than silently losing context.
 if(indices.length!==1)return null;
 return {...body,messages:body.messages.map((m,i)=>i===indices[0]?{role:'user',content:prompt}:m)};
}
function localSkillTurn(body,kind,id){
 const name=TASK_SKILLS[kind];
 if(!name||!Array.isArray(body?.tools)||!body.tools.some(t=>t?.function?.name==='skill'))return null;
 return {data:{id:'geo-local-skill-'+id,object:'chat.completion',created:Math.floor(Date.now()/1000),model:'worker',choices:[{index:0,message:{role:'assistant',content:null,tool_calls:[{id,type:'function',function:{name:'skill',arguments:JSON.stringify({name})}}]},finish_reason:'tool_calls'}]}};
}
function actionableTarget(evidence,lang){
 const match=(evidence||[]).find(e=>e?.type==='goal'&&e.language===lang&&/^goal_[a-f0-9-]{36}$/i.test(e.id||'')&&typeof e.snippet==='string'&&e.snippet.startsWith('goal_state=actionable; '));
 if(!match)return null;
 const m=match.snippet.match(/(?:^|; )target=(\/(?:en\/|zh\/)?(?:services\/(?:company-formation|misa-license|corporate-banking|contract-drafting|premium-residency|investment-funds)|packages|insights\/[a-z0-9]+(?:-[a-z0-9]+)*))(?=;|$)/);
 if(!m)return null;
 const target=m[1],locale=target.startsWith('/en/')?'en':target.startsWith('/zh/')?'zh':'ar';
 return locale===lang?{goal_id:match.id,target}:null;
}
// Conservative output-size proxy, not a tokenizer or a promise of capacity.
// Chinese and Arabic can use multiple tokens per character. Preserve fields.
function estimatedOutputChars(row,mode){
 const fields=mode==='translation'?row.fields:mode==='audit'?row.copy_fields:undefined;
 if(Array.isArray(fields))return fields.reduce((n,s)=>n+String(s).length,0)+300;
 return String(mode==='audit'?row.text||'':row.original||'').length+350;
}
function shouldSplit(rows,mode){
 return ['translation','audit'].includes(mode)&&rows.length>1&&rows.reduce((n,r)=>n+estimatedOutputChars(r,mode),0)>4200;
}
// Preserve the oldest selected job at the front. If its adjacent sibling
// would exceed the output budget, pair it with the first compatible remaining
// job instead; never reorder audit or repair, drop fields or skip a long job.
function packTranslationRows(entries,size,canPair){
 const remaining=entries.slice(),out=[];
 while(remaining.length){
  const first=remaining.shift(),rows=[first];
  // Three compact slots may share one existing request; the same combined
  // output budget and full prompt-fit check apply to the entire group.
  while(rows.length<Math.min(3,Math.max(1,size))){
   const index=remaining.findIndex(other=>!shouldSplit([...rows,other],'translation')&&canPair([...rows,other]));
   if(index<0)break;
   rows.push(remaining.splice(index,1)[0]);
  }
  out.push(rows);
 }
 return out;
}
// Selection age is deliberately distinct from a real inference attempt.
// Rotate work that could not fit the budget, while changed source versions
// become eligible immediately. Old state without selection receipts is safe.
function translationQueueAge(job,scheduled,attempted,nowMs){
 const receipt=scheduled?.[job.id];
 if(receipt&&receipt.digest!==job.digest)return '';
 const valid=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=nowMs?new Date(v).toISOString():'';
 const at=valid(receipt?.at),tried=valid(attempted?.[job.id]);
 return at>tried?at:tried;
}
function nextTranslationSelections(jobs,selected,scheduled,now){
 const active=new Map(jobs.map(j=>[j.id,j.digest]));
 const out=Object.create(null);
 for(const [id,receipt] of Object.entries(scheduled||{})){
  if(active.has(id)&&receipt?.digest===active.get(id)&&Number.isFinite(Date.parse(receipt.at))&&Date.parse(receipt.at)<=Date.parse(now))out[id]=receipt;
 }
 for(const j of selected)if(active.get(j.id)===j.digest)out[j.id]={digest:j.digest,at:now};
 return out;
}
function emptyResearch(data){
 return !!data&&['opportunities','goals','drafts','editorial_actions'].every(k=>Array.isArray(data[k])&&data[k].length===0);
}
module.exports={taskKind,bindTask,localSkillTurn,actionableTarget,estimatedOutputChars,shouldSplit,packTranslationRows,translationQueueAge,nextTranslationSelections,emptyResearch,TASK_SKILLS};

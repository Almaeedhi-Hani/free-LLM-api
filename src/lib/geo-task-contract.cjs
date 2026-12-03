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
// Preserve the first selected item (guide/oldest lane), then prefer complete
// pairs over isolated items. Pair only when the full prompt and expected
// output fit; the input copy is never truncated. Unattempted jobs retain age.
function packTranslationRows(rows,canPair){
 const remaining=rows.slice(),groups=[];
 while(remaining.length){
  const first=remaining.shift();
  const i=remaining.findIndex(other=>canPair([first,other]));
  groups.push(i<0?[first]:[first,remaining.splice(i,1)[0]]);
 }
 return groups.length?[groups[0],...groups.slice(1).filter(g=>g.length===2),...groups.slice(1).filter(g=>g.length===1)]:[];
}
function emptyResearch(data){
 return !!data&&['opportunities','goals','drafts','editorial_actions'].every(k=>Array.isArray(data[k])&&data[k].length===0);
}
module.exports={taskKind,bindTask,localSkillTurn,actionableTarget,estimatedOutputChars,shouldSplit,packTranslationRows,emptyResearch,TASK_SKILLS};

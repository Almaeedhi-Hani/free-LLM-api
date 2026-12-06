'use strict';
// Proposal-only local candidate evaluation. No models, network, filesystem
// writes, dynamic instructions, approval, or activation in the scheduled worker.
const {skillVersion}=require('./geo-skill-learning.cjs');
const ID='audit-evidence-verdict-v1', SKILL='evidence-verification';
const PATCH=[
 '## Audit verdict preflight v1',
 'For each audit slot, identify the material claim and the exact relevant supplied excerpt before choosing a verdict.',
 'Use no_issue_found only if every material claim is supported and the visitor copy is sound. Use rewrite only for a specific, evidence-supported correction, retaining all other substantive fields. Use uncertain with the specific missing or contradictory evidence when a safe decision is impossible.',
 'Do not change approved prices or scope, infer new regulatory claims, or fabricate a correction to reduce the uncertainty count.',
 'Return one verdict for each supplied slot and preserve field order for every rewrite.'
].join('\n');
const SLOT=10800000;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
function validSlot(s){
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:00:00Z$/.test(s))return NaN;
 const t=Date.parse(s);return Number.isFinite(t)&&t%SLOT===0&&new Date(t).toISOString().replace('.000Z','Z')===s?t:NaN;
}
function problem(m){
 const a=m?.audit;
 return ['saved_skill_audit','saved_partial_audit'].includes(a?.status)&&nat(a.requests)&&a.requests>0&&nat(a.reviewed)&&a.reviewed>0&&nat(a.uncertain)&&a.uncertain>0&&a.uncertain<=a.reviewed&&a.repaired===0;
}
function evidenceSlots(slot,current,history){
 const now=validSlot(slot),map=new Map();
 if(!Number.isFinite(now))return [];
 for(const r of Array.isArray(history)&&history.length<32?history:[]){
  const t=validSlot(r?.entity_id),at=Date.parse(r?.created_at);
  if(t<now&&now-t<=16*SLOT&&at>=t&&at<t+SLOT&&at<=now&&!map.has(t))map.set(t,r.metadata);
 }
 map.set(now,current);
 return [...map].sort((a,b)=>a[0]-b[0]).filter(([,m])=>problem(m)).map(([t])=>new Date(t).toISOString().replace('.000Z','Z'));
}
function guidance(raw){
 const body=raw.replace(/\r\n/g,'\n').replace(/^---\n[\s\S]*?\n---\n/,'').split(/^## Output(?: specification)?\s*$/im)[0].trim();
 if(!body||body.length>6000)throw Error('invalid_candidate_guidance');
 return body;
}
// Frozen synthetic public-copy fixtures in three languages. These check the
// actual gateway's prompt and output structure, NOT the model's judgment,
// source truth, production quality, or causal effect.
const FIXTURES=Object.freeze([
 {locale:'ar',fields:['عنوان تجريبي','نص تجريبي للمراجعة'],excerpt:'مقتطف تجريبي لغرض اختبار البنية فقط.'},
 {locale:'en',fields:['Fixture heading','Fixture visitor copy'],excerpt:'Synthetic excerpt for the contract test only.'},
 {locale:'zh',fields:['测试标题','测试正文'],excerpt:'此测试摘录仅用于结构验证。'}
]);
function contractCheck(gateway,load,patchRequired){
 let passed=0,total=0;
 const check=condition=>{total++;if(condition)passed++;};
 for(const f of FIXTURES){
  const rows=[{slot:0,kind:'editorial',locale:f.locale,text:f.fields.join('\n'),copy_fields:f.fields,excerpts:[{url:'https://example.invalid/fixture',text:f.excerpt}]}];
  const prompt=gateway.buildAuditPrompt(rows,load),p=JSON.parse(prompt);
  check(prompt.length<=gateway.MAX_PROMPT&&p.entries.length===1&&p.entries[0].locale===f.locale&&JSON.stringify(p.entries[0].copy_fields)===JSON.stringify(f.fields)&&p.entries[0].excerpts[0].text===f.excerpt);
  check(p.skill_guidance[SKILL].includes(PATCH)===patchRequired);
  const accept=(item,want)=>gateway.usableAudit([{data:{opportunities:[],drafts:[],editorial_actions:[],goals:[{slot:0,...item}]}}],rows).length===want;
  check(accept({verdict:'no_issue_found',reason:'fixture'},1));
  check(accept({verdict:'uncertain',reason:'fixture missing evidence'},1));
  check(accept({verdict:'rewrite',reason:'fixture',fields:f.fields},1));
  check(accept({verdict:'rewrite',reason:'fixture',fields:[f.fields[0]]},0));
  check(accept({verdict:'rewrite',reason:'fixture',fields:['<b>invalid</b>',f.fields[1]]},0));
  check(accept({verdict:'uncertain',reason:''},0));
  check(accept({verdict:'invented',reason:'fixture'},0));
 }
 return {passed,total,locales:FIXTURES.map(f=>f.locale)};
}
function buildSkillTrial({slot,current,history,historyAvailable,skillFiles,commit,gateway}){
 const out={version:1,policy:'isolated_contract_only_human_review',status:'awaiting_evidence',candidate:null,added_inference_requests:0,approved:false,activated:false,model_behavior_tested:false};
 if(!historyAvailable)return {...out,status:'history_unavailable'};
 const slots=evidenceSlots(slot,current,history);
 if(slots.length<2)return out;
 if(!(skillFiles instanceof Map))return {...out,status:'skill_source_unavailable'};
 try{
  const raw=skillFiles.get(SKILL),policy=skillFiles.get('skill-improvement');
  if(typeof raw!=='string'||typeof policy!=='string'||!raw||!policy||raw.length>16000||policy.length>16000)return {...out,status:'skill_source_unavailable'};
  if(raw.includes(PATCH))return {...out,status:'candidate_already_in_repository'};
  if(!/^## Output(?: specification)?\s*$/im.test(raw))return {...out,status:'skill_source_unavailable'};
  const candidate=raw.replace(/^## Output(?: specification)?\s*$/im,m=>PATCH+'\n'+m);
  const loader=name=>guidance(skillFiles.get(name));
  const proposed=name=>name===SKILL?guidance(candidate):loader(name);
  const base={id:ID,task:'audit',skill:SKILL,evidence_slots:slots,base_sha256:skillVersion(raw),candidate_sha256:skillVersion(candidate),policy_sha256:skillVersion(policy),base_commit:typeof commit==='string'&&/^[a-f0-9]{40}$/.test(commit)?commit:null,patch:PATCH};
  const g=gateway||require('./geo-repair-model-provider.cjs');
  const baseline=contractCheck(g,loader,false),trial=contractCheck(g,proposed,true);
  const passed=baseline.total===trial.total&&baseline.passed===baseline.total&&trial.passed===trial.total;
  return {...out,status:passed?'contract_passed_review_required':'contract_failed',candidate:{...base,baseline,trial,contract_passed:passed}};
 }catch{return {...out,status:'contract_unavailable'};}
}
module.exports={buildSkillTrial,evidenceSlots,PATCH,FIXTURES};

'use strict';
const {refsFor}=require('./geo-skill-learning.cjs');
const nat=(v,max=1000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const langs=['ar','en','zh'],providers=['groq','gemini','openrouter'];
function attempt(lang,phase,engine,provider,trial){
 const data=trial?.data,valid=!!data&&['opportunities','goals','drafts','editorial_actions'].every(k=>Array.isArray(data[k]));
 return cleanAttempt({lang,phase,engine,provider,requests:nat(trial?.requests,2)?trial.requests:null,outcome:valid?(['opportunities','goals','drafts','editorial_actions'].some(k=>data[k].length)?'structured_output':'empty_output'):'no_valid_output',skill_refs:engine==='opencode_agent'?refsFor({skill_refs:trial?.skillRefs}):[]});
}
function cleanAttempt(a){
 if(!langs.includes(a?.lang)||!['analysis','validation_repair'].includes(a.phase)||!['opencode_agent','direct_api'].includes(a.engine)||!providers.includes(a.provider)||!['structured_output','empty_output','no_valid_output'].includes(a.outcome)||!(a.requests===null||nat(a.requests,2)))return null;
 return {lang:a.lang,phase:a.phase,engine:a.engine,provider:a.provider,requests:a.requests,outcome:a.outcome,skill_refs:a.engine==='opencode_agent'?refsFor(a):[]};
}
function summarizeResearch(report,slot){
 const start=Date.parse(slot),at=Date.parse(report?.pipeline_run);
 if(!Number.isFinite(start)||!Number.isFinite(at)||at<start||at>=start+10800000||at>Date.now())throw Error('research_report_slot_invalid');
 const raw=report?.stage_results?.geo_analysis?.research_attempts;
 if(!Array.isArray(raw)||raw.length>24)throw Error('research_attempts_unavailable');
 const attempts=raw.map(cleanAttempt);
 if(attempts.some(a=>!a))throw Error('research_attempt_invalid');
 const total=attempts.reduce((n,a)=>n+(a.requests||0),0);
 if(total>10)throw Error('research_request_cap');
 const persisted={};
 for(const k of ['opportunities','goals','drafts','editorial_actions']){
  const stage=report?.stages?.[k],n=report?.summary?.['persisted_'+k];
  persisted[k]=stage&&['success','partial'].includes(stage.status)&&nat(n)?n:null;
 }
 const locales=langs.map(lang=>({lang,status:['analyzed','missing_evidence','model_unavailable','budget_deferred'].includes(report?.stage_results?.geo_analysis?.languages?.[lang]?.status)?report.stage_results.geo_analysis.languages[lang].status:'not_run'}));
 return {version:1,slot,completed_at:report.pipeline_run,dashboard_synced:report.dashboard_synced===true,requests:attempts.every(a=>a.requests!==null)?total:null,attempts,locales,persisted};
}
function researchBrief(m){
 if(m?.version!==1||!Array.isArray(m.attempts)||m.attempts.length>24)return null;
 const attempts=m.attempts.map(cleanAttempt);if(attempts.some(a=>!a))return null;
 const agents=attempts.filter(a=>a.engine==='opencode_agent'),names=[...new Set(agents.flatMap(a=>a.skill_refs.map(s=>s.name)))];
 return {requests:nat(m.requests,10)?m.requests:null,locales:Array.isArray(m.locales)?m.locales.filter(x=>x.status==='analyzed'&&langs.includes(x.lang)).length:null,agent_attempts:agents.length,agent_structured:agents.filter(a=>a.requests>0&&a.outcome==='structured_output').length,skills:names,editorial:nat(m.persisted?.editorial_actions)?m.persisted.editorial_actions:null,drafts:nat(m.persisted?.drafts)?m.persisted.drafts:null};
}
module.exports={attempt,summarizeResearch,researchBrief};

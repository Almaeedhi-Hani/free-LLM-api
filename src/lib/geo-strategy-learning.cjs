'use strict';
// Deterministic, evidence-only decision ledger. Manual owner instructions are
// not executable code. A proposed action is not an approved or completed action.
const REVISION='translation-complete-fields-v1';
const TRANSLATION_RULE='Before answering, check each supplied slot ID exactly once, field count/order and each field_lengths bound. Translate all fields without padding. If a slot cannot be completed safely, omit it rather than inventing content. Never omit a field inside an emitted slot.';
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const rate=(a,b)=>nat(a)&&nat(b)&&b>0?Math.round(a/b*1000)/10:null;
const complete=(l,k)=>nat(l?.current?.cycles)&&l.current.cycles>0&&l.current[k]?.known===l.current.cycles&&nat(l.current[k]?.value)?l.current[k].value:null;
const slotMs=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:00:00Z$/.test(s)&&Date.parse(s)%10800000===0?Date.parse(s):NaN;
const names=['التسجيل','التحليل','التعلم المثبت','التطوير الذاتي','التحسين المستمر'];
function records(slot,current,history){
 const now=slotMs(slot),map=new Map();
 for(const row of Array.isArray(history)?history.slice(0,32):[]){
  const t=slotMs(row?.entity_id),at=Date.parse(row?.created_at);
  if(Number.isFinite(t)&&t<now&&t>=now-172800000&&at>=t&&at<t+10800000&&at<=now&&row.metadata&&!map.has(t))map.set(t,row.metadata);
 }
 if(Number.isFinite(now))map.set(now,current);
 return [...map].sort((a,b)=>a[0]-b[0]);
}
function sample(m){
 const t=m?.review?.translation;
 if(t?.storageConfirmed!==true||!nat(t.created)||!nat(t.updated)||!nat(t.requests)||!t.requests||!nat(t.selected)||!t.selected||t.created+t.updated>t.selected)return null;
 return {saved:t.created+t.updated,requests:t.requests,selected:t.selected,revision:t.strategy_revision===REVISION?REVISION:null,routing:t.routing_revision??null,prompt:t.prompt_revision??null};
}
function aggregate(rows){
 if(!rows.length)return null;
 const s=rows.reduce((a,x)=>({saved:a.saved+x.saved,requests:a.requests+x.requests,selected:a.selected+x.selected}),{saved:0,requests:0,selected:0});
 return {...s,cycles:rows.length,per_request:Math.round(s.saved/s.requests*100)/100,completion:rate(s.saved,s.selected)};
}
// The compact retry change is a distinct intervention. Do not mix historical
// prompt, routing, allocation, provider-model or skill-catalog changes with it.
const RETRY_REVISION='compact-partial-retry-v1';
const retryHash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
function retrySample(m,ms){
 const t=m?.review?.translation,k=m?.review?.skill_learning;
 if(!sample(m)||![undefined,RETRY_REVISION].includes(t.retry_revision)||t.strategy_revision!==REVISION||
 t.prompt_revision!=='localization-bounds-v3'||!['validated-yield-v1','fixed-provider-order'].includes(t.routing_revision)||
 !['drain-direct-with-skills-v1','normal-agent-fallback-v1'].includes(t.transport_revision)||
 ![4,7].includes(t.request_budget)||![6,9,12].includes(t.drain_selection_cap)||
 t.requests>t.request_budget||t.selected>t.drain_selection_cap||t.selectedWithInference!==t.selected||
 t.selectedWithoutInference!==0)return null;
 const catalog=k?.catalog,known=require('./geo-skill-learning.cjs').SKILLS;
 if(!Array.isArray(catalog)||catalog.length!==known.length||
 !known.every(name=>catalog.filter(x=>x?.name===name&&/^[a-f0-9]{64}$/.test(x.sha256||'')).length===1))return null;
 const attempts=t.providerAttempts;
 if(!Array.isArray(attempts)||!attempts.length||attempts.length>40||
 !attempts.every(a=>nat(a?.inference_requests)&&a.inference_requests<=t.request_budget)||
 attempts.reduce((n,a)=>n+a.inference_requests,0)!==t.requests)return null;
 const charged=attempts.filter(a=>a.inference_requests>0);
 if(!charged.every(a=>['groq','gemini','openrouter'].includes(a.provider)&&
 ['direct_api','opencode_agent'].includes(a.engine)&&typeof a.model==='string'&&/^[a-zA-Z0-9_.:/-]{1,120}$/.test(a.model)))return null;
 const models=[...new Set(charged.map(a=>[a.provider,a.model,a.engine].join('|')))].sort();
 const profile=retryHash([t.strategy_revision,t.prompt_revision,t.routing_revision,t.transport_revision,t.request_budget,t.drain_selection_cap,models,
 known.map(name=>catalog.find(x=>x.name===name).sha256)]);
 return {slot:new Date(ms).toISOString().replace('.000Z','Z'),profile,revision:t.retry_revision??null,saved:t.created+t.updated,requests:t.requests,selected:t.selected};
}
function retryCohort({slot,rows,historyAvailable}){
 const now=slotMs(slot),samples=rows.map(([ms,m])=>retrySample(m,ms)).filter(Boolean);
 const current=samples.find(s=>slotMs(s.slot)===now);
 const empty={version:1,revision:RETRY_REVISION,profile:null,first_slot:null,baseline:null,after:null,comparable:false,observed_improvement:false,causal_proof:false,status:'awaiting_comparable_receipts',added_inference_requests:0};
 if(!historyAvailable||!current||current.revision!==RETRY_REVISION)return empty;
 const matching=samples.filter(s=>s.profile===current.profile),afterRows=matching.filter(s=>s.revision===RETRY_REVISION);
 const first=afterRows[0]?.slot;
 const prior=rows.slice(0,-1).reverse().map(([,m])=>m?.review?.strategy_learning?.translation_retry_experiment).find(e=>
  e?.version===1&&e.revision===RETRY_REVISION&&e.profile===current.profile&&Number.isFinite(slotMs(e.first_slot))&&slotMs(e.first_slot)<now&&
  e.baseline&&nat(e.baseline.cycles)&&e.baseline.cycles>=3&&e.baseline.cycles<=4&&nat(e.baseline.saved)&&nat(e.baseline.requests)&&e.baseline.requests>0&&nat(e.baseline.selected)&&e.baseline.selected>=e.baseline.saved);
 const firstSlot=prior?.first_slot||first;
 const beforeRows=matching.filter(s=>s.revision===null&&slotMs(s.slot)<slotMs(firstSlot)).slice(-4);
 const baseline=prior?aggregate([prior.baseline]):aggregate(beforeRows);
 if(prior&&baseline)baseline.cycles=prior.baseline.cycles;
 const after=aggregate(afterRows.filter(s=>slotMs(s.slot)>=slotMs(firstSlot)).slice(-4));
 const comparable=!!baseline&&baseline.cycles>=3&&!!after&&after.cycles>=3;
 const improved=comparable&&after.saved*baseline.requests>baseline.saved*after.requests&&
 after.saved*baseline.selected>=baseline.saved*after.selected&&after.requests*baseline.cycles<=baseline.requests*after.cycles;
 return {...empty,profile:current.profile,first_slot:firstSlot,baseline,after,comparable,observed_improvement:!!improved,
 status:comparable?(improved?'observed_improvement':'no_observed_improvement'):'awaiting_comparable_receipts'};
}
// Track only fixed local recommendation IDs, never execute text from a receipt.
// Preserve the first observation and latest measured value. Absence of an
// observation is not resolution or a zero result.
const decisionIds=['translation-complete-fields','translation_editorial_schema','translation_slot_missing','audit_all_uncertain','audit-evidence','goal-scope'];
function trackDecisions(slot,decisions,rows,historyAvailable,current){
 const prior=historyAvailable?rows.slice(0,-1).reverse().map(([,m])=>m?.review?.strategy_learning).find(s=>s?.version===1&&Array.isArray(s.decisions)&&s.decisions.length<=6):null;
 const before=new Map((prior?.decisions||[]).filter(d=>decisionIds.includes(d?.id)).map(d=>[d.id,d]));
 const result=[];
 // A confirmed zero or an audit with some repairs is still a measurement.
 const g=current?.review?.goal_progress,a=current?.audit;
 for(const [id,old] of before){
  if(decisions.some(d=>d.id===id))continue;
  const value=id==='goal-scope'&&g?.portfolio_saved===true&&nat(g.portfolio?.needs_scope)?g.portfolio.needs_scope:id==='audit-evidence'&&['saved_skill_audit','saved_partial_audit'].includes(a?.status)&&nat(a.reviewed)&&a.reviewed>0&&nat(a.uncertain)?a.uncertain:null;
  if(value!==null)decisions.push({...old,current:value,status:'review_required',evidence:slot});
 }
 for(const d of decisions){
  const old=before.get(d.id);
  const validOld=old&&Number.isFinite(slotMs(old.first_seen||old.evidence))&&slotMs(old.first_seen||old.evidence)<slotMs(slot);
  const first=validOld?(old.first_seen||old.evidence):slot;
  const numeric=typeof d.current==='number'&&Number.isFinite(d.current)&&d.current>=0;
  const initial=validOld?(old.baseline??old.current??null):null;
  result.push({...d,baseline:d.id==='translation-complete-fields'?d.baseline:initial??(numeric?d.current:null),first_seen:first,last_observed:numeric?slot:(validOld?old.last_observed||old.evidence:null),observations:(validOld&&nat(old.observations)?old.observations:validOld?1:0)+(numeric?1:0),observed_this_cycle:numeric,last_value:numeric?d.current:validOld?old.last_value??old.current??null:null});
  before.delete(d.id);
 }
 // Retain only prior known recommendations, not arbitrary new IDs.
 for(const [id,d] of before){
  if(!Number.isFinite(slotMs(d.first_seen||d.evidence))||slotMs(d.first_seen||d.evidence)>=slotMs(slot))continue;
  const superseded=id.startsWith('translation_')&&result.some(x=>x.id==='translation-complete-fields');
  result.push({...d,first_seen:d.first_seen||d.evidence,last_observed:d.last_observed||d.evidence,observations:nat(d.observations)?d.observations:1,last_value:d.last_value??d.current??null,current:null,observed_this_cycle:false,status:superseded?'combined_into_experiment':'awaiting_observation'});
 }
 return result.slice(0,6);
}
function buildStrategy({slot,current,history,historyAvailable}){
 const l=current?.review?.skill_learning,g=current?.review?.goal_progress,a=current?.audit,t=current?.review?.translation;
 const rows=records(slot,current,history);
 const samples=rows.map(([ms,m])=>({ms,value:sample(m)})).filter(x=>x.value);
 const first=samples.find(x=>x.value.revision===REVISION);
 // Freeze the pre-change baseline in the protected receipt, so a rolling
 // history window never silently replaces it. Do not infer a legacy save.
 const previous=rows.slice(0,-1).reverse().map(([,m])=>m?.review?.strategy_learning?.translation_experiment).find(e=>e?.revision===REVISION&&Number.isFinite(slotMs(e.first_slot))&&slotMs(e.first_slot)<slotMs(slot)&&e.baseline&&nat(e.baseline.cycles)&&e.baseline.cycles>=3&&e.baseline.cycles<=4&&nat(e.baseline.saved)&&nat(e.baseline.requests)&&e.baseline.requests>0&&nat(e.baseline.selected)&&e.baseline.selected>=e.baseline.saved);
 const baseline=previous?aggregate([{saved:previous.baseline.saved,requests:previous.baseline.requests,selected:previous.baseline.selected}]):aggregate(first?samples.filter(x=>x.ms<first.ms&&x.value.revision===null).slice(-4).map(x=>x.value):[]);
 if(previous&&baseline)baseline.cycles=previous.baseline.cycles;
 // Routing changes are a new intervention, not evidence that the prior
 // completion rule improved. Keep its original cohort and baseline separate.
 const legacyAfter=samples.filter(x=>x.value.revision===REVISION&&x.value.routing===null&&x.value.prompt===null);
 const after=aggregate(legacyAfter.slice(-4).map(x=>x.value));
 const routingChanged=t?.routing_revision==='validated-yield-v1';
 const promptChanged=!!t?.prompt_revision;
 const comparable=!promptChanged&&!routingChanged&&!!historyAvailable&&!!baseline&&baseline.cycles>=3&&!!after&&after.cycles>=3;
 // Same max budget, no claim of causal proof; observed improvement must
 // satisfy both yield and completion, with no greater requests per cycle.
 const improved=comparable&&after.saved*baseline.requests>baseline.saved*after.requests&&after.saved*baseline.selected>=baseline.saved*after.selected&&after.requests*baseline.cycles<=baseline.requests*after.cycles;
 const retryExperiment=retryCohort({slot,rows,historyAvailable});
 const exp={revision:REVISION,first_slot:previous?.first_slot||(first?new Date(first.ms).toISOString().replace('.000Z','Z'):null),baseline,after,comparable,observed_improvement:!!improved,routing_changed:routingChanged,prompt_changed:promptChanged};
 const metrics={coverage:rate(l?.current?.cycles,l?.expected_cycles),named_loads:nat(l?.skill_usage?.loads)&&nat(l?.skill_usage?.unnamed_loads)&&l.skill_usage.unnamed_loads<=l.skill_usage.loads?rate(l.skill_usage.loads-l.skill_usage.unnamed_loads,l.skill_usage.loads):null,translation_completion:rate(complete(l,'translations'),complete(l,'translation_selected')),audit_repair:rate(complete(l,'audit_repaired'),complete(l,'audit_reviewed')),goal_actionable:rate(g?.portfolio?.actionable,g?.portfolio?.reviewed),translation_per_request:null};
 const tr=complete(l,'translations'),req=complete(l,'translation_requests');
 if(nat(tr)&&nat(req)&&req>0)metrics.translation_per_request=Math.round(tr/req*100)/100;
 let decisions=[];
 if(first||previous)decisions.push({id:'translation-complete-fields',title:'استكمال حقول وعناصر الترجمة',status:improved?'observed_improvement':'monitoring',action:'تطبيق قواعد اكتمال الحقول ومعرفات العناصر في الترجمة الحالية',metric:'ترجمات محفوظة لكل طلب',baseline:baseline?.per_request??null,current:after?.per_request??null,target:'زيادة العائد دون زيادة الطلبات، مع عدم انخفاض نسبة الاكتمال',evidence:exp.first_slot});
 if(Array.isArray(l?.proposals))for(const p of l.proposals.slice(0,3)){
  if(['translation_editorial_schema','translation_slot_missing'].includes(p.reason)&&decisions.some(x=>x.id==='translation-complete-fields'))continue;
  if(!['translation_editorial_schema','translation_slot_missing','audit_all_uncertain'].includes(p.reason)||!nat(p.cycles)||p.cycles<2)continue;
  decisions.push({id:p.reason,title:({translation_editorial_schema:'مطابقة البنية التحريرية',translation_slot_missing:'اكتمال عناصر الترجمة',audit_all_uncertain:'تحسين الأدلة للفحص'})[p.reason],status:'review_required',action:'مراجعة واختبار التحسين قبل الاعتماد',metric:'دورات تكرار المشكلة',baseline:null,current:p.cycles,target:'انخفاض تكرار المشكلة مع حفظ ضوابط الجودة',evidence:slot});
 }
 if(nat(a?.reviewed)&&a.reviewed>0&&a.repaired===0&&nat(a.uncertain)&&a.uncertain>0&&['saved_skill_audit','saved_partial_audit'].includes(a.status))decisions.push({id:'audit-evidence',title:'حل نتائج الفحص غير المحسومة',status:'review_required',action:'راجع الأدلة الرسمية وملاءمة المقتطفات قبل أي إعادة كتابة',metric:'عناصر غير محسومة في الدورة',baseline:null,current:a.uncertain,target:'انخفاض عدم الحسم دون اختلاق تصحيحات',evidence:slot});
 if(g?.portfolio_saved===true&&nat(g.portfolio?.needs_scope)&&g.portfolio.needs_scope>0)decisions.push({id:'goal-scope',title:'تحديد نطاق الأهداف القديمة',status:'review_required',action:'اعتمد نطاقًا ومعيار نجاح لكل هدف مؤهل دون حذف الأهداف',metric:'أهداف تحتاج تحديد نطاق',baseline:null,current:g.portfolio.needs_scope,target:'تقليل الأهداف غير المحددة بدليل',evidence:slot});
 decisions=trackDecisions(slot,decisions,rows,historyAvailable,current);
 const recording=l?.version===1&&l.current?.cycles>0;
 const analysis=recording&&l.history_available===true&&(Array.isArray(l.proposals)&&l.proposals.length>0||rows.slice(0,-1).some(([,m])=>m?.review?.strategy_learning?.level>=2));
 // Level 4 needs an independently verified self-developed change; level 5
 // needs measured external impact. Neither is implied by a human-approved PR.
 const level=!recording?null:!analysis?1:improved?3:2;
 return {version:1,slot,level,levels:names.map((name,i)=>({level:i+1,name,status:level===null?'unknown':i+1<=level?'met':i===2&&comparable?'not_met':'pending'})),metrics,decisions,translation_experiment:exp,translation_retry_experiment:retryExperiment,policy:'bounded_approved_translation_and_review_only',added_inference_requests:0};
}
const show=x=>typeof x==='number'&&Number.isFinite(x)?String(x):'غير متاح';
const states={review_required:'يحتاج اعتمادًا',monitoring:'مطبق — قيد القياس',observed_improvement:'تحسن مرصود (ليس إثباتًا سببيًا)',awaiting_observation:'بانتظار قياس جديد',combined_into_experiment:'مدمج في تجربة الترجمة'};
function strategyText(s,kind='advice'){
 if(s?.version!==1)return 'لا توجد قياسات استراتيجية جديدة مؤكدة بعد.';
 const rows=['📈 نضج التعلم: '+(s.level===null?'غير متاح':s.level+' من 5 — '+names[s.level-1]),'آخر دورة: '+new Date(Date.parse(s.slot)+10800000).toISOString().slice(0,16).replace('T',' ')+' (السعودية)'];
 if(kind==='memory')rows.push('','🧠 سجل توصيات النظام (ليس قرارات المالك)');
 else rows.push('','🎯 الأولويات المقاسة');
 for(const d of (s.decisions||[]).slice(0,6)){
  rows.push('',d.title+' — '+(states[d.status]||'غير مؤكد'),'المؤشر: '+d.metric,'الأساس: '+show(d.baseline)+' | الحالي: '+show(d.current));
  if(kind==='memory')rows.push('مرات الرصد: '+show(d.observations)+(d.observed_this_cycle===false?' | آخر قيمة مرصودة: '+show(d.last_value):''));
  rows.push('المطلوب: '+d.target);
 }
 const retry=s.translation_retry_experiment;
 if(retry?.revision===RETRY_REVISION&&retry.profile){rows.push('','تجربة إعادة محاولة الترجمة: '+(retry.comparable?(retry.observed_improvement?'تحسن مرصود — لا يثبت السببية':'لم يثبت تحسن مرصود'):'بانتظار عينات متكافئة'),'دورات الأساس: '+show(retry.baseline?.cycles)+' | بعد التعديل: '+show(retry.after?.cycles),'ترجمات لكل طلب: '+show(retry.baseline?.per_request)+' ← '+show(retry.after?.per_request));}
 if(!s.decisions?.length)rows.push('لا توجد توصية مستوفية للأدلة في هذه الدورة.');
 rows.push('','لا تُنفّذ النصوص الحرة تلقائيًا.');
 return rows.join('\n');
}
module.exports={REVISION,TRANSLATION_RULE,buildStrategy,strategyText};

'use strict';
// Existing stored outcomes only. No raw reviewer text, provider output,
// personal information, inferred causation, additional network/model calls.
const PERIOD=10800000;
const normalizeTitle=v=>String(v||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();
function sameGoal(a,b){
 return !!normalizeTitle(a?.title)&&normalizeTitle(a.title)===normalizeTitle(b?.title)&&(a.related_opportunity_id||null)===(b?.related_opportunity_id||null);
}
function measurable(g){
 const m=g?.success_metrics;
 return Array.isArray(m)&&m.length===1&&m[0]?.metric==='publish_linked_content'&&m[0]?.target==='1'&&typeof m[0]?.measurement==='string'&&m[0].measurement.startsWith('/');
}
// Limit the execution focus, not the stored portfolio. Distinct goals
// sharing a destination remain open and rotate in later cycles.
const goalRoute=g=>measurable(g)?g.success_metrics[0].measurement.replace(/\/$/,'')||'/':null;
function sameFocusGoal(a,b){
 return sameGoal(a,b)&&goalRoute(a)===goalRoute(b);
}
function distinctRouteFocus(rows,limit){
 const seen=new Set(),out=[];
 for(const g of rows){
  const route=goalRoute(g);
  if(route&&seen.has(route))continue;
  if(route)seen.add(route);
  if(out.length>=limit)break;
  out.push(g);
 }
 return out;
}
function focusGoals(rows,nowMs,limit=3){
 const unique=rows.filter((g,i)=>!rows.slice(0,i).some(a=>sameFocusGoal(a,g)));
 const rotate=list=>{if(!list.length)return [];const i=Math.max(0,Math.floor(nowMs/PERIOD))%list.length;return [...list.slice(i),...list.slice(0,i)]};
 return distinctRouteFocus([...rotate(unique.filter(measurable)),...rotate(unique.filter(g=>!measurable(g)))],limit);
}
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
// Read only completed, saved worker summaries. Avoid treating a repeated
// run, an attempted model response or a last-tick count as 24h performance.
function translationBounds(t){
 if(t?.request_budget===undefined&&t?.drain_selection_cap===undefined)return [4,6];
 const b=t?.request_budget,c=t?.drain_selection_cap;
 return b===4&&(c===6||c===9)||b===7&&c===12?[b,c]:null;
}
function auditBounds(a){
 const b=a?.request_budget??4,c=a?.selection_cap??4;
 return (b===3||b===4)&&c===4||b===4&&c===6?[b,c]:null;
}
function processingHistory(rows,nowMs){
 if(!Array.isArray(rows)||rows.length>=32||!Number.isFinite(nowMs))return null;
 const slots=new Map();
 for(const row of rows){
  const at=Date.parse(row?.created_at),slot=Date.parse(row?.entity_id),m=row?.metadata;
  // Use the durable UTC cycle identity, never the receipt arrival bucket.
  if(!Number.isFinite(at)||!Number.isFinite(slot)||slot%PERIOD!==0||slot>at||at>nowMs||nowMs-slot>=86400000||at-slot>=PERIOD||!m||typeof m!=='object')continue;
  const prev=slots.get(slot);
  if(!prev||at<prev.at)slots.set(slot,{slot,at,m});
 }
 const summaries=[...slots.values()].sort((a,b)=>a.slot-b.slot);
 let tr=0,ar=0,created=0,updated=0,treq=0,reviewed=0,repaired=0,uncertain=0,areq=0,unknownT=0,unknownA=0,zeroT=0,zeroA=0;
 let missing=null,remaining=null,ready=null,cooling=null;
 const rejectionKeys=['translation_slot_missing','translation_locale_mismatch','translation_faq_quality','translation_editorial_schema','translation_editorial_field_short','translation_editorial_field_long','translation_public_copy','translation_fields_invalid','translation_numeric_mismatch','translation_duplicate','translation_source_policy','translation_not_saved'];
 const rejects=Object.fromEntries(rejectionKeys.map(k=>[k,0]));
 for(const {m} of summaries){
  const t=m.review?.translation,a=m.audit;
  // Count real bounded attempts even if nothing was saved. Unknown is not zero.
  const tCalls=count(t?.requests),aCalls=count(a?.requests);
  const tb=translationBounds(t),ab=auditBounds(a);
  const knownT=!!tb&&tCalls!==null&&tCalls<=tb[0],knownA=!!ab&&aCalls!==null&&aCalls<=ab[0];
  if(knownT)treq+=tCalls;else unknownT++;
  if(knownA)areq+=aCalls;else unknownA++;
  if(tb&&['translations_saved','nothing_due'].includes(t?.status)&&[t.created,t.updated].every(x=>count(x)!==null)&&t.created+t.updated<=tb[1]&&(t.selected===undefined||count(t.selected)!==null&&t.selected<=tb[1]&&t.created+t.updated<=t.selected)&&(tCalls===null||knownT)){
   tr++;created+=t.created;updated+=t.updated;
   if(count(t.remainingMissing)!==null)missing=t.remainingMissing;
   else if(t.status==='nothing_due'&&t.missing===0)missing=0;
  }
  if(knownT&&tCalls>0&&(t?.status!=='translations_saved'||t.created+t.updated===0))zeroT++;
  // Rejections are bounded diagnostic counts, not unique tasks or successful saves.
  for(const k of rejectionKeys){const n=count(t?.rejected?.[k]);if(n!==null&&n<=100)rejects[k]+=n;}
  if(ab&&['saved_skill_audit','saved_partial_audit','nothing_due'].includes(a?.status)&&[a.reviewed,a.repaired,a.uncertain].every(x=>count(x)!==null&&x<=ab[1])&&a.repaired<=a.reviewed&&(a.selected===undefined||count(a.selected)!==null&&a.selected<=ab[1]&&a.reviewed<=a.selected&&a.uncertain<=a.selected)&&(aCalls===null||knownA)){
   ar++;reviewed+=a.reviewed;repaired+=a.repaired;uncertain+=a.uncertain;
   if(count(a.remaining)!==null)remaining=a.remaining;
   if(count(a.readyRemaining)!==null&&count(a.cooldownRemaining)!==null&&a.readyRemaining+a.cooldownRemaining===a.remaining){ready=a.readyRemaining;cooling=a.cooldownRemaining;}else{ready=null;cooling=null;}
  }
  if(knownA&&aCalls>0&&(!['saved_skill_audit','saved_partial_audit'].includes(a?.status)||a.repaired===0))zeroA++;
 }
 const topRejections=Object.entries(rejects).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,3);
 return {cycles:summaries.length,translation:tr?[tr,created,updated,treq,missing]:null,audit:ar?[ar,reviewed,repaired,uncertain,areq,remaining]:null,attempts:[treq,areq],unknown:[unknownT,unknownA],zeroOutcome:[zeroT,zeroA],queue:ready===null?null:[ready,cooling],topRejections};
}
function learningSnapshot(content,{nowMs,goals,opportunities,live,pending,completedPublicationGoals}){
 const t=content?.geoTranslationProgress;
 const tick=typeof t?.tick==='string'&&/^\d{1,10}$/.test(t.tick)?Number(t.tick)*PERIOD:null;
 const fresh=tick!==null&&tick<=nowMs&&nowMs-tick<86400000;
 const last=fresh?t.last:null;
 const records=Array.isArray(content?.geoPostPublicationAudit?.records)?content.geoPostPublicationAudit.records:null;
 const recent=records?.filter(r=>{const ts=Date.parse(r?.checked_at);return Number.isFinite(ts)&&ts<=nowMs&&nowMs-ts<86400000});
 // Sitewide historical processing counts are clearly distinguished from the
 // current locale's inventory, and from factual verification or traffic.
 return {active_goals:goals.length,measurable_goals:goals.filter(measurable).length,active_opps:opportunities.length,live_ed:count(live),pending_ed:count(pending),
  ...(completedPublicationGoals===undefined?{}:{completed_publication_goals_28d:count(completedPublicationGoals)}),
  site_translation_24h:last?[count(last.created),count(last.updated),count(last.remainingMissing??last.missing)]:null,
  site_audit_24h:recent?[recent.length,recent.filter(r=>r.status==='uncertain'||r.status==='source_unavailable').length,recent.filter(r=>r.status==='repaired').length]:null};
}
// New automated objectives need a verifiable publication milestone. Existing
// legacy objectives remain visible; no model is allowed to close or delete them.
function planGoalIntake(proposals,stored,canonical){
 const occupied=new Set(stored.filter(g=>['open','in_progress'].includes(g.status)&&measurable(g)).map(g=>canonical(g.success_metrics[0].measurement)).filter(Boolean));
 const accepted=[],deferred={missing_target:0,active_target:0,duplicate_title:0};
 for(const g of proposals){
  const target=canonical(g.publication_target);
  if(!target){deferred.missing_target++;continue}
  if(occupied.has(target)){deferred.active_target++;continue}
  if([...stored,...accepted].some(x=>normalizeTitle(x.title)===normalizeTitle(g.title))){deferred.duplicate_title++;continue}
  occupied.add(target);accepted.push({...g,publication_target:target});
 }
 return {accepted,deferred};
}

 // Explicitly scoped legacy goals from the stored owner-approved portfolio.
 // A path is a publication milestone only, never evidence of ranking,
 // regulatory verification or conversion. No fuzzy title/topic inference.
const LEGACY_TARGETS=new Map([
 ['توضيح نطاق الباقات والرسوم المهنية مقابل الرسوم الحكومية المحتملة بعد التحقق','/packages'],
 ['draft original package scope explanation with fee separation','/en/packages'],
 ['完善misa投资登记服务页面的内容深度','/zh/services/misa-license'],
 ['完善沙特公司注册服务页面内容','/zh/services/company-formation'],
 ['完善公司注册服务页面','/zh/services/company-formation'],
 ['تحسين محتوى صفحة تأسيس شركة للمستثمرين غير السعوديين','/services/company-formation'],
 ['تحسين محتوى صفحة تأسيس شركة في السعودية لغير السعوديين','/services/company-formation'],
 ['تحسين محتوى صفحة تأسيس شركة للمستثمر الأجنبي','/services/company-formation'],
 ['تحسين محتوى صفحة تأسيس شركة في السعودية','/services/company-formation']
].map(([title,path])=>[normalizeTitle(title),path]));
function legacyTarget(goal){return LEGACY_TARGETS.get(normalizeTitle(goal?.title))||null;}
// Exact, inspected legacy guide titles only. Existing guides need an
// improvement review, not another publish-new-page metric. Keep goals open,
// never infer completion, never collapse different linked opportunities.
const EXISTING_GUIDE_SCOPES=new Map([
 ['Develop comprehensive MISA registration guide','/en/insights/misa-registration-guide'],
 ['Deliver a complete MISA registration guide for foreign investors','/en/insights/misa-registration-guide'],
 ['Develop authoritative MISA registration guide','/en/insights/misa-registration-guide'],
 ['Create Comprehensive MISA Registration Guide','/en/insights/misa-registration-guide'],
 ['Enhance MISA Registration Guide','/en/insights/misa-registration-guide'],
 ['إعداد دليل شامل لتسجيل MISA للمستثمرين الأجانب','/insights/misa-registration-guide']
].map(([title,path])=>[normalizeTitle(title),path]));
function existingGuideScope(g){
 if(!g||g.related_opportunity_id||!Array.isArray(g.success_metrics)||g.success_metrics.length||g.description!=='OpenCode candidate; human and evidence review required')return null;
 return EXISTING_GUIDE_SCOPES.get(normalizeTitle(g.title))||null;
}
// Triage labels are for review only, never success metrics or permission to
// close a goal. Conservative precedence protects research and ranking goals.
function legacyLane(goal){
 const t=normalizeTitle(goal?.title);
 if(legacyTarget(goal))return 'explicit_page_copy';
 if(/\b(?:verify|verification|research|collect|validate|regulatory|official requirements)\b|تحقق|التحقق|بحث|جمع|توثيق|核验|核实|验证|研究|收集|复核/u.test(t))return 'research_verification';
 if(/\b(?:rank(?:ing)?|visibility|traffic|conversion|demand|measurement|baseline|keyword coverage|keyword relevance|impressions|clicks|ctr|enquiries)\b|ترتيب|ظهور|زيارات|قياس|الطلب الفعلي|تغطية الكلمات|关键词|排名|可见|流量|转化|测量|曝光/u.test(t))return 'performance_measurement';
 if(/\b(?:technical|seo|internal links?|canonical|schema|breadcrumb|structured data)\b|تقني|فني|الروابط الداخلية|بيانات منظمة|技术|内链|结构化|规范网址/u.test(t))return 'technical_review';
 if(/\b(?:guide|faq|content|publish|draft|article|comparison)\b|دليل|محتوى|أسئلة شائعة|مقال|نشر|指南|内容|问答|发布/u.test(t))return 'publication_scope_review';
 return 'manual_scope';
}
// Review contracts are proposed evidence requirements, not fabricated targets
// or changes to original goal definitions. Ambiguous goals retain their status.
const SCOPE_CONTRACTS=Object.freeze({
 explicit_page_copy:['publication_revision','one confirmed linked revision on an approved target route after activation'],
 research_verification:['source_review','one human-reviewed claim ledger covering the goal-specific question, dated authoritative sources and exact extracts'],
 performance_measurement:['measurement_plan','one approved baseline and comparator with an exact route/query, metric, time window and target; complete observed data required'],
 technical_review:['technical_check','one reproducible check on the exact affected route with before/after result and approved acceptance threshold'],
 publication_scope_review:['publication_plan','one owner-approved route and locale with a linked content milestone; existing page requires revision rather than duplicate creation'],
 manual_scope:['scope_decision','one owner-approved specific deliverable, target and objective acceptance test']
});
function goalScopeContract(row){
 if(!row||!SCOPE_CONTRACTS[row.lane])return null;
 const [metric,criterion]=SCOPE_CONTRACTS[row.lane];
 return {version:1,state:'review_required',metric,criterion,target:row.target||null,requires_human:true,can_close:false};
}
// Only version-matched, owner-directed preparation receipts rotate a task
// out of the next preparation batch. They never establish goal completion.
function preparedGoalScopes(goals,receipts,nowMs){
 if(!Array.isArray(receipts)||receipts.length>=1000||!Number.isFinite(nowMs))return null;
 const byId=new Map(goals.map(g=>[g.id,g])),out=new Map();
 const states=new Set(['partial_evidence_prepared','revision_draft_prepared','technical_check_passed_scope_limited','technical_baseline_passed','baseline_incomplete']);
 for(const r of receipts){
  const m=r?.metadata,g=byId.get(r?.entity_id),at=Date.parse(r?.created_at),updated=Date.parse(g?.updated_at);
  if(!g||r.actor!=='owner_directed_review'||m?.version!==1||m.id!==g.id||m.goal_title!==g.title||!states.has(m.state)||m.owner_requested_execution!==true||m.goal_closed!==false||m.public_content_changed!==false||m.human_specialist_verified!==false||!Number.isFinite(at)||!Number.isFinite(updated)||at<updated||at>nowMs||Date.parse(m.checked_at)!==at||typeof m.scope!=='string'||!m.scope.trim()||m.output==null)continue;
  if(!out.has(g.id)||out.get(g.id).at<at)out.set(g.id,{at,state:m.state});
 }
 return out;
}
// A package is a planning reference, never an executable instruction or proof
// of any member's completion. Reject stale and ambiguous membership.
function currentWorkPackages(goals,receipts,nowMs){
 if(!Array.isArray(receipts)||receipts.length>=100||!Number.isFinite(nowMs))return null;
 const ids=new Map(goals.map(g=>[g.id,g])),out=new Map(),ambiguous=new Set(),packages=new Set();
 const validIds=new Set(['registration','rejection','cost','formation','comparison','timeline','structure','renewal','banking','knowledge','formation_visibility','market_visibility','enquiries','residency','packages','technical']);
 for(const r of receipts){
  const m=r?.metadata,at=Date.parse(r?.created_at);
  if(r.actor!=='owner_directed_planning'||m?.version!==1||m.state!=='grouped_execution_plan'||m.goal_closed!==false||m.public_content_changed!==false||!validIds.has(m.id)||!Number.isFinite(at)||at>nowMs||Date.parse(m.checked_at)!==at||r.entity_id!==new Date(at).toISOString().slice(0,10)+':'+m.id||!Array.isArray(m.members)||m.members.length>500)continue;
  for(const member of m.members){
   const goal=ids.get(member?.id);
   if(!goal||goal.title!==member.title||Date.parse(goal.updated_at)!==Date.parse(member.updated_at)||!Number.isFinite(Date.parse(goal.updated_at))||Date.parse(goal.updated_at)>at)continue;
   if(out.has(goal.id)&&out.get(goal.id)!==m.id)ambiguous.add(goal.id);
   else out.set(goal.id,m.id);
  }
 }
 for(const id of ambiguous)out.delete(id);
 for(const id of out.values())packages.add(id);
 return {byGoal:out,packages};
}
function reviewGoalPortfolio(goals,progress,liveRoutes,canonical,limit=3,scopeReceipts=[],nowMs=Date.now(),workPackageReceipts=[]){
 const allowed=new Set(liveRoutes.map(canonical).filter(Boolean));
 const occupied=new Set(goals.filter(measurable).map(g=>canonical(g.success_metrics[0].measurement)).filter(Boolean));
 const rows=[],upgrades=[],seen=new Map(),routeReviewGroups=new Map(),lanes={explicit_page_copy:0,research_verification:0,performance_measurement:0,technical_review:0,publication_scope_review:0,manual_scope:0};
 // Measured goals retain precedence. Exact title duplicates are grouped,
 // not removed; different linked opportunities or metrics remain distinct.
 const sorted=goals.slice().sort((a,b)=>Number(measurable(b))-Number(measurable(a))||String(a.created_at).localeCompare(String(b.created_at))||String(a.id).localeCompare(String(b.id)));
 const totals={reviewed:0,measurable:0,actionable:0,awaiting_publication:0,legacy_linked:0,duplicate_candidates:0,needs_scope:0,metric_candidates:0,excluded:0,existing_route_review:0,shared_route_review:0};
 for(const g of sorted){
  const p=progress.get(g.id);
  totals.reviewed++;
  if(!p){totals.excluded++;rows.push({id:g.id,state:'excluded_or_unverified'});continue;}
  const key=normalizeTitle(g.title)+'|'+(g.related_opportunity_id||'')+'|'+(measurable(g)?canonical(g.success_metrics[0].measurement):'');
  const duplicate=seen.get(key);
  if(duplicate){totals.duplicate_candidates++;rows.push({id:g.id,state:'duplicate_candidate',canonical_id:duplicate});continue;}
  seen.set(key,g.id);
  const row={id:g.id,state:'needs_scope',linked_pending:p.linked_pending,linked_published:p.linked_published};
  if(measurable(g)){
   totals.measurable++;row.target=canonical(g.success_metrics[0].measurement);
   if(p.completion_event)row.state='publication_proven';
   else if(p.linked_pending>0){row.state='awaiting_publication';totals.awaiting_publication++;}
   else {row.state='actionable';totals.actionable++;}
  }else{
   row.lane=legacyLane(g);lanes[row.lane]++;
   if(p.linked_published>0)totals.legacy_linked++;
   const guide=canonical(existingGuideScope(g));
   if(guide&&allowed.has(guide)&&p.linked_pending===0&&p.linked_published===0){
    const prior=routeReviewGroups.get(guide);
    if(prior){
     prior.goal_ids.push(g.id);row.state='shared_route_review';row.canonical_id=prior.canonical_id;totals.shared_route_review++;
    }else{
     routeReviewGroups.set(guide,{target:guide,canonical_id:g.id,goal_ids:[g.id]});
     row.state='existing_route_review';totals.existing_route_review++;
    }
    row.target=guide;totals.needs_scope++;rows.push(row);continue;
   }
   const target=legacyTarget(g);
   if(target&&allowed.has(target)&&!occupied.has(target)&&p.linked_published===0&&Array.isArray(g.success_metrics)&&g.success_metrics.length===0){
    row.state='metric_candidate';row.target=target;totals.metric_candidates++;occupied.add(target);
    if(upgrades.length<Math.max(0,Math.min(3,limit)))upgrades.push({id:g.id,target});
   }else{
    row.state=target&&occupied.has(target)?'covered_target_review':p.linked_published>0?'legacy_linked_review':'needs_scope';
    totals.needs_scope++;
   }
  }
  rows.push(row);
 }
 const goalsById=new Map(goals.map(g=>[g.id,g]));
 for(const row of rows){
  const scope=goalScopeContract(row),g=goalsById.get(row.id);
  if(scope&&g){
   // The original title is data for review, never a new executable instruction.
   row.scope_proposal={...scope,subject:typeof g.title==='string'?g.title.replace(/\s+/g,' ').trim().slice(0,240):null,proposed_deliverables:1};
  }
 }
 const priority={critical:0,high:1,medium:2,low:3};
 const prepared=preparedGoalScopes(goals,scopeReceipts,nowMs);
 const grouped=currentWorkPackages(goals,workPackageReceipts,nowMs);
 const reviewQueue=[],preparedScopes=[],selectedPackages=new Set(),chosenByLane=new Map();
 // Prioritize globally before reserving a shared work package. Iterating lanes
 // first allowed a lower-priority member to consume the package of a later,
 // higher-priority member. Retain at most two items per lane and one per
 // package; neither planning nor preparing a scope is completion.
 const candidates=rows.filter(r=>r.lane&&r.scope_proposal&&r.state!=='metric_candidate'&&r.state!=='shared_route_review').sort((a,b)=>(priority[goalsById.get(a.id)?.priority]??4)-(priority[goalsById.get(b.id)?.priority]??4)||String(goalsById.get(a.id)?.created_at).localeCompare(String(goalsById.get(b.id)?.created_at))||String(a.id).localeCompare(String(b.id)));
 for(const r of candidates){
  if(prepared?.has(r.id)){
   const receipt=prepared.get(r.id);
   preparedScopes.push({goal_id:r.id,lane:r.lane,state:receipt.state,prepared_at:new Date(receipt.at).toISOString(),requires_review:true,can_close:false});
   continue;
  }
  const chosen=chosenByLane.get(r.lane)||0;
  if(chosen>=2)continue;
  const workPackage=grouped?.byGoal.get(r.id);
  if(workPackage&&selectedPackages.has(workPackage))continue;
  if(workPackage)selectedPackages.add(workPackage);
  chosenByLane.set(r.lane,chosen+1);
  reviewQueue.push({goal_id:r.id,lane:r.lane,priority:goalsById.get(r.id)?.priority||null,...r.scope_proposal,...(workPackage?{work_package:workPackage}:{})});
 }
 return {totals,rows,upgrades,lanes,reviewQueue,preparedScopes,workPackageSummary:grouped?{packages:grouped.packages.size,mapped_goals:grouped.byGoal.size,selected_packages:selectedPackages.size}:null,scopeReceiptStatus:prepared===null?'unavailable':'available',routeReviewGroups:[...routeReviewGroups.values()]};
}
// Select existing measurable work ahead of legacy investigation. Do not
// starve goals whose exact pending publication is already in the queue.
function focusActionableGoals(rows,pending,nowMs,limit=3){
 const hasPending=g=>pending.some(i=>Array.isArray(i.evidence_ids)&&i.evidence_ids.includes('goal_'+g.id));
 const occupied=new Set(rows.filter(hasPending).map(goalRoute).filter(Boolean));
 const available=rows.filter(g=>!hasPending(g)&&!occupied.has(goalRoute(g)));
 const measured=focusGoals(available.filter(measurable),nowMs,limit);
 if(measured.length)return measured;
 return focusGoals(available.filter(g=>!measurable(g)),nowMs,Math.min(1,limit));
}

// Measured exposure is a review priority, not a predicted traffic gain.
// Keep one rotating exploration slot and never change goal status or metrics.
function focusMeasuredGoals(rows,pending,nowMs,limit=3,signals=null){
 const fallback=focusActionableGoals(rows,pending,nowMs,limit);
 if(limit<2||!signals||typeof signals!=='object')return fallback;
 const hasPending=g=>pending.some(i=>Array.isArray(i.evidence_ids)&&i.evidence_ids.includes('goal_'+g.id));
 const occupied=new Set(rows.filter(hasPending).map(goalRoute).filter(Boolean));
 const eligible=rows.filter(g=>measurable(g)&&!hasPending(g)&&!occupied.has(goalRoute(g)));
 const rank={critical:0,high:1,medium:2,low:3};
 const measuredRows=eligible.filter((g,i)=>!eligible.slice(0,i).some(a=>sameFocusGoal(a,g))).flatMap(g=>{
  const s=signals[g.success_metrics[0].measurement];
  if(!s||s.coverageDays!==28||s.observedDays!==28||count(s.impressions)===null||count(s.clicks)===null||s.clicks>s.impressions||s.impressions===0)return [];
  return [{g,exposure:s.impressions-s.clicks}];
 }).sort((a,b)=>(rank[a.g.priority]??4)-(rank[b.g.priority]??4)||b.exposure-a.exposure||String(a.g.id).localeCompare(String(b.g.id)));
 if(!measuredRows.length)return fallback;
 const chosen=distinctRouteFocus(measuredRows.map(x=>x.g),Math.min(2,limit-1));
 return distinctRouteFocus([...chosen,...fallback.filter(g=>!chosen.some(x=>x.id===g.id))],limit);
}
module.exports={goalScopeContract,existingGuideScope,focusMeasuredGoals,processingHistory,sameGoal,measurable,focusGoals,focusActionableGoals,learningSnapshot,planGoalIntake,reviewGoalPortfolio,legacyTarget,legacyLane};

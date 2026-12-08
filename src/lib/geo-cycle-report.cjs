'use strict';
const n=v=>Number.isSafeInteger(v)&&v>=0?String(v):'غير مؤكد';
const metric=(v,cycles)=>v&&Number.isSafeInteger(v.value)&&v.known===cycles?n(v.value):'غير مكتمل'+(Number.isSafeInteger(v?.value)?' ('+v.value+' مسجلة)':'');
const status=(fn,v)=>typeof v==='string'?fn(v):'غير مؤكد';
const shortNames={'content-strategy':'استراتيجية المحتوى','evidence-verification':'التحقق من الأدلة','growth-learning':'التعلم من النتائج'};
const time=now=>new Date(Date.parse(now)+10800000).toISOString().slice(0,16).replace('T',' ');
function formatCycleReport({now,audit:a,translation:t,goals:g,learning:l,research:r,strategy:s,credit,tavily,geminiText,label=x=>x}){
 const audited=['saved_skill_audit','saved_partial_audit'].includes(a?.status)?a:{};
 const translated=t?.storageConfirmed===true||t?.status==='translations_saved'?t:{};
 const rows=['🧠 تقرير الجودة والتعلم',time(now)+' | توقيت السعودية','','🔎 فحص المحتوى',status(label,a?.status),'• تمت مراجعة: '+n(audited.reviewed)+' من '+n(audited.selected),'• إصلاحات محفوظة: '+n(audited.repaired),'• غير محسومة: '+n(audited.uncertain),'• متبقية للفحص: '+n(audited.remaining),'• الطلبات: نموذج '+n(a?.status==='audit_unavailable'?null:a?.requests)+'، بحث '+n(a?.status==='audit_unavailable'?null:a?.searchRequests)];
 const aq=audited.audit_quality;
 if(aq?.version===1&&aq.confirmed===true&&aq.counts){const q=aq.counts;rows.push('• سليم بحسب النموذج: '+n(q.model_no_issue),'• أدلة غير متاحة: '+n(q.source_unavailable),'• غير حاسم: '+n(q.model_uncertain)+' | بلا حكم: '+n(q.no_verdict),'• إصلاح لم يُحفظ: '+n(q.rewrite_not_saved));}
 if(t)rows.push('','🌐 الترجمة','• محفوظة: '+n(translated.created)+' من '+n(t.selected),'• تحديثات: '+n(translated.updated),'• متبقية: '+n(translated.remainingMissing),'• طلبات النموذج: '+n(t.status==='translation_unavailable'?null:t.requests));
 if(g)rows.push('','🎯 الأهداف والذاكرة','• أغلقت بدليل: '+n(g.status==='checked'?g.closed:null),'• مفتوحة وقت الفحص: '+n(g.active),'• جاهزة للتنفيذ: '+n(g.portfolio?.actionable),'• تحتاج تحديد نطاق: '+n(g.portfolio?.needs_scope),'• حفظ التصنيف: '+(g.portfolio_saved===true?'مؤكد':'غير مؤكد'));
 if(g?.portfolio_saved===true&&Number.isSafeInteger(g.work_packages?.mapped_goals)&&Number.isSafeInteger(g.work_packages?.packages))rows.push('• حزم عمل مترابطة: '+n(g.work_packages.packages)+' | أهداف مرتبطة: '+n(g.work_packages.mapped_goals)+' (خطط لا إنجازات)');
 if(g?.portfolio_saved===true&&Number.isSafeInteger(g.scope_prepared))rows.push('• أعمال تحديد نطاق جرى إعدادها: '+n(g.scope_prepared)+' (لا تعني إغلاق الهدف)');
 if(g?.portfolio_saved===true&&Number.isSafeInteger(g.scope_proposals))rows.push('• مقترحات تحديد النطاق المحفوظة: '+n(g.scope_proposals)+(Number.isSafeInteger(g.scope_review_queue)?' | للمراجعة الآن: '+n(g.scope_review_queue):''));
 rows.push('','📈 تعلم اليوم');
 if(l?.version===1){
  const c=l.current||{},u=l.skill_usage||{},p=l.previous||{};
  rows.push('• الدورات: '+n(c.cycles)+' من '+n(l.expected_cycles),'• ترجمة: '+metric(c.translations,c.cycles)+'، إصلاح: '+metric(c.audit_repaired,c.cycles),'• أهداف منجزة: '+metric(c.goals_closed,c.cycles));
  const gc=l.guide_consolidation;
  if(gc?.status==='saved_verified')rows.push('• توحيد الأدلة: '+n(gc.revised)+' صفحات مصححة، '+n(gc.retired)+' مسودات محفوظة كمرفوضة');
  else if(gc?.status==='previously_saved')rows.push('• توحيد الأدلة سابقًا: '+n(gc.previously_retired)+' مسودات');
  else if(gc)rows.push('• توحيد الأدلة: لم يُحفظ تعديل جديد');
  const d=l.drain_allocation;
  if(d?.active===true)rows.push('• وضع تصفية التراكم: نشط | سقف الترجمة '+n(d.translation_cap)+'، نقل '+n(d.review_reallocated)+' من المراجعة الخاملة');
  const backlog=l.backlog,delta=v=>Number.isSafeInteger(v)?(v>0?'+'+v:String(v)):'غير مؤكد';
  if(backlog?.status==='observed')rows.push('• صافي المتبقي/24س: ترجمة '+delta(backlog.translation?.last_24h?.net_change)+'، فحص '+delta(backlog.audit?.last_24h?.net_change));
  if(l.comparable&&c.translations?.known===c.cycles&&p.translations?.known===p.cycles)rows.push('• الترجمة: أمس '+n(p.translations.value)+'، اليوم '+n(c.translations.value));
  else rows.push('• مقارنة أمس: بيانات غير مكتملة');
  if(s?.version===1)rows.push('• النضج: '+n(s.level)+' من 5','• اكتمال الترجمة: '+(s.metrics?.translation_completion==null?'غير متاح':s.metrics.translation_completion+'%'),'• توصيات استراتيجية: '+n(s.decisions?.length));
  rows.push('','🛠 مهارات الوكلاء','• مهارات المستودع: '+n(l.catalog_count),'• مرات التحميل: '+n(u.loads)+' (بلا اسم: '+n(u.unnamed_loads)+')');
  if(l.catalog_changes)rows.push('• منذ آخر رصد أمس: '+n(l.catalog_changes.added?.length)+' جديدة، '+n(l.catalog_changes.updated?.length)+' محدثة');
  else rows.push('• تغير المهارات: لا يوجد خط أساس');
  const names=Array.isArray(u.skills)?u.skills.filter(v=>v.scored_attempts>0).slice(0,4):[];
  for(const v of names)rows.push('• '+(shortNames[v.name]||v.name)+': '+n(v.useful_slots)+' من '+n(v.offered_slots)+' نتائج مفيدة');
  if(!names.length)rows.push('• الأداء الفردي: عينات غير كافية');
  const ps=Array.isArray(l.proposals)?l.proposals:[];
  rows.push(l.history_available?'• مقترحات تطوير موثقة: '+ps.length+' (تحتاج اعتمادًا)':'• المقترحات: التاريخ غير متاح');
  const trial=l.improvement_trial;
  if(trial?.version===1){
   if(trial.candidate?.contract_passed===true)rows.push('• مرشح تطوير: '+(shortNames[trial.candidate.skill]||trial.candidate.skill),'• اختبار البنية: '+n(trial.candidate.trial?.passed)+' من '+n(trial.candidate.trial?.total)+' (3 لغات)',(l.semantic_trial?.comparison?.complete?'• أداء النموذج: مقارنة معزولة مكتملة للمراجعة':l.semantic_trial?.comparison?'• أداء النموذج: اختبار معزول جزئي':'• أداء النموذج: لم يُختبر'),'• الاعتماد والتفعيل: بانتظار المراجعة');
   else if(trial.status==='awaiting_evidence')rows.push('• مرشحات الاختبار: أدلة غير كافية');
   else if(trial.status==='candidate_already_in_repository')rows.push('• مرشح التطوير: موجود في المستودع');
   else rows.push('• اختبار المرشح: غير مكتمل');
  }
  const exp=l.audit_experiment;
  if(exp?.version===1){rows.push('• قياس المهارة: '+(exp.status==='baseline_ready_review_required'?'خط أساس جاهز للمراجعة':exp.status==='observed_improvement_review_required'?'تحسن مرصود يحتاج مراجعة':exp.status==='no_improvement_review_required'?'لم يتحقق التحسن المطلوب':exp.status==='collecting_after'?'جمع نتائج النسخة الجديدة':exp.status==='collecting_baseline'?'جمع خط الأساس':'لا توجد عينة مؤكدة'),'• دورات الأساس: '+n(exp.baseline?.cycles)+' | المقارنة: '+n(exp.after?.cycles));
   if(exp.baseline_frozen)rows.push('• خط الأساس: محفوظ ببصمة النسخة');
   if(exp.recommendation==='request_revert_to_base_hash')rows.push('• القرار: مراجعة التراجع إلى النسخة الأصلية');
   if(exp.comparable)rows.push('• نتائج محسومة/طلب: '+exp.baseline.yield_per_request+' ← '+exp.after.yield_per_request+' (ليست إثباتًا سببيًا)');}
  const sem=l.semantic_trial?.comparison;
  if(sem)rows.push('• اختبار سلوكي معزول: الأساس '+n(sem.baseline)+'/'+n(sem.baseline_batches*3)+'، المرشح '+n(sem.candidate)+'/'+n(sem.candidate_batches*3)+' | '+(sem.complete?'مكتمل للمراجعة':sem.finished?'غير مكتمل — توقفت المحاولات':'جمع عينات'));
  const b=l.business_evidence;
  if(b?.version===1)rows.push('','📊 الأثر المسجل (28 يومًا)','• ظهور '+n(b.current?.impressions)+'، نقرات '+n(b.current?.clicks)+' | تغطية '+n(b.current?.finalized_days)+'/28','• طلبات محفوظة '+n(b.recorded_leads_28d)+'، استشهادات موثقة '+n(b.documented_ai_cited_28d),'• تغطية تتبع الطلبات: '+n(b.lead_tracking?.covered_days)+'/28 يومًا (المحفوظ فقط، لا جميع الطلبات)','• '+(b.comparable?'مقارنة مكتملة؛ دون إثبات السببية':'لا مقارنة مؤكدة بعد'));
  rows.push('• التنزيل الخارجي: غير مفعّل');
 }else rows.push('• لا توجد قياسات مهارية في سجل الدورة');
 if(r)rows.push('','🔬 البحث — الدورة السابقة',time(r.slot),'• لغات حللت: '+n(r.locales)+' من 3','• الطلبات: '+n(r.requests),'• مسودات: '+n(r.drafts)+'، محتوى تحريري: '+n(r.editorial),'• OpenCode: '+n(r.agent_structured)+' من '+n(r.agent_attempts)+' مقترحات هيكلية','• المهارات: '+(Array.isArray(r.skills)&&r.skills.length?r.skills.map(x=>shortNames[x]||x).join('، '):'غير مرصودة'));
 rows.push('','⚙️ الحصص',String(credit||'Firecrawl: غير مؤكد').slice(0,150),String(tavily||'Tavily: غير مؤكد').slice(0,150),String(geminiText||'Gemini: غير مؤكد').split('\n').slice(0,3).join('\n').slice(0,240));
 const rejects=Object.entries(t?.rejected||{}).filter(([,v])=>Number.isSafeInteger(v)&&v>0).sort((x,y)=>y[1]-x[1]).slice(0,2);
 if(rejects.length)rows.push('','⚠️ أبرز إخفاقات الترجمة',...rejects.map(([k,v])=>'• '+label(k)+': '+v));
 return rows.join('\n');
}
// Only our fixed headings receive markup. Dynamic text is escaped before
// transmission. Other bot messages retain their existing plain-text format.
const escapeHtml=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function cycleHtml(plain){
 return String(plain).split('\n').map(line=>/^(🧠|🔎|🌐|🎯|📈|🛠|🔬|⚙️|⚠️|📊) /.test(line)?'<b>'+escapeHtml(line)+'</b>':escapeHtml(line)).join('\n');
}
module.exports={formatCycleReport,cycleHtml};

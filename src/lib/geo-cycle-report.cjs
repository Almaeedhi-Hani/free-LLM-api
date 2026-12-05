'use strict';
const n=v=>Number.isSafeInteger(v)&&v>=0?String(v):'غير مؤكد';
const metric=(v,cycles)=>v&&Number.isSafeInteger(v.value)&&v.known===cycles?n(v.value):'غير مكتمل'+(Number.isSafeInteger(v?.value)?' ('+v.value+' مسجلة)':'');
const status=(fn,v)=>typeof v==='string'?fn(v):'غير مؤكد';
const shortNames={'content-strategy':'استراتيجية المحتوى','evidence-verification':'التحقق من الأدلة','growth-learning':'التعلم من النتائج'};
function formatCycleReport({now,audit:a,translation:t,goals:g,learning:l,credit,tavily,geminiText,label=x=>x}){
 const audited=['saved_skill_audit','saved_partial_audit'].includes(a?.status)?a:{};
 const translated=t?.storageConfirmed===true||t?.status==='translations_saved'?t:{};
 const rows=['🧠 تقرير الجودة والتعلم','الدورة: '+new Date(Date.parse(now)+10800000).toISOString().slice(0,16).replace('T',' ')+' (السعودية)','','🔎 فحص المحتوى — '+status(label,a?.status),'المراجعة: '+n(audited.reviewed)+' / '+n(audited.selected)+' | إصلاح: '+n(audited.repaired),'غير محسوم: '+n(audited.uncertain)+' | متبقٍ: '+n(audited.remaining),'طلبات النموذج: '+n(a?.status==='audit_unavailable'?null:a?.requests)+' | البحث: '+n(a?.status==='audit_unavailable'?null:a?.searchRequests)];
 if(t)rows.push('','🌐 الترجمة — '+status(label,t.status),'محفوظة: '+n(translated.created)+' / '+n(t.selected)+' | تحديث: '+n(translated.updated),'ناقصة: '+n(translated.remainingMissing)+' | طلبات: '+n(t.status==='translation_unavailable'?null:t.requests));
 if(g)rows.push('','🎯 الأهداف والذاكرة','أغلقت بدليل: '+n(g.closed)+' | مفتوحة وقت الفحص: '+n(g.active),'جاهزة: '+n(g.portfolio?.actionable)+' | تحتاج تحديد: '+n(g.portfolio?.needs_scope),'حفظ التصنيف: '+(g.portfolio_saved===true?'مؤكد':'غير مؤكد'));
 rows.push('','📈 تعلم اليوم');
 if(l?.version===1){
  const c=l.current||{},u=l.skill_usage||{},p=l.previous||{};
  rows.push('دورات موثقة: '+n(c.cycles)+' / '+n(l.expected_cycles),'مهارات المستودع: '+n(l.catalog_count)+' | مرات التحميل: '+n(u.loads),'تحميل بلا اسم موثق: '+n(u.unnamed_loads),'ترجمات: '+metric(c.translations,c.cycles)+' | إصلاحات: '+metric(c.audit_repaired,c.cycles),'أهداف منجزة: '+metric(c.goals_closed,c.cycles));
  if(l.catalog_changes)rows.push('تغير المخزون منذ آخر رصد أمس: +'+n(l.catalog_changes.added?.length)+' جديدة | '+n(l.catalog_changes.updated?.length)+' محدثة');
  else rows.push('تغير المهارات: لا يوجد خط أساس موثق');
  rows.push('إصلاح المسودات: '+metric(c.draft_repairs,c.cycles)+' | نطاق القياس: ترجمة وفحص وإصلاح');
  const names=Array.isArray(u.skills)?u.skills.filter(v=>v.scored_attempts>0).slice(0,4):[];
  for(const v of names)rows.push((shortNames[v.name]||v.name)+' ('+({translation:'ترجمة',audit:'فحص',repair:'إصلاح'}[v.task]||'مهمة')+'): '+n(v.useful_slots)+' / '+n(v.offered_slots)+' نتائج مفيدة');
  if(!names.length)rows.push('أداء المهارات منفردة: لا توجد عينات كافية');
  if(l.comparable&&c.translations?.known===c.cycles&&p.translations?.known===p.cycles)rows.push('الترجمات: أمس '+n(p.translations.value)+' ← اليوم '+n(c.translations.value));
  else rows.push('مقارنة أمس: بيانات غير مكتملة');
  if(l.history_available){
   const ps=Array.isArray(l.proposals)?l.proposals:[];
   rows.push('مقترحات تطوير موثقة: '+ps.length+' (تحتاج اعتمادًا)');
   for(const p of ps.slice(0,3))rows.push('• '+(shortNames[p.skill]||p.skill)+' — '+n(p.cycles)+' دورات: '+({translation_editorial_schema:'بنية الترجمة',translation_slot_missing:'عناصر ترجمة مفقودة',audit_all_uncertain:'نتائج فحص غير حاسمة'}[p.reason]||'تحتاج مراجعة'));
  }else rows.push('مقترحات التطوير: التاريخ غير متاح');
  rows.push('تثبيت خارجي تلقائي: غير مفعّل');
 }else rows.push('قياس المهارات اليوم: غير متاح في سجل هذه الدورة');
 rows.push('','⚙️ الحصص والاتصال',String(credit||'Firecrawl: غير مؤكد').slice(0,180),String(tavily||'Tavily: غير مؤكد').slice(0,180),String(geminiText||'Gemini: غير مؤكد').split('\n').slice(0,3).join('\n').slice(0,300));
 const rejects=Object.entries(t?.rejected||{}).filter(([,v])=>Number.isSafeInteger(v)&&v>0).sort((x,y)=>y[1]-x[1]).slice(0,2);
 if(rejects.length)rows.push('أبرز إخفاقات الترجمة: '+rejects.map(([k,v])=>label(k)+': '+v).join('، '));
 rows.push('النتائج المفيدة ليست إثباتًا لأثر المهارة أو صحة الحقائق.');
 return rows.join('\n');
}
module.exports={formatCycleReport};

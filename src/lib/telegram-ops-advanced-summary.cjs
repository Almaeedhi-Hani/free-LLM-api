'use strict';
// Plain Telegram text. Keep diagnostic receipts in the existing storage;
// never turn missing counts into successful zero-output results.
const num=v=>Number.isSafeInteger(v)&&v>=0;
const n=v=>num(v)?String(v):'غير مؤكد';
const names={groq:'Groq',openrouter:'OpenRouter',gemini:'Gemini'};
function attempts(value){
 if(!Array.isArray(value))return '';
 const latest=new Map();
 for(const a of value){
  if(!a||!Object.hasOwn(names,a.provider)||typeof a.result!=='string')continue;
  latest.set(a.provider,a.result);
 }
 return [...latest].map(([p,result])=>names[p]+' '+(result==='proposed'?'✓':result==='verified_daily_budget_missing'?'حصة غير مؤكدة':/timeout|deadline/.test(result)?'مهلة':/quota|rate_limit|reserve/.test(result)?'حد الحصة':result==='no_usable_proposals'?'بلا نتائج':/truncated/.test(result)?'رد ناقص':'تعثر')).join(' · ');
}
function balance(v){
 if(!v||!num(v.remaining)||!num(v.plan))return 'غير مؤكد';
 return n(v.remaining)+' / '+n(v.plan)+(num(v.reserve)?' (احتياطي '+n(v.reserve)+')':'')+(v.blocked?' · متوقف':'');
}
function gemini(text){
 if(typeof text!=='string')return ['Gemini: الحصة غير مؤكدة'];
 const rows=text.split('\n');
 const unavailable=rows.some(x=>x.includes('رصيد الحصة: غير مؤكد')||x.includes('الحجز الذري غير مفعّل'));
 const observed=rows.find(x=>x.startsWith('طلبات توليد مرصودة: '));
 const count=observed?.match(/^طلبات توليد مرصودة: 0 /)?' · توليد مرصود: 0': '';
 if(unavailable)return ['Gemini: الحصة غير مؤكدة'+count];
 // Never infer a quota balance from observations. Keep verified group details bounded.
 const groups=rows.filter(x=>x.includes('متاح ضمن السقف المحافظ'));
 return groups.length?['Gemini: حصة مؤكدة',...groups.slice(0,2).map(x=>'  '+x.slice(0,180)),...(groups.length>2?['  مجموعات أخرى: '+(groups.length-2)]:[])]:['Gemini: الحصة غير مؤكدة'];
}
function render({audit:a={},translation:t,goalProgress:g,credit,tavily,geminiText}={},label=String){
 const unavailable=a.status==='audit_unavailable';
 const an=v=>unavailable?'غير مؤكد':n(v);
 const warning=unavailable||a.status==='saved_partial_audit'||(num(a.uncertain)&&a.uncertain>0)||(t&&t.status!=='translations_saved'&&t.status!=='nothing_due')||!num(a.repaired);
 const lines=['📊 تقرير دورة النظام',warning?'⚠️ نتائج جزئية أو تحتاج متابعة':'حالة الفحص: '+label(a.status),'','🧠 جودة المحتوى',
 '• مراجعة النموذج: '+an(a.reviewed)+' / '+an(a.selected),
 '• إصلاح محفوظ: '+an(a.repaired)+' | غير محسوم: '+an(a.uncertain),
 '• متبقي للفحص: '+an(a.remaining)];
 if(!unavailable&&(num(a.notFound)&&a.notFound>0||num(a.visibilityUnavailable)&&a.visibilityUnavailable>0))lines.push('• ظهور النص: مفقود '+n(a.notFound)+' | تعذر '+n(a.visibilityUnavailable));
 const aa=attempts(a.providerAttempts);if(aa)lines.push('• النماذج: '+aa);
 if(t){
  lines.push('','🌐 الترجمة','• محفوظة: '+n(t.created)+' | تحديثات: '+n(t.updated),'• المختارة: '+n(t.selected)+' | الناقص: '+n(t.remainingMissing),'• بانتظار النشر: '+n(t.pendingAfter));
  if(t.status!=='translations_saved'&&t.status!=='nothing_due')lines.push('• الحالة: '+label(t.status));
  const reasons=Object.entries(t.rejected||{}).filter(([k,v])=>num(v)&&v>0).sort((x,y)=>y[1]-x[1]).slice(0,2);
  if(reasons.length)lines.push('• أبرز التعثرات: '+reasons.map(([k,v])=>label(k)+' ('+v+')').join('، '));
  const ta=attempts(t.providerAttempts);if(ta)lines.push('• النماذج: '+ta);
 }
 if(g){
  const p=g.portfolio;
  lines.push('','🎯 الأهداف والتعلم','• أُغلقت بدليل: '+n(g.closed)+' | مفتوحة وقت الفحص: '+n(g.active));
  if(p)lines.push('• روجعت: '+n(p.reviewed)+' | قابلة للتنفيذ: '+n(p.actionable),'• تحتاج نطاق: '+n(p.needs_scope)+' | تشابه مرشح: '+n(p.duplicate_candidates), '• حفظ التصنيف: '+(g.portfolio_saved===true?'مؤكد':'غير مؤكد'));
  if(g.status!=='checked')lines.push('• مطابقة النشر غير مؤكدة');
 }
 lines.push('','⚙️ المزودون والحصص','• طلبات النماذج: فحص '+an(a.requests)+' | ترجمة '+(t?n(t.requests):'غير مؤكد')+' | البحث '+an(a.searchRequests),'• Firecrawl: '+balance(credit),'• Tavily: '+balance(tavily),...gemini(geminiText),'','الفحص بالمقتطفات لا يثبت صحة الحقائق أو الفهرسة.');
 return lines.join('\n');
}
module.exports={render};

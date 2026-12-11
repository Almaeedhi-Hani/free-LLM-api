'use client';
import {useEffect,useState} from 'react';
type Stats={cycles:number;selected:number;ready:number;resolved:number;requests:number;rate:number|null};
type Proposal={scope:string;proposal:string;skill:string;base:string;candidate:string;active:string;slot:string;status:string;baseline:Stats;after:Stats;contract:{passed:number;total:number};patch:string;model_behavior_tested:boolean};
type Decision='approve'|'reject'|'withdraw'|'request_rollback';
type Data={proposal:Proposal|null;history:{id:string;scope:string;proposal:string;decision:Decision;createdAt:string}[];allowed:Decision[]};
const labels:Record<Decision,string>={approve:'اعتماد التجربة',reject:'رفض التجربة',withdraw:'سحب الموافقة',request_rollback:'طلب التراجع'};
const date=(s:string)=>new Date(s).toLocaleString('ar-SA',{timeZone:'Asia/Riyadh'});
export default function SkillDevelopment({secret}:{secret:string}){
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[confirm,setConfirm]=useState<Decision|null>(null);
 const load=async()=>{setBusy(true);setMessage('');setConfirm(null);try{
  const r=await fetch('/api/admin/skill-development',{headers:{'x-admin-secret':secret},cache:'no-store'});if(!r.ok)throw Error();
  setData(await r.json());
 }catch{setData(null);setMessage('تعذر التحقق من سجل تطوير المهارات. لا يمكن اتخاذ قرار الآن.');}finally{setBusy(false);}};
 useEffect(()=>{if(secret)void load();},[secret]);
 const decide=async()=>{if(!confirm||!data?.proposal||busy)return;setBusy(true);setMessage('');
  try{
   const r=await fetch('/api/admin/skill-development',{method:'POST',headers:{'x-admin-secret':secret,'Content-Type':'application/json'},body:JSON.stringify({scope:data.proposal.scope,decision:confirm,confirm:'RECORD_SKILL_DECISION'})});
   if(!r.ok)throw Error();setData(await r.json());setConfirm(null);setMessage('تم حفظ القرار والتحقق منه. لم تُفعّل أي مهارة أو تُنشر تغييرات.');
  }catch{setData(null);setConfirm(null);setMessage('لم يتأكد حفظ القرار. حدّث السجل قبل إعادة المحاولة.');}finally{setBusy(false);}
 };
 const p=data?.proposal;
 const current=p?data?.history.find(r=>r.scope===p.scope):undefined;
 return <section dir="rtl" className="space-y-4 rounded-xl border border-slate-200 p-4 sm:p-5 min-w-0">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-lg">تطوير مهارات الوكيل</h2><p className="text-sm text-slate-500">قرارات المالك والتجارب المقيسة من سجلات المحرك.</p></div><button type="button" className="btn-secondary text-sm" disabled={busy} onClick={()=>void load()}>تحديث سجل المهارات</button></div>
  <p className="text-sm bg-slate-50 rounded-lg p-3">الاعتماد يحفظ قرارك فقط؛ تنفيذ التجربة أو التراجع يتطلب تعديلًا منفصلًا ومراجعًا في المستودع واختبارات ونشرًا مؤكدًا. لا زيادة في الميزانية ولا تشغيل تلقائي من هذه الواجهة.</p>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {!data?<p className="text-sm text-slate-500">{busy?'جارٍ قراءة السجل…':'السجل غير متاح'}</p>:!p?<p className="rounded-lg border p-3 text-sm">لا يوجد مقترح حديث مستوفٍ لشروط العرض. لا توجد موافقة متاحة الآن.</p>:<>
   <div className="rounded-lg border p-4 space-y-3"><h3 className="font-semibold">تطوير مهارة التحقق من الأدلة</h3><p className="text-sm">الهدف: تحديد الادعاء ومقتطف المصدر قبل الحكم، وتقليل المراجعات غير الحاسمة دون اختلاق إصلاحات.</p><p className="text-xs text-slate-500">آخر دورة: {date(p.slot)}</p><p className="text-sm font-medium">{p.active===p.base?'النسخة الأساسية هي المرصودة':p.active===p.candidate?'النسخة المرشحة مرصودة في التشغيل':'إصدار مختلف مرصود'} — {data.allowed.includes('approve')?'جاهز لقرار المالك':'لا توجد موافقة جديدة متاحة'}</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{([['قبل التطوير',p.baseline],['بعد التطوير',p.after]] as const).map(([title,s])=><div key={title} className="rounded-lg border p-3"><h4 className="font-medium">{title}</h4><p className="text-xl font-bold">{s.rate===null?'غير مقاس':s.rate+'%'}</p><p className="text-xs text-slate-500">{s.cycles} دورات · {s.resolved} نتيجة محسومة · {s.requests} طلبات</p></div>)}</div>
    <p className="text-sm">اختبارات البنية: {p.contract.passed}/{p.contract.total} لكل نسخة. {p.model_behavior_tested?'سلوك النموذج مختبر':'هذه ليست اختبارات لسلوك النموذج الفعلي أو إثبات تحسن.'}</p>
    <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">عرض التعديل المقترح والإصدارات</summary><pre dir="ltr" className="text-xs whitespace-pre-wrap break-words mt-3">{p.patch}</pre><p className="text-xs break-all">الأساس: {p.base}</p><p className="text-xs break-all">المرشح: {p.candidate}</p></details>
    {current&&<p className="text-sm font-semibold">آخر قرار محفوظ لهذه النسخة: {labels[current.decision]}</p>}
    <div className="flex flex-wrap gap-2">{data.allowed.map(d=><button key={d} type="button" disabled={busy||!!confirm} className={d==='approve'?'btn-primary text-sm':'btn-secondary text-sm'} onClick={()=>setConfirm(d)}>{labels[d]}</button>)}</div>
    {confirm&&<div className="rounded-lg border border-amber-300 p-3"><p className="text-sm">تأكيد {labels[confirm]} لهذه النسخة المحددة؟ سيُحفظ القرار دون تنفيذ التغيير.</p><div className="flex flex-wrap gap-2 mt-2"><button type="button" disabled={busy} className="btn-primary text-sm" onClick={()=>void decide()}>تأكيد القرار</button><button type="button" disabled={busy} className="btn-secondary text-sm" onClick={()=>setConfirm(null)}>إلغاء</button></div></div>}
   </div>
  </>}
  {data&&<div className="rounded-lg border p-4"><h3 className="font-semibold mb-2">سجل الموافقات والتجارب</h3>{!data.history.length?<p className="text-sm text-slate-500">لا توجد قرارات محفوظة.</p>:data.history.map(r=><div key={r.id} className="border-t py-2 text-sm"><strong>{labels[r.decision]}</strong><p className="text-xs text-slate-500">{date(r.createdAt)} — {r.proposal}</p></div>)}</div>}
 </section>;
}

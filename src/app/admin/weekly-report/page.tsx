'use client';
import {useState} from 'react';
const {riyadhWeek,savedSnapshot}=require('../../../lib/weekly-report-view.cjs') as {
 riyadhWeek:(date:Date)=>string;
 savedSnapshot:(data:unknown,week:string)=>{kind:'verified',report:any,verifiedAt:string}|{kind:'missing'|'pending'|'invalid'};
};
export default function WeeklyReportPage(){
 const [secret,setSecret]=useState('');
 const [report,setReport]=useState<any>(null);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const [savedNotice,setSavedNotice]=useState('');
 const [verified,setVerified]=useState<string|null>(null);
 async function load(save=false,readSaved=false){
  setLoading(true);setError('');setVerified(null);setSavedNotice('');
  try{
   const week=readSaved?riyadhWeek(new Date()):null;
   const response=await fetch('/api/admin/weekly-report'+(week?'?saved=1&week='+encodeURIComponent(week):''),{method:save?'POST':'GET',headers:{'x-admin-secret':secret},cache:'no-store'});
   if(!response.ok)throw new Error(response.status===401?'بيانات الدخول غير صحيحة':'تعذر قراءة مصادر التقرير');
   const data=await response.json();
   if(week){
    const snapshot=savedSnapshot(data,week);
    if(snapshot.kind==='verified'){setReport(snapshot.report);setVerified(snapshot.verifiedAt);return;}
    setReport(null);
    if(snapshot.kind==='pending'){setSavedNotice('التقرير المحفوظ لهذا الأسبوع موجود لكن لم يكتمل التحقق منه.');return;}
    if(snapshot.kind==='missing'){setSavedNotice('لا يوجد تقرير محفوظ لهذا الأسبوع.');return;}
    throw Error('تعذر التحقق من قراءة التقرير المحفوظ.');
   }
   if(save&&!data.saved?.verified_at)throw Error('لم يتأكد حفظ التقرير');setReport(data.report??data.saved?.report);setVerified(data.saved?.verified_at??null);
  }catch(e){setError(e instanceof Error?e.message:'تعذر تحميل التقرير');setReport(null)}
  finally{setLoading(false)}
 }
 return <main dir="rtl" className="min-h-screen bg-slate-950 text-slate-100 p-6 max-w-5xl mx-auto">
 <h1 className="text-2xl font-bold mb-3">التقرير الأسبوعي — Invest in Saudi</h1>
 <p className="text-amber-300 mb-6">معاينة مباشرة من السجلات المحفوظة. يتم حفظ تقرير واحد لكل أسبوع سعودي ضمن دورة التشغيل المركزية عند نجاح التخزين، ويمكن التحقق منه يدويًا. بيانات الأثر المعروضة تخص نافذة 28 يومًا.</p>
 <label className="block mb-2" htmlFor="secret">رمز إدارة النظام</label>
 <input id="secret" type="password" autoComplete="off" value={secret} onChange={e=>setSecret(e.target.value)} className="bg-slate-800 border border-slate-600 rounded p-3 w-full mb-3" />
 <button onClick={()=>load(false)} disabled={loading||!secret} className="bg-orange-600 rounded px-5 py-3 disabled:opacity-50">{loading?'جارٍ التحميل':'عرض التقرير'}</button> <button onClick={()=>load(true)} disabled={loading||!secret} className="bg-slate-700 rounded px-5 py-3 mr-2 disabled:opacity-50">حفظ التقرير والتحقق</button>
 <button onClick={()=>load(false,true)} disabled={loading||!secret} className="bg-slate-700 rounded px-5 py-3 mr-2 disabled:opacity-50">عرض التقرير المحفوظ</button>
 {savedNotice&&<p role="status" className="text-amber-300 mt-4">{savedNotice}</p>}
 {error&&<p role="alert" className="text-red-300 mt-4">{error}</p>}
 {report&&<section className="mt-8 space-y-4">
 <p role="status">{verified?'تم التحقق من التقرير المحفوظ: '+verified:'معاينة غير محفوظة في هذه الجلسة'}</p>
 <h2 className="text-xl">الأسبوع: {report.week} — آخر توليد: {report.generatedAt}</h2>
 <div className="grid grid-cols-1 md:grid-cols-3 gap-3">{[['المسودات المعتمدة',report.faqDrafts?.approved],['المسودات المرفوضة',report.faqDrafts?.rejected],['التحرير قيد المراجعة',report.editorial?.pending],['أيام GSC المرصودة (28 يومًا)',report.metrics?.gsc?.observed_days],['أحداث النشر المسجلة (28 يومًا)',report.metrics?.publishedLinks?.published],['عينات AI الموثقة (28 يومًا)',report.metrics?.aiVisibility?.sampleSize],['طلبات العملاء المسجلة (28 يومًا)',report.metrics?.leads?.recorded]].map(([label,value])=><div key={String(label)} className="border border-slate-700 rounded-lg p-4"><p>{label}</p><strong className="text-2xl">{value??'غير متاح'}</strong></div>)}</div>
 {report.metrics?.leads&&<p className="text-sm text-slate-300">تغطية تتبع طلبات العملاء: {report.metrics.leads.tracking?.covered_days??'غير متاح'} من 28 يومًا. يعرض التقرير الطلبات المحفوظة فقط، ولا يثبت عدد جميع العملاء أو سبب التحويل.</p>}
 <h2 className="text-lg">الأعمال التشغيلية المتبقية</h2>
 {report.metrics?.remainingWork?<div className="space-y-2">
 <p className="text-sm text-slate-300">آخر دورة مسجلة: {report.metrics.remainingWork.slot} (UTC). {report.metrics.remainingWork.stale?'القراءة قديمة؛ لا تمثل الحالة اللحظية.':'قراءة محفوظة وليست عدادًا لحظيًا.'}</p>
 <div className="grid grid-cols-1 md:grid-cols-3 gap-3">{[['الترجمات المتبقية',report.metrics.remainingWork.translation_remaining],['عناصر التدقيق المتبقية',report.metrics.remainingWork.audit_remaining],['الأهداف المفتوحة',report.metrics.remainingWork.goals_open],['الأهداف التي تحتاج تحديد نطاق',report.metrics.remainingWork.goals_need_scope],['النطاقات المعدة للمراجعة',report.metrics.remainingWork.prepared_scopes],['حزم العمل المسجلة',report.metrics.remainingWork.work_packages]].map(([label,value])=><div key={String(label)} className="border border-slate-700 rounded-lg p-4"><p>{label}</p><strong className="text-2xl">{value??'غير متاح'}</strong></div>)}</div>
 <p className="text-sm text-slate-300">إعداد نطاق أو تسجيل حزمة لا يعني اكتمال الهدف. الأعداد لا تمثل نسبة إنجاز خطة المالك.</p>
 </div>:<p>لا توجد قراءة موثقة للأعمال المتبقية في هذا التقرير.</p>}
 <h2 className="text-lg">حالة الأنظمة</h2><div className="grid grid-cols-1 md:grid-cols-2 gap-2">{report.health?.map((s:any)=><div className="border border-slate-700 rounded p-3" key={s.name}>{s.name}: {s.status==='unavailable'?'غير متاح':s.status}</div>)}</div>
 <h2 className="text-lg">التنبيهات</h2>{report.warnings?.map((w:string,i:number)=><p key={i} className="text-amber-300">{w}</p>)}
 </section>}
 </main>
}

'use client';
import {useEffect,useRef,useState} from 'react';
import {visibleSelection} from '@/lib/admin-published-batch';
import type {BulkAction,BulkHandler,BulkResult} from '@/lib/admin-published-batch';
import type {BulkRow} from '@/lib/admin-published-rows';

export function usePublishedBulk(rows:BulkRow[],scope:string,version:string,saving:boolean,onBulk:BulkHandler){
 const [selection,setSelection]=useState<{scope:string;version:string;ids:string[]}>({scope,version,ids:[]});
 const [busy,setBusy]=useState(false);
 const [results,setResults]=useState<BulkResult[]>([]);
 const [resultRows,setResultRows]=useState<BulkRow[]>([]);
 const [previewKey,setPreviewKey]=useState<string|null>(null);
 const running=useRef(false),stop=useRef(false);
 const ids=visibleSelection(rows.map(r=>r.key),selection.scope===scope&&selection.version===version?selection.ids:[]);
 const selected=rows.filter(row=>ids.includes(row.key));
 const disabled=saving||busy||!version;
 useEffect(()=>{setSelection({scope,version,ids:[]});setPreviewKey(null);},[scope,version]);
 useEffect(()=>()=>{stop.current=true;},[]);
 const toggle=(key:string)=>{
  if(disabled||!rows.some(r=>r.key===key))return;
  setSelection({scope,version,ids:ids.includes(key)?ids.filter(id=>id!==key):[...ids,key]});
  setPreviewKey(null);
 };
 const selectAll=(checked:boolean)=>{
  if(disabled)return;
  setSelection({scope,version,ids:checked?rows.map(r=>r.key):[]});setPreviewKey(null);
 };
 const execute=async(action:BulkAction)=>{
  if(disabled||running.current||!selected.length||selected.length>2000)return;
  const snapshot=[...selected];
  const message=action==='delete'?'حذف '+snapshot.length+' عنصرًا محددًا؟ يُحفظ كل عنصر في ذاكرة الوكيل قبل حذفه، وتتوقف العملية عند أول تعارض أو فشل. قد تُحذف المسودات المطابقة للسؤال أيضًا.':'تسجيل '+snapshot.length+' عنصرًا كمُراجَع بعد الاطلاع عليها؟ لا يتغير النص المنشور.';
  if(!window.confirm(message))return;
  running.current=true;stop.current=false;setBusy(true);setResults([]);setResultRows(snapshot);setPreviewKey(null);
  try{
   const done=await onBulk(action,snapshot.map(r=>r.target),version,setResults,()=>!stop.current);
   setResults(done);
  }catch{setResults(snapshot.map(r=>({key:r.key,status:'unconfirmed'})));}
  finally{running.current=false;setBusy(false);setSelection({scope,version,ids:[]});}
 };
 const previewIndex=previewKey===null?-1:selected.findIndex(r=>r.key===previewKey);
 return {rows,selected,disabled,busy,results,resultRows,toggle,selectAll,execute,previewIndex,setPreviewKey,stop:()=>{stop.current=true;}};
}
export type PublishedBulkState=ReturnType<typeof usePublishedBulk>;
export function BulkRowCheckbox({bulk,rowKey,title}:{bulk:PublishedBulkState;rowKey:string;title:string}){
 if(!bulk.rows.some(r=>r.key===rowKey))return null;
 return <input type="checkbox" aria-label={'تحديد: '+title} checked={bulk.selected.some(r=>r.key===rowKey)} disabled={bulk.disabled} onChange={()=>bulk.toggle(rowKey)} className="h-5 w-5 shrink-0 accent-blue-700"/>;
}
export default function PublishedBulkControls({bulk}:{bulk:PublishedBulkState}){
 const all=bulk.rows.length>0&&bulk.selected.length===bulk.rows.length;
 const selectRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(selectRef.current)selectRef.current.indeterminate=bulk.selected.length>0&&!all;},[all,bulk.selected.length]);
 const active=bulk.previewIndex>=0?bulk.selected[bulk.previewIndex]:null;
 const saved=bulk.results.filter(r=>r.status==='saved').length;
 const uncertain=bulk.results.filter(r=>r.status==='unconfirmed').length;
 const skipped=bulk.results.filter(r=>r.status==='skipped').length;
 return <div className="mb-3 min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3" aria-label="الإجراءات الجماعية للمحتوى المنشور" dir="rtl">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <label className="flex min-w-0 items-center gap-2 text-sm font-semibold"><input ref={selectRef} type="checkbox" checked={all} disabled={bulk.disabled||!bulk.rows.length} onChange={e=>bulk.selectAll(e.target.checked)} className="h-5 w-5 accent-blue-700"/> تحديد الكل</label>
   <span className="text-xs text-slate-600" role="status">المحدد: {bulk.selected.length} من {bulk.rows.length}</span>
  </div>
  <p className="text-xs text-slate-600">يشمل التحديد النتائج المنشورة المطابقة للفلاتر فقط. لا تشمل الإجراءات المسودات أو العناصر غير محددة الهوية. المراجعة تسجل الاطلاع ولا تغيّر النشر.</p>
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
   <button type="button" className="btn-secondary min-h-10 text-sm" disabled={bulk.disabled||!bulk.selected.length||bulk.selected.length>2000} onClick={()=>void bulk.execute('review')}>مراجعة المحدد</button>
   <button type="button" className="btn-secondary min-h-10 text-sm" disabled={bulk.disabled||!bulk.selected.length} onClick={()=>bulk.setPreviewKey(bulk.selected[0]?.key||null)}>معاينة المحدد</button>
   <button type="button" className="btn-secondary min-h-10 text-sm text-red-700" disabled={bulk.disabled||!bulk.selected.length||bulk.selected.length>2000} onClick={()=>void bulk.execute('delete')}>حذف المحدد</button>
  </div>
  {bulk.selected.length>2000&&<p role="alert" className="text-xs text-amber-900">ضيّق الفلاتر إلى 2000 عنصر أو أقل لتنفيذ عملية واحدة.</p>}
  {bulk.selected.length>0&&!bulk.busy&&<button type="button" className="text-xs text-slate-600 underline" disabled={bulk.disabled} onClick={()=>bulk.selectAll(false)}>إلغاء التحديد</button>}
  {bulk.busy&&<div role="status" className="text-sm">جارٍ التنفيذ: {bulk.results.length} من {bulk.resultRows.length} <button type="button" className="underline" onClick={bulk.stop}>إيقاف بعد الطلب الحالي</button></div>}
  {!bulk.busy&&bulk.results.length>0&&<details className="min-w-0 rounded-lg bg-white p-3 text-sm" open={uncertain>0||skipped>0||undefined}>
   <summary className="cursor-pointer break-words">نتيجة الإجراءات: نجح {saved} · غير مؤكد {uncertain} · لم ينفذ {skipped}</summary>
   {uncertain>0&&<p className="mt-2 text-xs text-amber-900">توقفت العملية. حدّث البيانات وتحقق قبل إعادة المحاولة؛ قد تكون ذاكرة الحذف قد حُفظت قبل تعذر تحديث المحتوى.</p>}
   <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">{bulk.results.map(r=><li key={r.key} className="break-words text-xs">{bulk.resultRows.find(x=>x.key===r.key)?.title||r.key}: {r.status==='saved'?'تم':r.status==='unconfirmed'?'غير مؤكد':'لم ينفذ'}</li>)}</ul>
  </details>}
  {active&&<section aria-label="معاينة العناصر المحددة" className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="min-w-0 break-words font-semibold">{active.title}</h3><button type="button" className="btn-secondary text-xs" onClick={()=>bulk.setPreviewKey(null)}>إغلاق معاينة المحدد</button></div>
   <div className="flex flex-wrap items-center gap-2 text-xs">
    <button type="button" className="btn-secondary" disabled={bulk.previewIndex===0} onClick={()=>bulk.setPreviewKey(bulk.selected[bulk.previewIndex-1].key)}>السابق</button>
    <span>{bulk.previewIndex+1} / {bulk.selected.length}</span>
    <button type="button" className="btn-secondary" disabled={bulk.previewIndex===bulk.selected.length-1} onClick={()=>bulk.setPreviewKey(bulk.selected[bulk.previewIndex+1].key)}>التالي</button>
    <a href={active.href} target="_blank" rel="noopener noreferrer" className="underline text-blue-700">فتح الصفحة العامة</a>
   </div>
   <iframe key={active.key} title={'الصفحة العامة: '+active.title} src={active.href} sandbox="" referrerPolicy="no-referrer" loading="lazy" className="h-80 w-full rounded-lg border border-slate-200"/>
  </section>}
 </div>;
}

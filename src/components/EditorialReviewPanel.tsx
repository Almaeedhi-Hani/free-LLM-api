'use client';
import {useRef,useState} from 'react';
import {selectedVisibleIds} from '@/lib/admin-published-batch';
import type {PublishedBulkAction} from '@/lib/admin-published-batch';
import type {EditorialItem} from '@/lib/editorial-types';
import {approvedEditorial} from '@/lib/editorial-workflow';
import {editorialPath} from '@/lib/content-impact';
import {editorialAnchor} from '@/lib/publication-anchors';
import {editorialReviewIdentity,wasReviewed} from '@/lib/admin-content-review';
import type {ReviewMarks,ReviewTarget} from '@/lib/admin-content-review';
const LANG={ar:'العربية',en:'الإنجليزية',zh:'الصينية'};
export default function EditorialReviewPanel({items,saving,onDeleteItem,reviewMarks,onReview,contentVersion,onBulk}:{contentVersion:string;onBulk:(action:PublishedBulkAction,ids:string[],version:string,onProgress:(n:number)=>void)=>Promise<boolean>;items:EditorialItem[];saving:boolean;onDeleteItem:(id:string)=>Promise<boolean>;reviewMarks?:ReviewMarks;onReview:(target:ReviewTarget)=>Promise<boolean>}){
 const [query,setQuery]=useState('');
 const [showReviewed,setShowReviewed]=useState(false);
 const [selection,setSelection]=useState<{version:string;ids:string[]}>({version:contentVersion,ids:[]});
 const [preview,setPreview]=useState(false);
 const [progress,setProgress]=useState<{action:PublishedBulkAction;done:number;total:number}|null>(null);
 const busyRef=useRef(false);
 const live=(['ar','en','zh'] as const).flatMap(lang=>approvedEditorial(items,lang)).filter(i=>editorialPath(i));
 const pending=items.filter(i=>i.status==='pending');
 const technical=pending.filter(i=>['technical_seo','internal_link'].includes(i.kind)||i.review_preflight?.evidence_lane==='implementation').length;
 const visible=live.filter(i=>(showReviewed||!wasReviewed(reviewMarks,editorialReviewIdentity(i)))&&[i.title,i.lang,i.target].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const ids=selectedVisibleIds(visible.map(i=>i.id),selection.version===contentVersion?selection.ids:[]);
 const chosen=new Set(ids),allSelected=visible.length>0&&ids.length===visible.length;
 const busy=saving||progress!==null;
 const clear=()=>{setSelection({version:contentVersion,ids:[]});setPreview(false);};
 const select=(next:string[])=>{setSelection({version:contentVersion,ids:next});setPreview(false);};
 const hrefFor=(item:EditorialItem)=>{const path=editorialPath(item)!;return ['guide','comparison'].includes(item.kind)?path:path+'#'+editorialAnchor(item.id);};
 const act=async(action:PublishedBulkAction)=>{
  if(busyRef.current||busy||!ids.length)return;
  const targets=action==='review'?visible.filter(i=>chosen.has(i.id)&&!wasReviewed(reviewMarks,editorialReviewIdentity(i))).map(i=>i.id):[...ids];
  if(!targets.length)return;
  if(!window.confirm(action==='delete'?'حذف '+targets.length+' منشورًا من الموقع؟ سيُحفظ كل عنصر في ذاكرة الوكيل قبل حذفه. ستتوقف العملية عند أي خطأ.':'تحديد '+targets.length+' منشورًا كمُراجَع؟ لا يغيّر هذا النص المنشور.'))return;
  busyRef.current=true;setPreview(false);setProgress({action,done:0,total:targets.length});
  try{await onBulk(action,targets,contentVersion,n=>setProgress({action,done:n,total:targets.length}));}
  finally{busyRef.current=false;setProgress(null);clear();}
 };
 return <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
  <h2 className="text-xl font-bold">المحتوى المنشور</h2>
  <p className="mt-2 text-sm text-slate-600">يتولى النظام معالجة المحتوى والنشر عند اجتياز شروط التحقق. لا يلزم اعتماد يدوي من هذه الشاشة.</p>
  <p className="my-3 text-sm">منشور: {live.length} · قيد المعالجة أو التحقق الآلي: {pending.length-technical} · مهام تقنية: {technical}</p>
  <input aria-label="البحث في المنشورات" placeholder="بحث بالعنوان أو المسار..." className="mb-4 w-full rounded-lg border border-slate-300 p-2" value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);clear();}}/>
  <label className="mb-3 flex gap-2 text-xs text-slate-600"><input type="checkbox" checked={showReviewed} disabled={busy} onChange={e=>{setShowReviewed(e.target.checked);clear();}}/> إظهار ما تمت مراجعته</label>
  <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3" aria-label="إجراءات المنشورات الجماعية">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <label className="flex items-center gap-2 text-sm font-semibold"><input className="h-5 w-5" type="checkbox" checked={allSelected} disabled={busy||!visible.length} onChange={e=>select(e.target.checked?visible.map(i=>i.id):[])}/> تحديد جميع المنشورات المعروضة ({visible.length})</label>
    <span className="text-sm text-slate-600" role="status">المحدد: {ids.length}</span>
   </div>
   <p className="text-xs text-slate-500">يشمل التحديد نتائج البحث الحالية. فعّل إظهار ما تمت مراجعته لتضمين المنشورات المراجعة.</p>
   <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
    <button type="button" className="btn-primary text-xs" disabled={busy||!ids.length} onClick={()=>setPreview(v=>!v)}>معاينة المحدد</button>
    <button type="button" className="btn-secondary text-xs" disabled={busy||!visible.some(i=>chosen.has(i.id)&&!wasReviewed(reviewMarks,editorialReviewIdentity(i)))} onClick={()=>void act('review')}>تحديد كمُراجَع</button>
    <button type="button" className="btn-secondary text-xs text-red-700" disabled={busy||!ids.length} onClick={()=>void act('delete')}>حذف المحدد</button>
   </div>
   {ids.length>0&&!busy&&<button type="button" className="text-xs underline" onClick={clear}>إلغاء التحديد</button>}
   {progress&&<p role="status" className="text-sm font-semibold" aria-live="polite">{progress.action==='delete'?'جارٍ الحذف':'جارٍ تسجيل المراجعة'}: {progress.done} من {progress.total}</p>}
   {preview&&ids.length>0&&<div className="rounded-lg border bg-white p-3" aria-label="معاينة المنشورات المحددة">
    <h3 className="font-semibold text-sm mb-2">روابط المنشورات المحددة ({ids.length})</h3>
    <ul className="space-y-2 max-h-80 overflow-y-auto">{visible.filter(i=>chosen.has(i.id)).map(i=><li key={i.id}><a href={hrefFor(i)} target="_blank" rel="noopener noreferrer" className="text-sm underline break-words">{i.title}</a></li>)}</ul>
   </div>}
  </div>
  <ul className="space-y-3">{visible.map(item=>{
   const href=hrefFor(item);
   return <li key={item.id} className="min-w-0 rounded-xl border border-slate-200 p-4">
    <label className="flex items-center gap-2 mb-2 text-xs text-slate-600"><input className="h-5 w-5" type="checkbox" aria-label={'تحديد '+item.title} checked={chosen.has(item.id)} disabled={busy} onChange={e=>select(e.target.checked?[...ids,item.id]:ids.filter(id=>id!==item.id))}/> تحديد المنشور</label>
    <p className="text-xs text-slate-600">{LANG[item.lang]} · {item.approval_method==='automated'?'منشور آليًا':'منشور'}</p>
    <h3 className="my-2 font-semibold break-words">{item.title}</h3>
    <div className="flex flex-wrap gap-2">
     <a href={href} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs">معاينة المنشور</a>
     <button className="btn-secondary text-xs text-red-700" disabled={busy} onClick={()=>{if(window.confirm('حذف هذا المحتوى من الموقع بعد حفظه في ذاكرة الوكيل؟'))void onDeleteItem(item.id)}}>حذف</button>
     {!wasReviewed(reviewMarks,editorialReviewIdentity(item))?<button className="btn-secondary text-xs" disabled={busy} onClick={()=>void onReview({kind:'editorial',id:item.id})}>مُراجَع</button>:<span className="text-xs text-slate-600">تمت المراجعة</span>}
    </div>
   </li>;
  })}</ul>
  {!visible.length&&<p className="py-4 text-sm text-slate-600">لا توجد منشورات مطابقة حاليًا.</p>}
 </section>;
}

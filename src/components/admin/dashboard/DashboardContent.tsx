'use client';
import {useState} from 'react';
import PublishedBulkControls,{usePublishedBulk,BulkRowCheckbox} from './PublishedBulkControls';
import {publishedBulkRows} from '@/lib/admin-published-rows';
import type {BulkHandler} from '@/lib/admin-published-batch';
import type {ContentFAQ} from '@/lib/content-store';
import {faqReviewIdentity,wasReviewed} from '@/lib/admin-content-review';
import type {ReviewTarget} from '@/lib/admin-content-review';
import {faqAnchor} from '@/lib/publication-anchors';
import type {DashboardViewContracts} from "@/lib/admin/dashboard/view-contracts";

type Props=Pick<DashboardViewContracts,"content"|"goldenDraft"|"setGoldenDraft"|"saveGolden"|"saving"|"setTab"|"editingFaq"|"setEditingFaq"|"updateFaq"|"deleteFaq"|"newFaq"|"setNewFaq"|"addFaq">&{onReview:(target:ReviewTarget)=>Promise<boolean>;contentVersion:string;onBulk:BulkHandler};

export default function DashboardContent({content,goldenDraft,setGoldenDraft,saveGolden,saving,setTab,editingFaq,setEditingFaq,updateFaq,deleteFaq,newFaq,setNewFaq,addFaq,onReview,contentVersion,onBulk}:Props) {
  const [showReviewed,setShowReviewed]=useState(false);
  const rows=publishedBulkRows([],content.faqs||[]).filter(r=>showReviewed||!content.faqs.some((f:ContentFAQ)=>'faq:'+f.q===r.key&&wasReviewed(content.adminReviewedContent,faqReviewIdentity(f))));
  const bulk=usePublishedBulk(rows,String(showReviewed),contentVersion,saving||editingFaq!==null,onBulk);
  return <>
              <div className="space-y-6">
                <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                  <h2 className="text-xl font-bold mb-2">الفقرة الذهبية</h2>
                  <textarea className="w-full border border-slate-300 rounded-lg px-4 py-2 min-h-[120px]" value={goldenDraft} onChange={(e) => setGoldenDraft(e.target.value)} />
                  <button onClick={saveGolden} className="btn-primary mt-3" disabled={saving}>حفظ</button>
                </section>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                  أصبحت الكلمات البحثية المعتمدة في <button className="text-blue-700 underline" onClick={()=>setTab('keywords')}>السوق والمنافسون ← كلمات البحث السوقية</button>.
                  أُخفيت القائمة القديمة المنفصلة دون حذف بياناتها.
                </div>

                <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                  <h2 className="text-xl font-bold mb-4">الأسئلة الشائعة</h2>
                  <label className="mb-3 flex gap-2 text-xs text-slate-600"><input type="checkbox" checked={showReviewed} onChange={e=>setShowReviewed(e.target.checked)}/> إظهار ما تمت مراجعته</label>
                  <PublishedBulkControls bulk={bulk}/>
                  <ul className="space-y-3">
                    {content.faqs.map((f: any, i: number) => (!showReviewed&&wasReviewed(content.adminReviewedContent,faqReviewIdentity(f))?null:(
                      <li key={i} className="bg-slate-50 rounded-lg p-4">
                        {editingFaq?.index === i ? (
                          <div className="space-y-2">
                            <input className="w-full border border-slate-300 rounded-lg px-4 py-2" value={editingFaq.q} onChange={(e) => setEditingFaq({ ...editingFaq, q: e.target.value })} />
                            <textarea className="w-full border border-slate-300 rounded-lg px-4 py-2" value={editingFaq.a} onChange={(e) => setEditingFaq({ ...editingFaq, a: e.target.value })} />
                            <div className="flex gap-2">
                              <button onClick={updateFaq} className="btn-primary text-xs" disabled={saving}>حفظ</button>
                              <button onClick={() => setEditingFaq(null)} className="btn-secondary text-xs">إلغاء</button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex min-w-0 items-start gap-2"><BulkRowCheckbox bulk={bulk} rowKey={'faq:'+f.q} title={f.q}/><p className="min-w-0 break-words font-semibold">{f.q}</p></div>
                            <p className="text-slate-600 text-sm mt-1">{f.a}</p>
                            <div className="flex gap-2 mt-2">
                              <button onClick={() => setEditingFaq({ index: i, q: f.q, a: f.a })} className="text-xs text-emerald-700 hover:underline">تعديل</button>
                              <a href={'/#'+faqAnchor(f.q)} target="_blank" rel="noopener noreferrer" className="text-xs underline">معاينة المنشور</a>
                              <button onClick={() => deleteFaq(i)} className="text-xs text-red-600 hover:underline">حذف</button>
                              {!wasReviewed(content.adminReviewedContent,faqReviewIdentity(f))?<button disabled={saving} onClick={()=>void onReview({kind:'faq',question:f.q})} className="text-xs underline">مُراجَع</button>:<span className="text-xs">تمت المراجعة</span>}
                            </div>
                          </>
                        )}
                      </li>
                    )))}
                  </ul>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input className="border border-slate-300 rounded-lg px-4 py-2" placeholder="السؤال" value={newFaq.q} onChange={(e) => setNewFaq({ ...newFaq, q: e.target.value })} />
                    <input className="border border-slate-300 rounded-lg px-4 py-2" placeholder="الإجابة" value={newFaq.a} onChange={(e) => setNewFaq({ ...newFaq, a: e.target.value })} />
                  </div>
                  <button onClick={addFaq} className="btn-primary mt-3" disabled={saving}>إضافة سؤال</button>
                </section>
              </div>
  </>;
}

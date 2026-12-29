'use client';

import type {ReviewTarget} from '@/lib/admin-content-review';
import EditorialReviewPanel from '@/components/EditorialReviewPanel';
import ContentImpactCenter from '@/components/ContentImpactCenter';
import PackageRequestsAdmin from '@/components/PackageRequestsAdmin';
import {DataRoleLegend} from '@/components/AdminDataRoles';
import VisibilityDashboard from '@/components/VisibilityDashboard';
import CookiePolicyAdmin from '@/components/CookiePolicyAdmin';
import SearchIntegrationsAdmin from '@/components/SearchIntegrationsAdmin';
import PublishedLinksList from '@/components/PublishedLinksList';
import {ADMIN_PUBLISHED_LINKS_ENABLED} from '@/lib/admin-consolidation-flags';

import DashboardSidebar from "@/components/admin/dashboard/DashboardSidebar";
import DashboardHeader from "@/components/admin/dashboard/DashboardHeader";
import DashboardContact from "@/components/admin/dashboard/DashboardContact";

import DashboardContent from "@/components/admin/dashboard/DashboardContent";
import DashboardReviews from "@/components/admin/dashboard/DashboardReviews";
import DashboardSettings from "@/components/admin/dashboard/DashboardSettings";

import {useDashboardController} from "@/components/admin/dashboard/hooks/useDashboardController";

export default function AdminDashboard() {
  const {secret,setSecret,authed,content,error,setError,tab,setTab,openHub,setOpenHub,sidebarOpen,setSidebarOpen,newFaq,setNewFaq,editingFaq,setEditingFaq,goldenDraft,setGoldenDraft,contactForm,setContactForm,saving,lastUpdated,notice,setNotice,refreshingAll,visibilityRefreshKey,restoringSession,fetchContent,login,save,bulkPublished,addFaq,updateFaq,deleteFaq,saveGolden,saveContact,refreshAll,logout}=useDashboardController();
  if (restoringSession) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600" dir="rtl" role="status">جارٍ التحقق من جلسة الإدارة...</div>;
  }

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4" dir="rtl">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-luxury p-8">
          <h1 className="text-2xl font-bold text-navy-900 mb-2">لوحة التحكم — الوصول مقيّد</h1>
          <p className="text-slate-600 mb-4 text-sm">أدخل المفتاح السري للمتابعة.</p>
          <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="المفتاح السري" className="w-full border border-slate-300 rounded-lg px-4 py-2 mb-4" />
          {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
          <button onClick={login} disabled={saving} className="btn-primary w-full">{saving?'جارٍ التحقق...':'دخول لوحة التحكم'}</button>
        </div>
      </div>
    );
  }

  if (!content) {
    return <div className="min-h-screen flex flex-col gap-3 items-center justify-center text-slate-600" dir="rtl"><p>{error||'جاري التحميل...'}</p><button className="btn-secondary" onClick={fetchContent}>إعادة المحاولة</button><button className="text-sm underline" onClick={logout}>تسجيل الخروج</button></div>;
  }

  const markReviewed=(target:ReviewTarget)=>save({markGeoReviewed:target});
  const deletePublished=(target:ReviewTarget)=>save({deleteGeoContent:target});

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <div className="flex">
            <DashboardSidebar tab={tab} openHub={openHub} sidebarOpen={sidebarOpen} setOpenHub={setOpenHub} setTab={setTab} setSidebarOpen={setSidebarOpen} logout={logout} />

        <div className="flex-1 min-w-0">
            <DashboardHeader tab={tab} setSidebarOpen={setSidebarOpen} refreshAll={refreshAll} marketLoading={false} refreshingAll={refreshingAll} saving={saving} secret={secret} lastUpdated={lastUpdated} />

          <main className="min-w-0 p-4 sm:p-6 max-w-7xl mx-auto">
            <div className="mb-4"><DataRoleLegend /></div>
            {error && <div role="alert" className="rounded-lg bg-red-50 border border-red-200 p-3 text-red-700 mb-4 text-sm">{error}</div>}
            {notice && <div role="status" className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-emerald-800 mb-4 text-sm flex justify-between gap-3"><span>{notice}</span><button onClick={()=>setNotice('')} aria-label="إغلاق التنبيه">✕</button></div>}

            {tab === 'home' && <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[{label:'أسئلة شائعة',value:content.faqs?.length||0},{label:'المحتوى المنشور',value:(content.editorialItems||[]).filter((item:{status:string})=>item.status==='approved').length}].map((card)=><div key={card.label} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200"><p className="text-xs text-slate-500">{card.label}</p><p className="text-2xl font-extrabold text-navy-900">{card.value}</p></div>)}
              </div>
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                <div className="flex flex-wrap justify-between gap-2 items-center mb-2"><h2 className="text-lg font-bold">الفقرة التعريفية الرئيسية</h2><button className="text-sm text-blue-700 underline" onClick={()=>setTab('content')}>تعديل المحتوى</button></div>
                <p className="text-slate-700 text-sm line-clamp-4">{content.goldenParagraph}</p>
              </div>
            </div>}

            {tab === 'package_requests' && <PackageRequestsAdmin secret={secret} />}
            {tab === 'contact' && (
            <DashboardContact contactForm={contactForm} setContactForm={setContactForm} saveContact={saveContact} saving={saving} />
            )}

            {tab === 'content' && (
            <DashboardContent content={content} goldenDraft={goldenDraft} setGoldenDraft={setGoldenDraft} saveGolden={saveGolden} saving={saving} setTab={setTab} editingFaq={editingFaq} setEditingFaq={setEditingFaq} updateFaq={updateFaq} deleteFaq={deleteFaq} newFaq={newFaq} setNewFaq={setNewFaq} addFaq={addFaq} onReview={markReviewed} contentVersion={content.updatedAt} onBulk={bulkPublished} />
            )}

            {tab === 'reviews' && (
            <DashboardReviews content={content} saving={saving} onDeleteFaq={q=>save({deleteGeoContent:{kind:'faq',question:q}})} onReview={markReviewed} contentVersion={content.updatedAt} onBulk={bulkPublished} />
            )}

            {tab === 'published_links' && ADMIN_PUBLISHED_LINKS_ENABLED && <PublishedLinksList editorialItems={content.editorialItems||[]} faqs={content.faqs||[]} drafts={content.drafts||[]} adminSecret={secret} saving={saving} reviewMarks={content.adminReviewedContent} onReview={markReviewed} contentVersion={content.updatedAt} onBulk={bulkPublished} onDelete={deletePublished} />}

            {tab === 'impact' && (
              <ContentImpactCenter
                editorialItems={content.editorialItems||[]}
                faqs={content.faqs||[]}
                drafts={content.drafts||[]}
                adminSecret={secret}
                saving={saving}
                reviewMarks={content.adminReviewedContent} onReview={markReviewed} contentVersion={content.updatedAt} onBulk={bulkPublished} onDelete={deletePublished}
                onSaveItems={async items=>await save({editorialItems:items})}
                onSaveDrafts={async drafts=>await save({drafts})}
                onNavigate={section=>setTab(section)}
                publishedLinksEnabled={ADMIN_PUBLISHED_LINKS_ENABLED}
              />
            )}

            {tab === 'editorial' && (
              <EditorialReviewPanel
                items={content.editorialItems||[]}
                saving={saving}
                reviewMarks={content.adminReviewedContent} onReview={markReviewed} contentVersion={content.updatedAt} onBulk={bulkPublished}
                onDeleteItem={id=>save({deleteGeoContent:{kind:'editorial',id}})}
              />
            )}

            {tab === 'settings' && (
            <DashboardSettings content={content} setTab={setTab} marketLoading={false} refreshingAll={refreshingAll} saving={saving} refreshAll={refreshAll} />
            )}

            {tab === 'visibility' && <VisibilityDashboard key={visibilityRefreshKey} secret={secret} onOpenImpact={()=>setTab('impact')} />}
            {tab === 'cookies' && <CookiePolicyAdmin policy={content?.cookiePolicy} saving={saving} onSave={async cookiePolicy => save({cookiePolicy})} />}
            {tab === 'integrations' && <SearchIntegrationsAdmin settings={content?.searchIntegrations} saving={saving} onSave={async searchIntegrations => save({searchIntegrations})} />}

          </main>
        </div>
      </div>
    </div>
  );
}

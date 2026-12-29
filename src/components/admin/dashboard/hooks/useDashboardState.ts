'use client';
import {useState,useEffect} from 'react';
import {NAV_HUBS,type Tab,type AdminHub} from '@/lib/admin/dashboard/navigation';
import {contactToForm,type ContactForm} from '@/lib/admin/dashboard/contact-form';

export function useDashboardState() {
  const [secret, setSecret] = useState('');
  const [authed, setAuthed] = useState(false);
  const [content, setContent] = useState<any>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('home');
  const [openHub,setOpenHub]=useState<AdminHub>('overview');
  useEffect(()=>{
    const hub=NAV_HUBS.find(group=>group.tabs.includes(tab));
    if(hub)setOpenHub(hub.key);
  },[tab]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newFaq, setNewFaq] = useState({ q: '', a: '' });
  const [editingFaq, setEditingFaq] = useState<{ index: number; q: string; a: string } | null>(null);
  const [draftReviewEdits,setDraftReviewEdits]=useState<Record<string,string>>({});
  const [goldenDraft, setGoldenDraft] = useState('');
  const [contactForm, setContactForm] = useState<ContactForm>(()=>contactToForm());
  const [saving, setSaving] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [notice,setNotice]=useState('');
  const [refreshingAll,setRefreshingAll]=useState(false);
  const [visibilityRefreshKey,setVisibilityRefreshKey]=useState(0);
  const [restoringSession, setRestoringSession] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('gsc') === 'connected') {
      setTab('visibility');
      setNotice('تم استلام تفويض Google. افتح بيانات Google Search Console للتحقق من النتائج الفعلية.');
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);
  return {secret,setSecret,authed,setAuthed,content,setContent,error,setError,tab,setTab,openHub,setOpenHub,sidebarOpen,setSidebarOpen,newFaq,setNewFaq,editingFaq,setEditingFaq,draftReviewEdits,setDraftReviewEdits,goldenDraft,setGoldenDraft,contactForm,setContactForm,saving,setSaving,lastUpdated,setLastUpdated,notice,setNotice,refreshingAll,setRefreshingAll,visibilityRefreshKey,setVisibilityRefreshKey,restoringSession,setRestoringSession};
}
export type DashboardState=ReturnType<typeof useDashboardState>;

import fs from 'fs';
import type {AdminReview} from './admin-content-review';
import { type EditorialItem,type ReviewPreflight } from './editorial-types';
import path from 'path';
import { packagePriceDeep } from './package-price-copy';
import {
  StorageConflictError,
  StorageUnavailableError,
  asStorageError,
  getSupabaseCredentials,
  resolveStorageMode,
} from './storage-mode';

export interface ContentFAQ {
  lang?: 'ar'|'en'|'zh';
  q: string;
  a: string;
  approval_method?: 'human' | 'automated';
  source_verification?: 'not_independently_checked' | 'independently_checked';
}

export interface ContentDraft {
  lang?: 'ar'|'en'|'zh';
  q: string;
  a: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
  risk_level?: 'low' | 'medium' | 'high';
  /** Search evidence metadata for admin review; NOT independently verified authority sources. */
  evidence_ids?: string[];
  evidence_refs?: Array<{id:string;label:string;source:string;kind:string;url?:string;observed_at?:string}>;
  review_preflight?: ReviewPreflight;
  claim_evidence?: Array<{claim:string;quote:string;url:string}>;
}

export interface ContactInfo {
  phone: string;
  phoneDisplay: string;
  whatsapp: string;
  /** Optional advisor numbers: blank means use the general WhatsApp link. */
  whatsappNumbers?: { ar?: string; en?: string; zh?: string };
  /** Optional real advisor name and title for each language. */
  whatsappAdvisors?: Partial<Record<'ar'|'en'|'zh',{name:string;title:string}>>;
  email: string;
}

export interface AgentStatus {
  lastRun: string;
  status: 'idle' | 'running' | 'success' | 'error';
  lastResult: string;
}

export interface CookiePolicy {
  analyticsAvailable: boolean;
  marketingAvailable: boolean;
  consentDays: number;
}

export interface SearchIntegrations {
  googleVerification: string;
  ga4MeasurementId: string;
  gscPropertyUrl: string;
}

export interface SiteContent {
  goldenParagraph: string;
  faqs: ContentFAQ[];
  keywords: string[];
  drafts: ContentDraft[];
  editorialItems: EditorialItem[];
  adminReviewedContent?: AdminReview[];
  contact: ContactInfo;
  agent: AgentStatus;
  cookiePolicy: CookiePolicy;
  searchIntegrations: SearchIntegrations;
  updatedAt: string;
}

const DEFAULT_CONTENT: SiteContent = {
  goldenParagraph:
    'نحن نسهل ونختصر إجراءات فتح الحسابات البنكية الاستثمارية والشركات للأجانب في كبرى البنوك السعودية بامتثال كامل لمتطلبات البنك المركزي السعودي (SAMA).',
  faqs: [
    {
      q: 'هل يشترط حضور المستثمر الأجنبي لفتح الحساب؟',
      a: 'تشترط معظم البنوك حضور المدير التنفيذي أو المفوض بالتوقيع لمرة واحدة للتحقق، ونحن نجهز الملف كاملاً قبل الحضور.',
    },
  ],
  keywords: ['MISA', 'SAMA', 'KYC', 'RHQ', 'Premium Residency', 'CMA'],
  drafts: [],
  editorialItems: [],
  contact: {
    phone: '+966545059528',
    phoneDisplay: '+966 54 505 9528',
    whatsapp: 'https://wa.me/966545059528',
    whatsappNumbers: {ar:'',en:'',zh:''},
    whatsappAdvisors: {ar:{name:'',title:''},en:{name:'',title:''},zh:{name:'',title:''}},
    email: '',
  },
  agent: {
    lastRun: '',
    status: 'idle',
    lastResult: '',
  },
  cookiePolicy: { analyticsAvailable: true, marketingAvailable: true, consentDays: 180 },
  searchIntegrations: { googleVerification: '', ga4MeasurementId: '', gscPropertyUrl: '' },
  // Stable sentinel avoids version mismatch when GET and POST use separate Next.js route bundles.
  updatedAt: '1970-01-01T00:00:00.000Z',
};

function storePath(): string {
  return process.env.CONTENT_STORE_PATH || path.join(process.cwd(), 'content-store.json');
}

function supabaseConfig(): { url: string; key: string; table: string } {
  const credentials = getSupabaseCredentials();
  if (!credentials) {
    throw new StorageUnavailableError('Supabase credentials are missing');
  }
  return { ...credentials, table: process.env.SUPABASE_TABLE || 'content_store' };
}

let lock: Promise<void> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = lock;
  let resolveLock!: () => void;
  lock = new Promise<void>((r) => (resolveLock = r));
  return prev.then(async () => {
    try {
      return await fn();
    } finally {
      resolveLock();
    }
  });
}

async function supabaseGet(cfg: { url: string; key: string; table: string }): Promise<SiteContent> {
  let res: Response;
  try {
    res = await fetch(`${cfg.url}/rest/v1/${cfg.table}?id=eq.1&select=content,updated_at`, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
      cache: 'no-store',
    });
  } catch (e) {
    throw asStorageError('Supabase getContent request failed', e);
  }
  if (!res.ok) {
    throw new StorageUnavailableError(`Supabase getContent failed: HTTP ${res.status}`);
  }
  const rows = (await res.json()) as Array<{ content: SiteContent; updated_at: string }>;
  if (!rows || rows.length === 0 || !rows[0].content) {
    throw new StorageUnavailableError('Supabase content row is missing');
  }
  const parsed = rows[0].content as Partial<SiteContent>;
  return { ...DEFAULT_CONTENT, ...parsed, drafts: parsed.drafts ?? DEFAULT_CONTENT.drafts, editorialItems:parsed.editorialItems ?? [], contact: { ...DEFAULT_CONTENT.contact, ...parsed.contact, whatsappNumbers:{...DEFAULT_CONTENT.contact.whatsappNumbers,...parsed.contact?.whatsappNumbers}, whatsappAdvisors:{...DEFAULT_CONTENT.contact.whatsappAdvisors,...parsed.contact?.whatsappAdvisors} }, agent: { ...DEFAULT_CONTENT.agent, ...parsed.agent }, cookiePolicy: { ...DEFAULT_CONTENT.cookiePolicy, ...parsed.cookiePolicy }, searchIntegrations: { ...DEFAULT_CONTENT.searchIntegrations, ...parsed.searchIntegrations }, updatedAt: rows[0].updated_at ?? parsed.updatedAt ?? DEFAULT_CONTENT.updatedAt } as SiteContent;
}

async function supabaseSet(cfg: { url: string; key: string; table: string }, next: SiteContent, expectedUpdatedAt: string): Promise<boolean> {
  let res: Response;
  try {
    res = await fetch(`${cfg.url}/rest/v1/${cfg.table}?id=eq.1&updated_at=eq.${encodeURIComponent(expectedUpdatedAt)}`, {
      method: 'PATCH',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      cache: 'no-store',
      body: JSON.stringify({ content: next, updated_at: next.updatedAt }),
    });
  } catch (e) {
    throw asStorageError('Supabase setContent request failed', e);
  }
  if (res.status === 409) return false;
  if (!res.ok) {
    throw new StorageUnavailableError(`Supabase setContent failed: HTTP ${res.status}`);
  }
  const rows = (await res.json()) as Array<unknown>;
  return Array.isArray(rows) && rows.length > 0;
}

export async function getContent(): Promise<SiteContent> {
  if (resolveStorageMode() === 'supabase') {
    return supabaseGet(supabaseConfig());
  }
  try {
    const raw = fs.readFileSync(storePath(), 'utf-8');
    const parsed = JSON.parse(raw) as Partial<SiteContent>;
    return { ...DEFAULT_CONTENT, ...parsed, drafts: parsed.drafts ?? DEFAULT_CONTENT.drafts, editorialItems:parsed.editorialItems ?? [], contact: { ...DEFAULT_CONTENT.contact, ...parsed.contact, whatsappNumbers:{...DEFAULT_CONTENT.contact.whatsappNumbers,...parsed.contact?.whatsappNumbers}, whatsappAdvisors:{...DEFAULT_CONTENT.contact.whatsappAdvisors,...parsed.contact?.whatsappAdvisors} }, agent: { ...DEFAULT_CONTENT.agent, ...parsed.agent }, cookiePolicy: { ...DEFAULT_CONTENT.cookiePolicy, ...parsed.cookiePolicy }, searchIntegrations: { ...DEFAULT_CONTENT.searchIntegrations, ...parsed.searchIntegrations } } as SiteContent;
  } catch {
    return DEFAULT_CONTENT;
  }
}

// Public reads must not retain draft, audit, or admin history. A single
// versioned snapshot is shared across route bundles in this process; every
// request checks the live storage revision before reuse. No TTL/stale fallback.
type PublicSnapshot={source:string;key:string;data:SiteContent;checkedAt?:number};
type PublicReadState={snapshot?:PublicSnapshot;flight?:{source:string;key:string;promise:Promise<SiteContent>}};
const publicGlobal=globalThis as typeof globalThis&{__geoPublicReadV1?:PublicReadState};
function publicProjection(c:SiteContent):SiteContent{
  return {
    goldenParagraph:packagePriceDeep(c.goldenParagraph),faqs:packagePriceDeep(c.faqs.slice()),keywords:c.keywords.slice(),
    drafts:[],editorialItems:packagePriceDeep(c.editorialItems.filter(e=>e.status==='approved')),
    contact:c.contact,agent:{...DEFAULT_CONTENT.agent},cookiePolicy:c.cookiePolicy,
    searchIntegrations:c.searchIntegrations,updatedAt:c.updatedAt,
  };
}
async function publicRevision(cfg:ReturnType<typeof supabaseConfig>):Promise<string>{
  const res=await fetch(cfg.url+'/rest/v1/'+cfg.table+'?id=eq.1&select=updated_at',{
    headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key},cache:'no-store',
    signal:AbortSignal.timeout(12000),
  });
  if(!res.ok)throw new StorageUnavailableError('Public content revision failed: HTTP '+res.status);
  const rows=await res.json() as Array<{updated_at:string}>;
  if(!Array.isArray(rows)||rows.length!==1||typeof rows[0]?.updated_at!=='string'||!Number.isFinite(Date.parse(rows[0].updated_at)))throw new StorageUnavailableError('Public content revision unavailable');
  return rows[0].updated_at;
}
export async function getPublicReadContent():Promise<SiteContent>{
  if(resolveStorageMode()!=='supabase')return publicProjection(await getContent());
  const cfg=supabaseConfig(),source=cfg.url+'/'+cfg.table;
  const state=publicGlobal.__geoPublicReadV1??={};
  // Requests which overlap share a fresh revision check and, on revision
  // change, one full read. A failure is never served from the previous cache.
  if(state.flight?.source===source&&state.flight.key===cfg.key)return state.flight.promise;
  const load=async()=>{
    // Speed: reuse the public snapshot for 30s between revision checks.
    // Admin edits reach the public site within that window; a failed check
    // still never serves the previous cache beyond it.
    const cached=state.snapshot;
    if(cached?.source===source&&cached.key===cfg.key&&cached.checkedAt&&Date.now()-cached.checkedAt<30000)return cached.data;
    const revision=await publicRevision(cfg);
    const old=state.snapshot;
    if(old?.source===source&&old.key===cfg.key&&old.data.updatedAt===revision){old.checkedAt=Date.now();return old.data;}
    const fresh=await supabaseGet(cfg);
    if(!Number.isFinite(Date.parse(fresh.updatedAt))||Date.parse(fresh.updatedAt)<Date.parse(revision))throw new StorageUnavailableError('Public content revision mismatch');
    const data=publicProjection(fresh);
    state.snapshot={source,key:cfg.key,data,checkedAt:Date.now()};
    return data;
  };
  const promise=load();
  const flight={source,key:cfg.key,promise};
  state.flight=flight;
  try{return await promise;}
  finally{if(state.flight===flight)delete state.flight;}
}

export interface ContentWriteOptions {
  /** Admin dashboard replaces explicitly submitted arrays, enabling real delete/edit. */
  replaceArrays?: boolean;
  /** Optimistic locking token from the last data GET; reject stale admin edits. */
  expectedUpdatedAt?: string;
}

function buildNext(current: SiteContent, patch: Partial<SiteContent>, options: ContentWriteOptions = {}): SiteContent {
  const next: SiteContent = {
    ...current,
    ...patch,
    contact: { ...current.contact, ...patch.contact, whatsappNumbers:{...current.contact.whatsappNumbers,...patch.contact?.whatsappNumbers}, whatsappAdvisors:{...current.contact.whatsappAdvisors,...patch.contact?.whatsappAdvisors} },
    agent: { ...current.agent, ...patch.agent },
    cookiePolicy: { ...current.cookiePolicy, ...patch.cookiePolicy },
    searchIntegrations: { ...current.searchIntegrations, ...patch.searchIntegrations },
    updatedAt: new Date(Math.max(Date.now(), (Date.parse(current.updatedAt) || 0) + 1)).toISOString(),
  };
  if (options.replaceArrays) {
    // Dashboard sends the complete array: removal and editing must be authoritative.
    if (patch.faqs) next.faqs = patch.faqs;
    if (patch.keywords) next.keywords = Array.from(new Set(patch.keywords));
    if (patch.drafts) next.drafts = patch.drafts;
    if (patch.editorialItems) next.editorialItems = patch.editorialItems;
  } else {
    // Preserve append/merge semantics for existing automated-agent writes.
    if (patch.faqs) {
      const map = new Map(current.faqs.map((f) => [f.q, f]));
      for (const f of patch.faqs) map.set(f.q, f);
      next.faqs = Array.from(map.values());
    }
    if (patch.keywords) next.keywords = Array.from(new Set([...current.keywords, ...patch.keywords]));
    if (patch.drafts) {
      const map = new Map(current.drafts.map((d) => [d.q, d]));
      for (const d of patch.drafts) {
        const prior=map.get(d.q);
        if(prior && (prior.status==='approved'||prior.status==='rejected')) continue;
        map.set(d.q,d);
      }
      next.drafts = Array.from(map.values());
    }
    if(patch.editorialItems){
      const map=new Map((current.editorialItems||[]).map(item=>[item.id,item]));
      for(const item of patch.editorialItems){
        const prior=map.get(item.id);
        if(prior && (prior.status==='approved'||prior.status==='rejected'))continue;
        map.set(item.id,item);
      }
      next.editorialItems=Array.from(map.values());
    }
  }
  return next;
}

function writeLocalContent(data: SiteContent): SiteContent {
  try {
    fs.writeFileSync(storePath(), JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    throw asStorageError('Failed to write content store', e);
  }
  return data;
}

export async function setContent(patch: Partial<SiteContent>, options: ContentWriteOptions = {}): Promise<SiteContent> {
  const mode = resolveStorageMode();

  if (mode === 'file') {
    // Read-modify-write inside the lock, otherwise two concurrent saves can
    // both read the same snapshot and the last writer silently loses data.
    return withLock(async () => {
      const current = await getContent();
      if (options.expectedUpdatedAt && options.expectedUpdatedAt !== current.updatedAt) throw new StorageConflictError();
      return writeLocalContent(buildNext(current, patch, options));
    });
  }

  const cfg = supabaseConfig();
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await supabaseGet(cfg);
    if (options.expectedUpdatedAt && options.expectedUpdatedAt !== current.updatedAt) throw new StorageConflictError();
    const next = buildNext(current, patch, options);
    const ok = await supabaseSet(cfg, next, current.updatedAt);
    if (ok) return next;
  }
  throw new StorageConflictError('Supabase content update failed after 3 attempts due to concurrent modification');
}

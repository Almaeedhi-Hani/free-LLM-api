"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getContent = getContent;
exports.getPublicReadContent = getPublicReadContent;
exports.setContent = setContent;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const storage_mode_1 = require("./storage-mode");
const DEFAULT_CONTENT = {
    goldenParagraph: 'نحن نسهل ونختصر إجراءات فتح الحسابات البنكية الاستثمارية والشركات للأجانب في كبرى البنوك السعودية بامتثال كامل لمتطلبات البنك المركزي السعودي (SAMA).',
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
        whatsappNumbers: { ar: '', en: '', zh: '' },
        whatsappAdvisors: { ar: { name: '', title: '' }, en: { name: '', title: '' }, zh: { name: '', title: '' } },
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
function storePath() {
    return process.env.CONTENT_STORE_PATH || path_1.default.join(process.cwd(), 'content-store.json');
}
function supabaseConfig() {
    const credentials = (0, storage_mode_1.getSupabaseCredentials)();
    if (!credentials) {
        throw new storage_mode_1.StorageUnavailableError('Supabase credentials are missing');
    }
    return { ...credentials, table: process.env.SUPABASE_TABLE || 'content_store' };
}
let lock = Promise.resolve();
function withLock(fn) {
    const prev = lock;
    let resolveLock;
    lock = new Promise((r) => (resolveLock = r));
    return prev.then(async () => {
        try {
            return await fn();
        }
        finally {
            resolveLock();
        }
    });
}
async function supabaseGet(cfg) {
    let res;
    try {
        res = await fetch(`${cfg.url}/rest/v1/${cfg.table}?id=eq.1&select=content,updated_at`, {
            headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
            cache: 'no-store',
        });
    }
    catch (e) {
        throw (0, storage_mode_1.asStorageError)('Supabase getContent request failed', e);
    }
    if (!res.ok) {
        throw new storage_mode_1.StorageUnavailableError(`Supabase getContent failed: HTTP ${res.status}`);
    }
    const rows = (await res.json());
    if (!rows || rows.length === 0 || !rows[0].content) {
        throw new storage_mode_1.StorageUnavailableError('Supabase content row is missing');
    }
    const parsed = rows[0].content;
    return { ...DEFAULT_CONTENT, ...parsed, drafts: parsed.drafts ?? DEFAULT_CONTENT.drafts, editorialItems: parsed.editorialItems ?? [], contact: { ...DEFAULT_CONTENT.contact, ...parsed.contact, whatsappNumbers: { ...DEFAULT_CONTENT.contact.whatsappNumbers, ...parsed.contact?.whatsappNumbers }, whatsappAdvisors: { ...DEFAULT_CONTENT.contact.whatsappAdvisors, ...parsed.contact?.whatsappAdvisors } }, agent: { ...DEFAULT_CONTENT.agent, ...parsed.agent }, cookiePolicy: { ...DEFAULT_CONTENT.cookiePolicy, ...parsed.cookiePolicy }, searchIntegrations: { ...DEFAULT_CONTENT.searchIntegrations, ...parsed.searchIntegrations }, updatedAt: rows[0].updated_at ?? parsed.updatedAt ?? DEFAULT_CONTENT.updatedAt };
}
async function supabaseSet(cfg, next, expectedUpdatedAt) {
    let res;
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
    }
    catch (e) {
        throw (0, storage_mode_1.asStorageError)('Supabase setContent request failed', e);
    }
    if (res.status === 409)
        return false;
    if (!res.ok) {
        throw new storage_mode_1.StorageUnavailableError(`Supabase setContent failed: HTTP ${res.status}`);
    }
    const rows = (await res.json());
    return Array.isArray(rows) && rows.length > 0;
}
async function getContent() {
    if ((0, storage_mode_1.resolveStorageMode)() === 'supabase') {
        return supabaseGet(supabaseConfig());
    }
    try {
        const raw = fs_1.default.readFileSync(storePath(), 'utf-8');
        const parsed = JSON.parse(raw);
        return { ...DEFAULT_CONTENT, ...parsed, drafts: parsed.drafts ?? DEFAULT_CONTENT.drafts, editorialItems: parsed.editorialItems ?? [], contact: { ...DEFAULT_CONTENT.contact, ...parsed.contact, whatsappNumbers: { ...DEFAULT_CONTENT.contact.whatsappNumbers, ...parsed.contact?.whatsappNumbers }, whatsappAdvisors: { ...DEFAULT_CONTENT.contact.whatsappAdvisors, ...parsed.contact?.whatsappAdvisors } }, agent: { ...DEFAULT_CONTENT.agent, ...parsed.agent }, cookiePolicy: { ...DEFAULT_CONTENT.cookiePolicy, ...parsed.cookiePolicy }, searchIntegrations: { ...DEFAULT_CONTENT.searchIntegrations, ...parsed.searchIntegrations } };
    }
    catch {
        return DEFAULT_CONTENT;
    }
}
const publicGlobal = globalThis;
function publicProjection(c) {
    return {
        goldenParagraph: c.goldenParagraph, faqs: c.faqs.slice(), keywords: c.keywords.slice(),
        drafts: [], editorialItems: c.editorialItems.filter(e => e.status === 'approved'),
        contact: c.contact, agent: { ...DEFAULT_CONTENT.agent }, cookiePolicy: c.cookiePolicy,
        searchIntegrations: c.searchIntegrations, updatedAt: c.updatedAt,
    };
}
async function publicRevision(cfg) {
    const res = await fetch(cfg.url + '/rest/v1/' + cfg.table + '?id=eq.1&select=updated_at', {
        headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key }, cache: 'no-store',
        signal: AbortSignal.timeout(12000),
    });
    if (!res.ok)
        throw new storage_mode_1.StorageUnavailableError('Public content revision failed: HTTP ' + res.status);
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length !== 1 || typeof rows[0]?.updated_at !== 'string' || !Number.isFinite(Date.parse(rows[0].updated_at)))
        throw new storage_mode_1.StorageUnavailableError('Public content revision unavailable');
    return rows[0].updated_at;
}
async function getPublicReadContent() {
    if ((0, storage_mode_1.resolveStorageMode)() !== 'supabase')
        return publicProjection(await getContent());
    const cfg = supabaseConfig(), source = cfg.url + '/' + cfg.table;
    const state = publicGlobal.__geoPublicReadV1 ?? (publicGlobal.__geoPublicReadV1 = {});
    // Requests which overlap share a fresh revision check and, on revision
    // change, one full read. A failure is never served from the previous cache.
    if (state.flight?.source === source && state.flight.key === cfg.key)
        return state.flight.promise;
    const load = async () => {
        const revision = await publicRevision(cfg);
        const old = state.snapshot;
        if (old?.source === source && old.key === cfg.key && old.data.updatedAt === revision)
            return old.data;
        const fresh = await supabaseGet(cfg);
        if (!Number.isFinite(Date.parse(fresh.updatedAt)) || Date.parse(fresh.updatedAt) < Date.parse(revision))
            throw new storage_mode_1.StorageUnavailableError('Public content revision mismatch');
        const data = publicProjection(fresh);
        state.snapshot = { source, key: cfg.key, data };
        return data;
    };
    const promise = load();
    const flight = { source, key: cfg.key, promise };
    state.flight = flight;
    try {
        return await promise;
    }
    finally {
        if (state.flight === flight)
            delete state.flight;
    }
}
function buildNext(current, patch, options = {}) {
    const next = {
        ...current,
        ...patch,
        contact: { ...current.contact, ...patch.contact, whatsappNumbers: { ...current.contact.whatsappNumbers, ...patch.contact?.whatsappNumbers }, whatsappAdvisors: { ...current.contact.whatsappAdvisors, ...patch.contact?.whatsappAdvisors } },
        agent: { ...current.agent, ...patch.agent },
        cookiePolicy: { ...current.cookiePolicy, ...patch.cookiePolicy },
        searchIntegrations: { ...current.searchIntegrations, ...patch.searchIntegrations },
        updatedAt: new Date(Math.max(Date.now(), (Date.parse(current.updatedAt) || 0) + 1)).toISOString(),
    };
    if (options.replaceArrays) {
        // Dashboard sends the complete array: removal and editing must be authoritative.
        if (patch.faqs)
            next.faqs = patch.faqs;
        if (patch.keywords)
            next.keywords = Array.from(new Set(patch.keywords));
        if (patch.drafts)
            next.drafts = patch.drafts;
        if (patch.editorialItems)
            next.editorialItems = patch.editorialItems;
    }
    else {
        // Preserve append/merge semantics for existing automated-agent writes.
        if (patch.faqs) {
            const map = new Map(current.faqs.map((f) => [f.q, f]));
            for (const f of patch.faqs)
                map.set(f.q, f);
            next.faqs = Array.from(map.values());
        }
        if (patch.keywords)
            next.keywords = Array.from(new Set([...current.keywords, ...patch.keywords]));
        if (patch.drafts) {
            const map = new Map(current.drafts.map((d) => [d.q, d]));
            for (const d of patch.drafts) {
                const prior = map.get(d.q);
                if (prior && (prior.status === 'approved' || prior.status === 'rejected'))
                    continue;
                map.set(d.q, d);
            }
            next.drafts = Array.from(map.values());
        }
        if (patch.editorialItems) {
            const map = new Map((current.editorialItems || []).map(item => [item.id, item]));
            for (const item of patch.editorialItems) {
                const prior = map.get(item.id);
                if (prior && (prior.status === 'approved' || prior.status === 'rejected'))
                    continue;
                map.set(item.id, item);
            }
            next.editorialItems = Array.from(map.values());
        }
    }
    return next;
}
function writeLocalContent(data) {
    try {
        fs_1.default.writeFileSync(storePath(), JSON.stringify(data, null, 2), 'utf-8');
    }
    catch (e) {
        throw (0, storage_mode_1.asStorageError)('Failed to write content store', e);
    }
    return data;
}
async function setContent(patch, options = {}) {
    const mode = (0, storage_mode_1.resolveStorageMode)();
    if (mode === 'file') {
        // Read-modify-write inside the lock, otherwise two concurrent saves can
        // both read the same snapshot and the last writer silently loses data.
        return withLock(async () => {
            const current = await getContent();
            if (options.expectedUpdatedAt && options.expectedUpdatedAt !== current.updatedAt)
                throw new storage_mode_1.StorageConflictError();
            return writeLocalContent(buildNext(current, patch, options));
        });
    }
    const cfg = supabaseConfig();
    for (let attempt = 0; attempt < 3; attempt++) {
        const current = await supabaseGet(cfg);
        if (options.expectedUpdatedAt && options.expectedUpdatedAt !== current.updatedAt)
            throw new storage_mode_1.StorageConflictError();
        const next = buildNext(current, patch, options);
        const ok = await supabaseSet(cfg, next, current.updatedAt);
        if (ok)
            return next;
    }
    throw new storage_mode_1.StorageConflictError('Supabase content update failed after 3 attempts due to concurrent modification');
}

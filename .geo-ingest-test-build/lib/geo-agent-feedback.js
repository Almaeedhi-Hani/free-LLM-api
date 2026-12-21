"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.identity = void 0;
exports.feedbackKey = feedbackKey;
exports.isUndo = isUndo;
exports.effectiveFeedback = effectiveFeedback;
exports.isExcluded = isExcluded;
exports.inferFeedbackLanguage = inferFeedbackLanguage;
exports.containsRejectedKeyword = containsRejectedKeyword;
exports.excludesOpportunity = excludesOpportunity;
exports.excludesEditorial = excludesEditorial;
exports.excludesFaq = excludesFaq;
exports.validateFeedback = validateFeedback;
exports.listGeoFeedback = listGeoFeedback;
exports.getGeoFeedbackIndex = getGeoFeedbackIndex;
exports.appendGeoFeedback = appendGeoFeedback;
exports.undoGeoFeedback = undoGeoFeedback;
exports.rememberGeoDeletion = rememberGeoDeletion;
const storage_mode_1 = require("./storage-mode");
const subjectTypes = new Set(['keyword', 'competitor', 'opportunity', 'editorial', 'publication', 'faq']);
const decisions = new Set(['irrelevant', 'inaccurate', 'duplicate', 'valid']);
const rejected = new Set(['irrelevant', 'inaccurate', 'duplicate']);
const host = (value) => {
    try {
        const u = new URL(value.includes('://') ? value : 'https://' + value);
        return u.hostname.toLowerCase().replace(/^www\./, '');
    }
    catch {
        return value.trim().toLowerCase().replace(/^www\./, '');
    }
};
function feedbackKey(type, raw) {
    const value = String(raw || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
    if (type === 'competitor')
        return host(value);
    if (type === 'publication')
        return (value.startsWith('/') ? value : '/' + value).replace(/\/+$/, '') || '/';
    return value;
}
const identity = (type, key, lang) => [type, feedbackKey(type, key), lang || '*'].join('|');
exports.identity = identity;
const undoPrefix = '[operator-undo] ';
function isUndo(row) { return row.decision === 'valid' && row.source === 'admin' && row.reason.startsWith(undoPrefix); }
function effectiveFeedback(rows) {
    const index = new Map();
    const seen = new Set();
    // SQL returns newest first; latest correction of one identity is authoritative.
    for (const row of [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))) {
        const k = (0, exports.identity)(row.subject_type, row.subject_key, row.language);
        if (seen.has(k))
            continue;
        seen.add(k);
        if (!isUndo(row))
            index.set(k, row);
    }
    return index;
}
function isExcluded(index, type, key, lang) {
    const normalized = feedbackKey(type, key);
    const row = index.get((0, exports.identity)(type, normalized, lang)) || index.get((0, exports.identity)(type, normalized, null));
    return !!row && rejected.has(row.decision);
}
function inferFeedbackLanguage(value) {
    if (/[\u0600-\u06ff]/.test(value))
        return 'ar';
    if (/[\u3400-\u9fff]/.test(value))
        return 'zh';
    return 'en';
}
function containsPhrase(text, phrase) {
    const normalized = ' ' + feedbackKey('keyword', text) + ' ';
    return normalized.includes(' ' + phrase + ' ');
}
/** Read-only application of exact reviewer terms, not broad fuzzy blacklisting. */
function containsRejectedKeyword(index, texts) {
    return Array.from(index.values()).some(row => row.subject_type === 'keyword' && rejected.has(row.decision) &&
        texts.some(text => typeof text === 'string' && containsPhrase(text, row.subject_key)));
}
function excludesOpportunity(index, item) {
    return isExcluded(index, 'opportunity', item.title, inferFeedbackLanguage(item.title)) ||
        containsRejectedKeyword(index, [item.title, ...(item.related_keywords || [])]);
}
function excludesEditorial(index, item, path) {
    const route = path || ('/insights/' + (item.slug || ''));
    return (!!item.id && isExcluded(index, 'editorial', item.id, item.lang)) ||
        (!!item.title && isExcluded(index, 'editorial', 'title:' + item.title, item.lang)) ||
        isExcluded(index, 'publication', route, item.lang) ||
        containsRejectedKeyword(index, [item.title || '', item.primary_keyword || '', ...(item.secondary_keywords || [])]) ||
        (item.evidence_refs || []).some(ref => !!ref.url && isExcluded(index, 'competitor', ref.url, item.lang));
}
function excludesFaq(index, question) {
    return isExcluded(index, 'faq', question, inferFeedbackLanguage(question)) ||
        containsRejectedKeyword(index, [question]);
}
function validateFeedback(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw Error('Invalid correction');
    const v = raw;
    if (!subjectTypes.has(v.subject_type) ||
        !decisions.has(v.decision) ||
        typeof v.subject_key !== 'string')
        throw Error('Invalid subject or decision');
    const type = v.subject_type, key = feedbackKey(type, v.subject_key);
    const language = v.language === null || v.language === '' || v.language === undefined ? null : v.language;
    if (typeof key !== 'string' || key.length < 2 || key.length > 500 ||
        (language !== null && !['ar', 'en', 'zh'].includes(String(language))) ||
        typeof v.reason !== 'string' || v.reason.trim().startsWith(undoPrefix) || v.reason.trim().length < 5 || v.reason.trim().length > 1000)
        throw Error('Subject, language or explanation invalid');
    return { subject_type: type, subject_key: key,
        language: language, decision: v.decision,
        reason: v.reason.trim(), source: 'admin' };
}
async function feedbackFetch(suffix, method = 'GET', body) {
    const cfg = (0, storage_mode_1.getSupabaseCredentials)();
    if (!cfg) {
        if ((0, storage_mode_1.resolveStorageMode)() === 'file' && method === 'GET')
            return [];
        throw Error('Persistent feedback storage unavailable');
    }
    const res = await fetch(cfg.url + '/rest/v1/geo_agent_feedback' + suffix, {
        method, cache: 'no-store', headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key,
            Accept: 'application/json', 'Content-Type': 'application/json',
            ...(method === 'POST' ? { Prefer: 'return=representation' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000)
    });
    if (!res.ok)
        throw Error('Feedback storage unavailable (' + res.status + ')');
    const rows = await res.json();
    if (!Array.isArray(rows))
        throw Error('Feedback response invalid');
    return rows;
}
/** Fetch all recent corrections from protected, service-role-only Supabase storage. */
async function listGeoFeedback(limit = Number.MAX_SAFE_INTEGER) {
    const result = [];
    const bounded = Math.max(1, Math.trunc(limit));
    while (result.length < bounded) {
        const page = await feedbackFetch('?select=id,subject_type,subject_key,language,decision,reason,source,created_at&order=created_at.desc,id.desc&offset=' + result.length + '&limit=' + Math.min(500, bounded - result.length));
        if (!page.length)
            break;
        result.push(...page);
    }
    return result;
}
async function getGeoFeedbackIndex() {
    return effectiveFeedback(await listGeoFeedback());
}
async function appendGeoFeedback(payload) {
    const item = validateFeedback(payload);
    const previous = effectiveFeedback(await listGeoFeedback()).get((0, exports.identity)(item.subject_type, item.subject_key, item.language));
    if (previous)
        throw Error('Feedback already active');
    const saved = await feedbackFetch('', 'POST', item);
    if (saved.length !== 1 || saved[0].subject_key !== item.subject_key ||
        saved[0].decision !== item.decision)
        throw Error('Feedback persistence unconfirmed');
    return saved[0];
}
/** Append a reversible audit event using the existing valid decision constraint. */
async function undoGeoFeedback(id) {
    const current = Array.from(effectiveFeedback(await listGeoFeedback()).values()).find(x => x.id === id);
    if (!current)
        throw Error('Feedback is not active');
    const { subject_type, subject_key, language } = current;
    const saved = await feedbackFetch('', 'POST', { subject_type, subject_key, language, decision: 'valid', reason: undoPrefix + id, source: 'admin' });
    if (saved.length !== 1 || !isUndo(saved[0]))
        throw Error('Feedback undo unconfirmed');
    return saved[0];
}
/** Preserve the exact removed record before deletion. This is reusable feedback,
 * not model fine-tuning. The existing ingestion and publication guards consume it. */
async function rememberGeoDeletion(kind, key, language, snapshot, exclusions) {
    const cfg = (0, storage_mode_1.getSupabaseCredentials)();
    if (!cfg)
        throw new storage_mode_1.StorageUnavailableError('Deletion requires persistent feedback storage');
    const reason = 'Removed by the administrator; do not regenerate this exact content or republish the removed item. The removal does not establish factual inaccuracy.';
    const audit = await fetch(cfg.url + '/rest/v1/audit_logs?select=id', {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000),
        headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key, 'Content-Type': 'application/json', Accept: 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ action: 'geo_content_deleted_feedback', entity_type: kind === 'faq' ? 'geo_faq' : 'geo_editorial', entity_id: key, actor: 'admin', metadata: { snapshot, language, reason, phase: 'before_deletion' } })
    });
    if (!audit.ok)
        throw new storage_mode_1.StorageUnavailableError('Deletion snapshot was not saved');
    const saved = await audit.json();
    if (!Array.isArray(saved) || saved.length !== 1 || typeof saved[0]?.id !== 'string')
        throw new storage_mode_1.StorageUnavailableError('Deletion snapshot unconfirmed');
    let index = await getGeoFeedbackIndex();
    for (const exclusion of exclusions) {
        if (isExcluded(index, exclusion.subject_type, exclusion.subject_key, language))
            continue;
        const row = validateFeedback({ ...exclusion, language, decision: 'irrelevant', reason });
        const receipt = await feedbackFetch('', 'POST', row);
        if (receipt.length !== 1 || receipt[0].subject_key !== row.subject_key || receipt[0].decision !== row.decision)
            throw new storage_mode_1.StorageUnavailableError('Deletion feedback unconfirmed');
        index = await getGeoFeedbackIndex();
        if (!isExcluded(index, row.subject_type, row.subject_key, language))
            throw new storage_mode_1.StorageUnavailableError('Deletion feedback readback failed');
    }
    return saved[0].id;
}

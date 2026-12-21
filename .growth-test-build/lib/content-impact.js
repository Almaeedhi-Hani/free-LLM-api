"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.editorialPath = editorialPath;
exports.buildImpactInventory = buildImpactInventory;
exports.autoPublicationEligibility = autoPublicationEligibility;
const geo_draft_quality_1 = require("./geo-draft-quality");
const localePrefix = (lang) => lang === 'ar' ? '' : '/' + lang;
function editorialPath(item) {
    const prefix = localePrefix(item.lang);
    if (item.kind === 'home' || item.kind === 'trust')
        return prefix + '/';
    if (item.kind === 'packages')
        return prefix + '/packages';
    if (item.kind === 'service' && /^(company-formation|misa-license|corporate-banking|contract-drafting|premium-residency|investment-funds)$/.test(item.target))
        return prefix + '/services/' + item.target;
    if ((item.kind === 'guide' || item.kind === 'comparison') && item.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug))
        return prefix + '/insights/' + item.slug;
    return null;
}
function normalizedQuestion(q) { return q.trim().toLocaleLowerCase(); }
function exactDraft(faq, drafts) {
    const idx = drafts.findIndex(d => d.status === 'approved' && normalizedQuestion(d.q) === normalizedQuestion(faq.q) && d.a.trim() === faq.a.trim());
    return idx < 0 ? null : { draft: drafts[idx], index: idx };
}
/** Inventory uses the existing persisted site content; no assumptions about analytics or author attribution. */
function buildImpactInventory(editorial, faqs, drafts) {
    const rows = editorial.map((e) => ({
        id: 'editorial:' + e.id, kind: e.kind, category: e.kind === 'technical_seo' || e.kind === 'internal_link' ? 'task' : 'page',
        lang: e.lang, title: e.title, summary: e.summary, body: e.body,
        status: e.status === 'approved' ? 'published' : e.status,
        origin: 'geo_editorial', createdAt: e.createdAt || null, updatedAt: e.updatedAt || e.reviewedAt || null,
        targetPath: editorialPath(e), risk: e.risk_level, sourceIds: e.evidence_ids || [], verifiedSources: e.verified_sources || [],
        sections: e.sections || [], primaryKeyword: e.primary_keyword || null, itemId: e.id, draftIndex: null, faqIndex: null
    }));
    const matchedDrafts = new Set();
    faqs.forEach((f, index) => {
        const match = exactDraft(f, drafts);
        const lang = (0, geo_draft_quality_1.faqLocale)(f);
        if (match)
            matchedDrafts.add(match.index);
        rows.push({ id: 'faq:' + index, kind: 'faq', category: 'faq', lang: lang || 'und', title: f.q, summary: f.a.slice(0, 160), body: f.a,
            status: 'published', origin: match ? 'geo_draft' : 'manual_or_legacy',
            createdAt: match?.draft.createdAt || null, updatedAt: null, targetPath: lang ? localePrefix(lang) + '/faq' : null, risk: match?.draft.risk_level || null,
            sourceIds: match?.draft.evidence_ids || [], verifiedSources: [], sections: [], primaryKeyword: null,
            itemId: null, draftIndex: match?.index ?? null, faqIndex: index });
    });
    drafts.forEach((d, index) => {
        if (matchedDrafts.has(index))
            return;
        rows.push({ id: 'draft:' + index, kind: 'faq_draft', category: 'faq', lang: (0, geo_draft_quality_1.faqLocale)(d) || 'und', title: d.q, summary: d.a.slice(0, 160), body: d.a,
            status: d.status === 'approved' ? 'approved_unlinked' : d.status,
            origin: 'geo_draft', createdAt: d.createdAt || null, updatedAt: null, targetPath: null,
            risk: d.risk_level || null, sourceIds: d.evidence_ids || [], verifiedSources: [],
            sections: [], primaryKeyword: null, itemId: null, draftIndex: index, faqIndex: null });
    });
    return rows;
}
function autoPublicationEligibility(item, policy, context) {
    const reasons = [];
    if (!policy.enabled || policy.mode !== 'guarded_automatic')
        reasons.push('Automatic publication is disabled');
    if (!Number.isSafeInteger(policy.maxDailyPages) || policy.maxDailyPages < 1 || policy.maxDailyPages > 10)
        reasons.push('Invalid bounded daily quota');
    if (item.status !== 'pending' || item.category !== 'page' || !item.targetPath)
        reasons.push('No eligible pending page target');
    if (item.risk !== 'low') {
        if (item.risk !== 'high' && item.risk !== 'medium')
            reasons.push('Unclassified risk requires review');
        else if (!policy.allowHighRisk)
            reasons.push('Sensitive automatic publication requires separate opt-in');
    }
    // Sources are optional and never a prerequisite for publishing.
    // Any absence must remain visible on the publicly published page.
    if (!context.hasIdempotencyKey || !context.hasVersionedRollback)
        reasons.push('Idempotency and rollback required');
    return { eligible: reasons.length === 0, reasons };
}

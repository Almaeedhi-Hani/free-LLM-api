"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.editorialReviewIdentity = editorialReviewIdentity;
exports.faqReviewIdentity = faqReviewIdentity;
exports.wasReviewed = wasReviewed;
exports.recordReview = recordReview;
// Exact canonical visitor-copy comparison, not a publication permission.
// JSONB can reorder object fields, so compare recursively sorted fields.
function canonical(v) {
    if (Array.isArray(v))
        return v.map(canonical);
    if (v && typeof v === 'object')
        return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canonical(x)]));
    return v;
}
function editorialReviewIdentity(item) {
    return { key: 'editorial:' + item.id, version: JSON.stringify(canonical([item.status, item.lang, item.kind, item.target, item.slug || '', item.title, item.summary, item.body, item.sections || [], item.internal_links || [], item.verified_sources || [], item.cited_sources || [], item.reviewedAt || ''])) };
}
function faqReviewIdentity(faq) {
    return { key: 'faq:' + faq.q, version: JSON.stringify([faq.q, faq.a]) };
}
function wasReviewed(marks, identity) {
    return Array.isArray(marks) && marks.some(m => m.key === identity.key && m.version === identity.version);
}
function recordReview(marks, identity, reviewedAt) {
    return [...(Array.isArray(marks) ? marks : []).filter(m => m.key !== identity.key), { ...identity, reviewedAt }];
}

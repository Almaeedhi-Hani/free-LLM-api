"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.impactOriginPattern = void 0;
exports.canonicalImpactOrigin = canonicalImpactOrigin;
exports.summarizeConfirmedLeads = summarizeConfirmedLeads;
/** Privacy-minimized attribution of confirmed, persisted package requests.
 * A browser-provided origin is a hint, NOT proof that a page caused a lead.
 * Never put personal details, query parameters or visitor IDs in analytics.
 */
exports.impactOriginPattern = /^\/(?:en\/|zh\/)?(?:insights\/[a-z0-9]+(?:-[a-z0-9]+)*|services\/(?:company-formation|misa-license|corporate-banking|contract-drafting|premium-residency|investment-funds)|packages)?\/?$/;
function canonicalImpactOrigin(value) {
    if (typeof value !== 'string' || value.length < 1 || value.length > 180 || !exports.impactOriginPattern.test(value))
        return null;
    return value.length > 1 ? value.replace(/\/$/, '') : value;
}
function summarizeConfirmedLeads(rows) {
    const byPage = {};
    for (const e of rows) {
        const path = canonicalImpactOrigin(e.source_path);
        if (!path || !['client_reported', 'form_page'].includes(e.attribution) ||
            !['ar', 'en', 'zh'].includes(e.locale) || !Number.isFinite(Date.parse(e.occurred_at)))
            throw Error('Invalid confirmed request event');
        const tally = byPage[path] || { total: 0, clientReported: 0, formPage: 0 };
        tally.total++;
        if (e.attribution === 'client_reported')
            tally.clientReported++;
        else
            tally.formPage++;
        byPage[path] = tally;
    }
    return { total: rows.length, byPage, status: 'available',
        message: 'طلبات باقات محفوظة فعليًا فقط؛ صفحة الإحالة اختيارية ومقدّمة من المتصفح، ولا تثبت سبب التحويل أو جودة العميل.' };
}

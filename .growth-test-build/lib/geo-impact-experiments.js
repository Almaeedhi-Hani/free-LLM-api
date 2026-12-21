"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.compareRevisionImpact = compareRevisionImpact;
exports.rankObservedRevisions = rankObservedRevisions;
exports.compareRevisionLeads = compareRevisionLeads;
const impact_attribution_1 = require("./impact-attribution");
const gsc_revision_coverage_1 = require("./gsc-revision-coverage");
const DAY = 86400000;
function utcDay(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v))
        return null;
    const ts = Date.parse(v + 'T00:00:00.000Z');
    return Number.isFinite(ts) && new Date(ts).toISOString().slice(0, 10) === v ? ts : null;
}
function metrics(rows, lo, hi) {
    const seen = new Map();
    for (const row of rows) {
        const day = utcDay(row.metric_date);
        if (day === null || day < lo || day > hi || row.dimension !== 'page' || !Number.isSafeInteger(row.clicks) ||
            !Number.isSafeInteger(row.impressions) || row.clicks < 0 || row.impressions < 0 || row.clicks > row.impressions ||
            !Number.isFinite(row.position) || row.position < 0)
            continue;
        const existing = seen.get(day);
        if (!existing || row.captured_at > existing.captured_at)
            seen.set(day, row);
    }
    const required = Math.round((hi - lo) / DAY) + 1;
    // GSC omits zero-impression page days. Missing dates are UNKNOWN, never zero.
    if (seen.size !== required)
        return null;
    const all = Array.from(seen.values());
    const clicks = all.reduce((n, r) => n + r.clicks, 0);
    const impressions = all.reduce((n, r) => n + r.impressions, 0);
    if (!Number.isSafeInteger(clicks) || !Number.isSafeInteger(impressions))
        return null;
    const weighted = all.reduce((n, r) => n + r.position * r.impressions, 0);
    return { clicks, impressions, ctr: impressions > 0 ? clicks / impressions : null,
        position: impressions > 0 ? weighted / impressions : null, observedDays: seen.size };
}
function compareRevisionImpact(event, allRows, days, property, asOf = new Date(), context) {
    const base = { eventId: event.id, targetPath: event.target_path, itemId: event.item_id,
        publishedAt: event.published_at, days, reviewOnly: true };
    const publishedDay = Date.parse(event.published_at);
    const path = (0, impact_attribution_1.canonicalImpactOrigin)(event.target_path);
    if (!path || !Number.isFinite(publishedDay) || !['ar', 'en', 'zh'].includes(event.language) ||
        !['published', 'rolled_back'].includes(event.status))
        return { ...base, status: 'invalid_revision', before: null, after: null, change: null,
            score: null, message: 'بيانات النسخة المنشورة غير صالحة للمقارنة.' };
    const firstDay = Date.UTC(new Date(publishedDay).getUTCFullYear(), new Date(publishedDay).getUTCMonth(), new Date(publishedDay).getUTCDate());
    const latestReliable = Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate()) - 3 * DAY;
    if (latestReliable < firstDay + days * DAY)
        return { ...base, status: 'awaiting_post_window', before: null, after: null, change: null,
            score: null, message: 'تحتاج المقارنة فترة مكتملة بعد النشر وتأخر بيانات GSC حتى ثلاثة أيام.' };
    let site;
    try {
        site = new URL(property);
        if (site.protocol !== 'https:')
            throw Error('property');
    }
    catch {
        return { ...base, status: 'insufficient_data', before: null, after: null, change: null, score: null,
            message: 'خاصية GSC ليست URL قابلاً للمطابقة؛ يلزم إعداد أصل الموقع الصحيح.' };
    }
    const samePage = allRows.filter(row => {
        if (row.property !== property || row.dimension !== 'page')
            return false;
        try {
            const u = new URL(row.dimension_value);
            return u.origin === site.origin && (u.pathname.replace(/\/$/, '') || '/') === path && !u.search && !u.hash;
        }
        catch {
            return false;
        }
    });
    const coverage = context ? (0, gsc_revision_coverage_1.revisionCoverage)(event, samePage, days, context) : undefined;
    const observedBase = { ...base, ...(coverage ? { coverage } : {}) };
    const before = metrics(samePage, firstDay - days * DAY, firstDay - DAY);
    const after = metrics(samePage, firstDay + DAY, firstDay + days * DAY);
    if (coverage && !(0, gsc_revision_coverage_1.finalizedWindows)(coverage))
        return { ...observedBase, status: 'insufficient_data', before, after, change: null, score: null, message: 'لم تكتمل سجلات المزامنة المؤكدة للفترتين؛ لا يمكن احتساب تغير الأداء.' };
    if (!before || !after)
        return { ...observedBase, status: 'insufficient_data', before, after, change: null, score: null,
            message: 'أيام GSC للصفحة غير مكتملة في إحدى الفترتين؛ لا يجوز افتراض أن الأيام المفقودة تساوي صفرًا.' };
    const change = {
        clicks: after.clicks - before.clicks,
        impressions: after.impressions - before.impressions,
        ctr: before.ctr === null || after.ctr === null ? null : after.ctr - before.ctr,
        position: before.position === null || after.position === null ? null : after.position - before.position
    };
    return { ...observedBase, status: 'measured', before, after, change,
        // Rank only observed deltas; a score is NOT an estimated or caused conversion.
        score: coverage && !(0, gsc_revision_coverage_1.rankableWindows)(coverage) ? null : change.clicks, message: coverage && !(0, gsc_revision_coverage_1.rankableWindows)(coverage) ? 'تغير مرصود للصفحة، لكن تعذر عزل الإصدارات المتداخلة أو تأكيد سجلها؛ لا يُرتّب كتعديل منفرد.' : 'تغير مرصود في نقرات وظهور الصفحة، وليس إثباتًا بأن التعديل هو السبب.' };
}
function rankObservedRevisions(revisions) {
    return [...revisions].sort((a, b) => {
        const av = a.status === 'measured' ? a.score : null, bv = b.status === 'measured' ? b.score : null;
        if (av === null)
            return bv === null ? b.publishedAt.localeCompare(a.publishedAt) : 1;
        if (bv === null)
            return -1;
        return bv - av || b.publishedAt.localeCompare(a.publishedAt);
    });
}
function compareRevisionLeads(event, leads, days, trackingStartedAt, asOf = new Date()) {
    const unavailable = (message) => ({ status: 'unavailable', before: null,
        after: null, change: null, source: 'browser_reported_requests', message });
    const published = Date.parse(event.published_at);
    const tracked = trackingStartedAt ? Date.parse(trackingStartedAt) : NaN;
    const path = (0, impact_attribution_1.canonicalImpactOrigin)(event.target_path);
    if (!path || !Number.isFinite(published) || !Number.isFinite(tracked))
        return unavailable('لم يثبت تاريخ بداية تسجيل التحويلات؛ لا يمكن مقارنة القيم القديمة.');
    const d = new Date(published), firstDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const preStart = firstDay - days * DAY, postEnd = firstDay + (days + 1) * DAY;
    if (tracked > preStart)
        return unavailable('بدأ قياس الطلبات بعد بداية نافذة ما قبل النشر؛ لا يُفترض أن عددها صفر.');
    if (asOf.getTime() < postEnd)
        return unavailable('لم تنته فترة قياس الطلبات بعد النشر بعد.');
    const valid = leads.filter(x => x.source_path === path && x.attribution === 'client_reported' &&
        Number.isFinite(Date.parse(x.occurred_at)));
    const before = valid.filter(x => { const t = Date.parse(x.occurred_at); return t >= preStart && t < firstDay; }).length;
    const after = valid.filter(x => { const t = Date.parse(x.occurred_at); return t >= firstDay + DAY && t < postEnd; }).length;
    return { status: 'measured', before, after, change: after - before, source: 'browser_reported_requests',
        message: 'طلبات استفسار محفوظة وربطها العميل بمسار الصفحة عبر المتصفح، دون إثبات السببية أو الأهلية التجارية.' };
}

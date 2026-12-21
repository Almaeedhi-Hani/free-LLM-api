"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicationMetric = void 0;
exports.summarizeGrowthVisibility = summarizeGrowthVisibility;
exports.loadGoalProgress = loadGoalProgress;
exports.loadGrowthContext = loadGrowthContext;
exports.verifiedGoalPublication = verifiedGoalPublication;
exports.reconcileGrowthGoals = reconcileGrowthGoals;
const content_store_1 = require("./content-store");
const llm_knowledge_metrics_1 = require("./llm-knowledge-metrics");
const storage_mode_1 = require("./storage-mode");
const geo_agent_feedback_1 = require("./geo-agent-feedback");
const scoring_1 = require("./market/scoring");
const content_impact_metrics_1 = require("./content-impact-metrics");
const gsc_measured_performance_1 = require("./gsc-measured-performance");
const impact_attribution_1 = require("./impact-attribution");
const geo_impact_experiments_1 = require("./geo-impact-experiments");
const editorial_workflow_1 = require("./editorial-workflow");
const content_impact_1 = require("./content-impact");
const node_crypto_1 = require("node:crypto");
const geo_store_1 = require("./geo-store");
const { focusMeasuredGoals, learningSnapshot, reviewGoalPortfolio, legacyLane, processingHistory } = require('./geo-learning-context.cjs');
const LANGS = ['ar', 'en', 'zh'];
const day = 86400000;
const date = (ms) => new Date(ms).toISOString().slice(0, 10);
const norm = (s) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
const short = (v, n = 150) => typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').slice(0, n) : '';
const clean = (v) => typeof v === 'string' && v.trim().length > 0 && !/[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[\s().-]*){8,}/.test(v);
const hash = (v) => (0, node_crypto_1.createHash)('sha256').update(v).digest('hex').slice(0, 20);
const pathLanguage = (p) => p.startsWith('/en/') || p === '/en' ? 'en' : p.startsWith('/zh/') || p === '/zh' ? 'zh' : 'ar';
// A locale summary must count the full observed route inventory, not the
// two selected prompt examples. Page-grain sums are not site-wide totals.
function summarizeGrowthVisibility(lang, pages, coverageDays, ai, nowMs) {
    const rows = pages === null ? null : Object.entries(pages).filter(([p]) => (0, impact_attribution_1.canonicalImpactOrigin)(p) && pathLanguage(p) === lang).map(([, v]) => v);
    const samples = ai === null ? null : ai.filter(e => {
        const at = Date.parse(e.observed_at);
        return Number.isFinite(at) && at <= nowMs && at >= nowMs - 28 * day && (0, impact_attribution_1.canonicalImpactOrigin)(e.page_path) && pathLanguage(e.page_path) === lang && e.verification_status === 'manual_documented' && ['cited', 'mentioned', 'not_observed'].includes(e.result);
    });
    return { gsc_days: coverageDays, gsc_paths: rows?.length ?? null, gsc_page_impressions: rows?.length ? rows.reduce((n, v) => n + v.impressions, 0) : null, gsc_page_clicks: rows?.length ? rows.reduce((n, v) => n + v.clicks, 0) : null, ai_manual_samples: samples?.length ?? null, ai_cited: samples?.length ? samples.filter(e => e.result === 'cited').length : null };
}
const safeDate = (v) => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : undefined;
const activeGoal = (g) => ['open', 'in_progress'].includes(g.status);
const activeOpp = (o) => ['new', 'triaged', 'planned'].includes(o.status);
const goalEvidenceId = (id) => 'goal_' + id;
const validGoalId = (id) => typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id);
exports.publicationMetric = 'publish_linked_content';
const { linkedMilestones } = require('./geo-goal-progress.cjs');
function eligibleGoalItems(content, memory) {
    const live = LANGS.flatMap(l => (0, editorial_workflow_1.approvedEditorial)(content.editorialItems, l));
    return [...live, ...content.editorialItems.filter(e => e.status === 'pending')].filter(e => !memory || !(0, geo_agent_feedback_1.excludesEditorial)(memory, e, (0, content_impact_1.editorialPath)(e) || undefined)).map(e => ({ ...e, path: (0, content_impact_1.editorialPath)(e) })).filter(e => e.path);
}
async function readGoalEvents() {
    return readRows('geo_publication_events', { select: 'id,item_id,target_path,language,status,published_at,rolled_back_at,after_item', status: 'eq.published', rolled_back_at: 'is.null', order: 'published_at.desc' });
}
async function loadGoalProgress(goals) {
    const [content, events, memory] = await Promise.all([(0, content_store_1.getContent)(), readGoalEvents(), (0, geo_agent_feedback_1.getGeoFeedbackIndex)()]);
    const items = eligibleGoalItems(content, memory);
    return Object.fromEntries(goals.map(g => { const { completion_event, ...progress } = linkedMilestones(g, items, events); return [g.id, progress]; }));
}
/** Only existing stored aggregates/operational records. No contact details,
 * raw private event IDs, customer messages, or external calls to models. */
async function readRows(table, query, limit = 1000) {
    const cfg = (0, storage_mode_1.getSupabaseCredentials)();
    if (!cfg)
        throw Error('storage_unavailable');
    const params = new URLSearchParams({ ...query, limit: String(limit) });
    const r = await fetch(cfg.url + '/rest/v1/' + table + '?' + params, {
        headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key }, cache: 'no-store', signal: AbortSignal.timeout(8000)
    });
    if (!r.ok)
        throw Error('read_unavailable');
    const rows = await r.json();
    if (!Array.isArray(rows) || rows.length >= limit)
        throw Error('truncated_or_invalid_rows');
    return rows;
}
async function loadGrowthContext(keywords, now = new Date()) {
    const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 3 * day;
    const start = date(end - 55 * day), until = date(end);
    const property = process.env.GSC_PROPERTY_URL || 'https://free-llm-api-1-didl.onrender.com/';
    const sources = {}, items = [];
    const read = async (name, fn) => {
        try {
            const v = await fn();
            sources[name] = 'available';
            return v;
        }
        catch {
            sources[name] = 'unavailable';
            return null;
        }
    };
    const [goals, opps, gsc, coverage, leads, revisions, ai, content, memory, completed, workerHistory] = await Promise.all([
        read('goals', () => readRows('agent_goals', { select: 'id,title,description,priority,status,confidence,success_metrics,related_opportunity_id,created_at,updated_at', status: 'in.(open,in_progress)', order: 'created_at.asc' })),
        read('opportunities', () => readRows('opportunities', { select: 'id,title,type,priority,score,status,languages,confidence,related_keywords', status: 'in.(new,triaged,planned)', order: 'score.desc' })),
        read('gsc', () => readRows('gsc_daily_metrics', { select: 'property,metric_date,dimension,dimension_value,clicks,impressions,position,captured_at', property: 'eq.' + property, dimension: 'in.(page,query)', and: '(metric_date.gte.' + start + ',metric_date.lte.' + until + ')', order: 'metric_date.desc' })),
        read('gsc_coverage', () => readRows('gsc_sync_day_outcomes', { select: 'metric_date,status', property: 'eq.' + property, and: '(metric_date.gte.' + start + ',metric_date.lte.' + until + ')' })),
        read('leads', () => readRows('impact_lead_events', { select: 'source_path,attribution,occurred_at,locale', occurred_at: 'gte.' + new Date(now.getTime() - 28 * day).toISOString() })),
        read('revisions', () => readRows('geo_publication_events', { select: 'id,item_id,target_path,language,status,published_at', published_at: 'gte.' + start + 'T00:00:00Z', order: 'published_at.desc' })),
        read('ai', () => readRows('impact_ai_observations', { select: 'provider,page_path,result,verification_status,observed_at', observed_at: 'gte.' + new Date(now.getTime() - 28 * day).toISOString() })),
        read('content', () => (0, content_store_1.getContent)()),
        read('feedback', () => (0, geo_agent_feedback_1.getGeoFeedbackIndex)()),
        read('completed_goals', () => readRows('agent_goals', { select: 'id,title,success_metrics,status,completed_at', status: 'eq.done', completed_at: 'gte.' + new Date(now.getTime() - 28 * day).toISOString() })),
        read('worker_history', () => readRows('audit_logs', { select: 'created_at,entity_id,metadata', action: 'eq.geo_external_worker_summary', created_at: 'gte.' + new Date(now.getTime() - day).toISOString(), order: 'created_at.asc' }, 32))
    ]);
    // If reviewer memory is unavailable, no potentially rejected text is sent.
    if (!memory)
        return { status: 'partial', items: [], sources };
    const push = (e) => { if (clean(e.name))
        items.push(e); };
    const eligibleOpps = (opps || []).filter(o => activeOpp(o) && clean(o.title) && !(0, geo_agent_feedback_1.excludesOpportunity)(memory, o));
    const oppById = new Map(eligibleOpps.map(o => [o.id, o]));
    const allowedGoals = (0, scoring_1.prioritizeGoals)((goals || []).filter(g => activeGoal(g) && validGoalId(g.id) && clean(g.title) && !(0, geo_agent_feedback_1.isExcluded)(memory, 'opportunity', g.title, (0, geo_agent_feedback_1.inferFeedbackLanguage)(g.title)) && !(0, geo_agent_feedback_1.containsRejectedKeyword)(memory, [g.title, g.description || '']) && (!g.related_opportunity_id || oppById.has(g.related_opportunity_id))));
    const published = ['ar', 'en', 'zh'].flatMap(l => (0, editorial_workflow_1.approvedEditorial)(content?.editorialItems, l)).filter(e => !(0, geo_agent_feedback_1.excludesEditorial)(memory, e, (0, content_impact_1.editorialPath)(e) || undefined));
    const pending = (content?.editorialItems || []).filter(e => e.status === 'pending' && !(0, geo_agent_feedback_1.excludesEditorial)(memory, e, (0, content_impact_1.editorialPath)(e) || undefined));
    const gscRows = gsc || [];
    const currentFrom = date(end - 27 * day);
    const recent = gscRows.filter(r => r.metric_date >= currentFrom && r.metric_date <= until);
    const currentCoverage = new Set((coverage || []).filter(r => r.metric_date >= currentFrom && r.metric_date <= until && ['success_with_data', 'success_no_data'].includes(r.status)).map(r => r.metric_date)).size;
    const pageSummary = (0, content_impact_metrics_1.summarizePageImpact)(recent, 28, property);
    const previous = (0, content_impact_metrics_1.summarizePageImpact)(gscRows.filter(r => r.metric_date < currentFrom), 28, property);
    const oldCoverage = new Set((coverage || []).filter(r => r.metric_date >= start && r.metric_date < currentFrom && ['success_with_data', 'success_no_data'].includes(r.status)).map(r => r.metric_date)).size;
    let leadTotals = null;
    if (leads)
        try {
            leadTotals = (0, impact_attribution_1.summarizeConfirmedLeads)(leads);
        }
        catch {
            sources.leads = 'invalid';
        }
    ;
    const activeRevisions = (revisions || []).filter(r => r.status === 'published' && published.some(e => e.id === r.item_id && (0, content_impact_1.editorialPath)(e) === r.target_path));
    const effects = (0, geo_impact_experiments_1.rankObservedRevisions)(activeRevisions.map(r => (0, geo_impact_experiments_1.compareRevisionImpact)(r, gscRows, 7, property, now, { dayOutcomes: coverage || undefined, revisions: revisions || undefined })));
    const feedStats = (0, llm_knowledge_metrics_1.knowledgeMetrics)();
    const history = processingHistory(workerHistory, now.getTime());
    const measuredSignals = gsc && coverage ? Object.fromEntries(Object.entries(pageSummary.pages).map(([path, p]) => [path, { coverageDays: currentCoverage, observedDays: p.observedDays, impressions: p.impressions, clicks: p.clicks }])) : null;
    const knownKeywords = new Set(keywords.filter(k => clean(k.term || k.keyword)).map(k => norm((k.term || k.keyword))));
    for (const lang of LANGS) {
        const localeGoals = allowedGoals.filter(g => (0, geo_agent_feedback_1.inferFeedbackLanguage)(g.title) === lang);
        const localeOpps = eligibleOpps.filter(o => o.languages?.includes(lang) || (0, geo_agent_feedback_1.inferFeedbackLanguage)(o.title) === lang);
        for (const g of focusMeasuredGoals(localeGoals, pending, now.getTime(), 3, measuredSignals)) {
            const linked = oppById.get(g.related_opportunity_id || '');
            const criteria = Array.isArray(g.success_metrics) ? g.success_metrics.length : 0;
            const target = g.success_metrics?.find(m => m.metric === exports.publicationMetric && m.target === '1')?.measurement;
            const measuredPath = (0, impact_attribution_1.canonicalImpactOrigin)(target);
            const observed = measuredPath ? pageSummary.pages[measuredPath] : undefined;
            const targetSignal = measuredPath ? 'target=' + measuredPath + '; ' + (observed ? 'gsc_observed_days=' + observed.observedDays + '; impressions=' + observed.impressions + '; clicks=' + observed.clicks + '; ' : 'gsc_page_rows=unknown; ') : '';
            const linkedItems = pending.filter(e => e.evidence_ids?.includes(goalEvidenceId(g.id))).length;
            const linkedPublished = published.filter(e => e.evidence_ids?.includes(goalEvidenceId(g.id))).length;
            push({ id: goalEvidenceId(g.id), type: 'goal', source: 'agent_goals', language: lang, name: short(g.title, 145), snippet: short('goal_state=' + (measuredPath ? 'actionable' : 'legacy_needs_scope') + '; ' + (!measuredPath ? 'review_lane=' + legacyLane(g) + '; ' : '') + targetSignal + 'status=' + g.status + '; priority=' + g.priority + '; measurable_criteria=' + criteria + '; linked_pending=' + linkedItems + '; linked_published=' + linkedPublished + '; ' + (linked ? 'opportunity=' + short(linked.title, 80) + '; ' : '') + (clean(g.description) ? short(g.description, 100) : ''), 280), observed_at: safeDate(g.updated_at) });
        }
        for (const o of localeOpps.slice(0, 2))
            push({ id: 'opp_' + o.id, type: 'opportunity', source: 'opportunities', language: lang, name: short(o.title, 145), snippet: 'priority=' + o.priority + '; heuristic_score=' + o.score + '; confidence=' + o.confidence + '; status=' + o.status });
        const pages = Object.entries(pageSummary.pages).filter(([p]) => (0, impact_attribution_1.canonicalImpactOrigin)(p) && pathLanguage(p) === lang)
            .sort((a, b) => b[1].impressions - a[1].impressions).slice(0, 2);
        for (const [p, m] of pages) {
            const old = previous.pages[p];
            const full = currentCoverage === 28 && oldCoverage === 28 && m.observedDays === 28 && old?.observedDays === 28;
            push({ id: 'gsc_' + hash(p), type: 'gsc', source: 'gsc_daily_metrics', language: lang, name: p, snippet: short(JSON.stringify({ from: currentFrom, to: until, observed_days: m.observedDays, coverage_days: currentCoverage, impressions: m.impressions, clicks: m.clicks, ctr: m.ctr, position: m.position, delta_clicks: full ? m.clicks - old.clicks : null, delta_impressions: full ? m.impressions - old.impressions : null }), 285), observed_at: safeDate(m.capturedAt) });
        }
        // Search queries must exactly match a stored, non-excluded keyword; no raw
        // unrecognized search terms or potential personal information leave storage.
        const queryGroups = new Map();
        for (const q of recent.filter(r => r.dimension === 'query' && clean(r.dimension_value) && knownKeywords.has(norm(r.dimension_value)) && (0, geo_agent_feedback_1.inferFeedbackLanguage)(r.dimension_value) === lang && !(0, geo_agent_feedback_1.isExcluded)(memory, 'keyword', r.dimension_value, lang))) {
            const list = queryGroups.get(q.dimension_value) || [];
            list.push(q);
            queryGroups.set(q.dimension_value, list);
        }
        const queryMetrics = Array.from(queryGroups.entries()).flatMap(([term, rows]) => {
            try {
                return [{ term, stats: (0, gsc_measured_performance_1.summarizeGscPerformance)(rows.map(r => ({ keys: [term], clicks: r.clicks, impressions: r.impressions, position: r.position })), ['query']), days: new Set(rows.map(r => r.metric_date)).size }];
            }
            catch {
                return [];
            }
        }).sort((a, b) => b.stats.impressions - a.stats.impressions).slice(0, 1);
        for (const q of queryMetrics)
            push({ id: 'gscq_' + hash(q.term), type: 'gsc', source: 'gsc_daily_metrics', language: lang, name: short(q.term), snippet: short(JSON.stringify({ grain: 'query', from: currentFrom, to: until, observed_days: q.days, coverage_days: currentCoverage, impressions: q.stats.impressions, clicks: q.stats.clicks, ctr: q.stats.ctr, position: q.stats.average_position }), 280) });
        if (content && goals && opps) {
            const learning = learningSnapshot(content, { nowMs: now.getTime(), goals: localeGoals, opportunities: localeOpps, live: published.filter(e => e.lang === lang).length, pending: pending.filter(e => e.lang === lang).length, completedPublicationGoals: completed ? completed.filter(g => (0, geo_agent_feedback_1.inferFeedbackLanguage)(g.title) === lang && g.success_metrics?.length === 1 && g.success_metrics[0].metric === exports.publicationMetric && g.success_metrics[0].target === '1' && (0, impact_attribution_1.canonicalImpactOrigin)(g.success_metrics[0].measurement)).length : null });
            // A last-tick snapshot is NOT a 24-hour translation total. Prefer the
            // saved worker receipts; preserve unknown when coverage is unavailable.
            delete learning.site_translation_24h;
            delete learning.site_audit_24h;
            const snippet = JSON.stringify({ ...learning, site_worker_history_24h: history?.cycles ?? null });
            if (snippet.length <= 290)
                push({ id: 'learning_' + lang, type: 'learning', source: 'stored_processing_outcomes', language: lang, name: 'Historical processing outcomes; not factual verification or traffic', snippet, observed_at: now.toISOString() });
        }
        // The model sees bounded numeric process outcomes, never reviewer text,
        // customer data, provider prompts or invented causal conclusions.
        if (history) {
            push({ id: 'processing_' + lang, type: 'learning', source: 'geo_external_worker_summary', language: lang, name: 'Sitewide 24h: saved outcomes; all reported attempts', snippet: JSON.stringify({ cycles: history.cycles, t: history.translation, a: history.audit, calls: history.attempts, unknown: history.unknown, zero: history.zeroOutcome, queue: history.queue }), observed_at: now.toISOString() });
            if (history.topRejections.length)
                push({ id: 'processing_rejections_' + lang, type: 'learning', source: 'worker_rejection_counts', language: lang, name: 'Translation validation rejection events (not unique items)', snippet: JSON.stringify(history.topRejections), observed_at: now.toISOString() });
        }
        const liveTitles = published.filter(e => e.lang === lang && clean(e.title)).slice(-2).map(e => short(e.title, 70));
        const pendingTitles = pending.filter(e => e.lang === lang && clean(e.title)).slice(-2).map(e => short(e.title, 70));
        const liveFaq = (content?.faqs || []).filter(f => (0, geo_agent_feedback_1.inferFeedbackLanguage)(f.q) === lang && !(0, geo_agent_feedback_1.excludesFaq)(memory, f.q) && clean(f.q)).slice(-1).map(f => short(f.q, 65));
        const impact = effects.find(e => pathLanguage(e.targetPath) === lang && e.score !== null) || effects.find(e => pathLanguage(e.targetPath) === lang);
        const visibility = summarizeGrowthVisibility(lang, gsc ? pageSummary.pages : null, coverage ? currentCoverage : null, ai, now.getTime());
        const leadsForLang = leadTotals ? Object.entries(leadTotals.byPage).filter(([p]) => pathLanguage(p) === lang).reduce((n, [, m]) => n + m.total, 0) : null;
        const countFeedback = Array.from(memory.values()).filter(f => f.decision !== 'valid' && (f.language === lang || f.language === null)).length;
        const performance = { ...visibility, requests_28d: leadsForLang };
        const revision = impact ? { path: impact.targetPath, status: impact.status, click_delta: impact.score !== null ? impact.change?.clicks ?? null : null } : null;
        const extended = JSON.stringify({ ...performance, revision });
        // Never truncate serialized JSON. Keep complete primary metrics if an
        // unusually long revision path would exceed the existing prompt allowance.
        push({ id: 'performance_' + lang, type: 'performance', source: 'stored_impact_summary', language: lang, name: '28d observed page metrics and manual AI samples (not causal proof)', snippet: extended.length <= 285 ? extended : JSON.stringify(performance) });
        push({ id: 'inventory_' + lang, type: 'inventory', source: 'content_store', language: lang, name: 'Existing content / reviewer learning', snippet: short(JSON.stringify({ feed_scope: 'sitewide_process_24h', feed_bot_requests: feedStats.botRequests, feed_bot_body_responses: feedStats.botBodyResponses, feed_is_citation_proof: false, top_feed: feedStats.byFeed[0]?.path || null, ai_referral_views: feedStats.aiReferrals, available: !!content, excluded: countFeedback, live: liveTitles, pending: pendingTitles, faq: liveFaq }), 285) });
    }
    const backlog_pending = content ? content.drafts.filter(d => d.status === 'pending' && !d.review_preflight?.archived && !(0, geo_agent_feedback_1.excludesFaq)(memory, d.q)).length + pending.filter(e => !e.review_preflight?.archived && !['technical_seo', 'internal_link'].includes(e.kind)).length : undefined;
    const backlog_pressure = require('./geo-backlog-admission.cjs').pressure(workerHistory, now.getTime());
    return { status: Object.values(sources).every(s => s === 'available') ? 'available' : 'partial', items, sources, backlog_pending, backlog_pressure };
}
/** A goal can be closed only with an explicit machine-verifiable metric, an
 * exact stored goal reference on current visitor copy, and a post-goal
 * publication event. Legacy/free-text goals are never closed by a model. */
function verifiedGoalPublication(goal, content, events) {
    if (!activeGoal(goal) || !validGoalId(goal.id))
        return null;
    return linkedMilestones(goal, eligibleGoalItems(content), events).completion_event;
}
async function reconcileGrowthGoals(memory) {
    const cfg = (0, storage_mode_1.getSupabaseCredentials)();
    if (!cfg)
        return { closed: 0, status: 'unavailable' };
    let closed = 0;
    try {
        const goals = await readRows('agent_goals', { select: '*', status: 'in.(open,in_progress)', order: 'created_at.asc' });
        const [content, events] = await Promise.all([(0, content_store_1.getContent)(), readGoalEvents()]);
        const items = eligibleGoalItems(content, memory);
        const eligible = goals.filter(g => !(0, geo_agent_feedback_1.isExcluded)(memory, 'opportunity', g.title, (0, geo_agent_feedback_1.inferFeedbackLanguage)(g.title)) && !(0, geo_agent_feedback_1.containsRejectedKeyword)(memory, [g.title, g.description || '']));
        const progress = eligible.map(goal => ({ goal, milestone: linkedMilestones(goal, items, events) }));
        const scopeReceipts = await readRows('audit_logs', { select: 'entity_id,actor,created_at,metadata', action: 'eq.geo_goal_scope_execution', entity_type: 'eq.strategic_goal', actor: 'eq.owner_directed_review', order: 'created_at.desc' }).catch(() => null);
        const workPackageReceipts = await readRows('audit_logs', { select: 'entity_id,actor,created_at,metadata', action: 'eq.geo_goal_work_package', entity_type: 'eq.strategic_memory', actor: 'eq.owner_directed_planning', order: 'created_at.desc' }, 100).catch(() => null);
        const portfolio = reviewGoalPortfolio(goals, new Map(progress.map(p => [p.goal.id, p.milestone])), items.filter(i => i.status === 'approved').map(i => i.path).filter(Boolean), impact_attribution_1.canonicalImpactOrigin, 3, scopeReceipts, Date.now(), workPackageReceipts);
        let upgraded = 0;
        // Only exact scoped existing page goals may receive a future publication
        // milestone. Keep their titles, descriptions, evidence and open status.
        for (const plan of portfolio.upgrades) {
            const goal = eligible.find(g => g.id === plan.id);
            if (!goal || !validGoalId(goal.id) || !Array.isArray(goal.success_metrics) || goal.success_metrics.length)
                continue;
            const activated = new Date().toISOString();
            const params = new URLSearchParams({ id: 'eq.' + goal.id, updated_at: 'eq.' + goal.updated_at, status: 'in.(open,in_progress)', select: 'id,success_metrics' });
            const metric = { metric: exports.publicationMetric, target: '1', measurement: plan.target, activated_at: activated };
            const saved = await fetch(cfg.url + '/rest/v1/agent_goals?' + params, { method: 'PATCH', headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key, 'Content-Type': 'application/json', Prefer: 'return=representation' }, cache: 'no-store', signal: AbortSignal.timeout(8000), body: JSON.stringify({ success_metrics: [metric], updated_at: activated }) });
            if (!saved.ok)
                continue;
            const rows = await saved.json();
            if (Array.isArray(rows) && rows.length === 1 && rows[0].id === goal.id && rows[0].success_metrics?.[0]?.activated_at === activated) {
                upgraded++;
                const record = portfolio.rows.find(p => p.id === goal.id);
                if (record)
                    record.state = 'metric_activated';
            }
        }
        // A compact per-slot portfolio audit retains all goal IDs and decisions,
        // including duplicates and unresolved goals. Never delete or merge evidence.
        const tick = String(Math.floor(Date.now() / 10800000));
        const previous = await readRows('audit_logs', { select: 'id,metadata', action: 'eq.geo_goal_portfolio_review', entity_type: 'eq.strategic_memory', entity_id: 'eq.' + tick }, 10);
        const portfolioSaved = previous.length > 0 || await (0, geo_store_1.logAudit)('geo_goal_portfolio_review', 'strategic_memory', tick, 'growth_learning', { version: 6, reviewed_at: new Date().toISOString(), totals: portfolio.totals, lanes: portfolio.lanes, scope_proposals: portfolio.rows.filter(p => p.scope_proposal).length, scope_review_queue: portfolio.reviewQueue.length, review_queue: portfolio.reviewQueue, scope_prepared: portfolio.scopeReceiptStatus === 'available' ? portfolio.preparedScopes.length : null, scope_receipt_status: portfolio.scopeReceiptStatus, prepared_scopes: portfolio.preparedScopes, work_packages: portfolio.workPackageSummary, upgraded, rows: portfolio.rows, route_review_groups: portfolio.routeReviewGroups });
        const summary = { portfolio: portfolio.totals, portfolio_lanes: portfolio.lanes, scope_proposals: previous.length ? previous[0].metadata?.scope_proposals : portfolioSaved ? portfolio.rows.filter(p => p.scope_proposal).length : undefined, scope_review_queue: previous.length ? previous[0].metadata?.scope_review_queue : portfolioSaved ? portfolio.reviewQueue.length : undefined, scope_prepared: previous.length ? previous[0].metadata?.scope_prepared : portfolioSaved && portfolio.scopeReceiptStatus === 'available' ? portfolio.preparedScopes.length : undefined, scope_receipt_status: previous.length ? previous[0].metadata?.scope_receipt_status : portfolioSaved ? portfolio.scopeReceiptStatus : undefined, work_packages: previous.length ? previous[0].metadata?.work_packages : portfolioSaved ? portfolio.workPackageSummary : undefined, upgraded, portfolio_saved: portfolioSaved, active: goals.length, measurable: progress.filter(p => p.milestone.measurable).length + upgraded, linked: progress.filter(p => p.milestone.linked_published > 0).length, legacyLinked: progress.filter(p => !p.milestone.measurable && p.milestone.linked_published > 0).length, pendingLinked: progress.filter(p => p.milestone.linked_pending > 0).length };
        // Scan all eligible goals first, then bound actual writes. No first-ten
        // starvation; never change an old research goal's meaning.
        for (const { goal, milestone } of progress.filter(p => p.milestone.completion_event).slice(0, 10)) {
            const event = milestone.completion_event;
            if (!validGoalId(goal.id))
                continue;
            const item = content.editorialItems.find(e => e.id === event.item_id);
            if (!item || (0, geo_agent_feedback_1.excludesEditorial)(memory, item, event.target_path))
                continue;
            const params = new URLSearchParams({ id: 'eq.' + goal.id, updated_at: 'eq.' + goal.updated_at, status: 'in.(open,in_progress)', select: 'id,status,completed_at' });
            const r = await fetch(cfg.url + '/rest/v1/agent_goals?' + params, { method: 'PATCH', headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key, 'Content-Type': 'application/json', Prefer: 'return=representation' }, cache: 'no-store', signal: AbortSignal.timeout(8000), body: JSON.stringify({ status: 'done', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
            if (!r.ok)
                return { closed, status: 'partial', ...summary };
            const rows = await r.json();
            if (Array.isArray(rows) && rows.length === 1 && rows[0].id === goal.id && rows[0].status === 'done')
                closed++;
        }
        return { closed, status: 'checked', ...summary };
    }
    catch {
        return { closed, status: 'unavailable' };
    }
}

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.officialSourceCandidates = void 0;
exports.editorialTranslationBounds = editorialTranslationBounds;
exports.canonicalServiceTarget = canonicalServiceTarget;
exports.safeSlug = safeSlug;
exports.approvedEditorial = approvedEditorial;
exports.editorialPublicationIssues = editorialPublicationIssues;
exports.validateEditorialItem = validateEditorialItem;
exports.validateEditorialBatch = validateEditorialBatch;
exports.publicGuide = publicGuide;
const public_copy_policy_1 = require("./public-copy-policy");
const geo_claim_evidence_1 = require("./geo-claim-evidence");
const content_tree_1 = require("./content-tree");
var official_source_candidates_1 = require("./official-source-candidates");
Object.defineProperty(exports, "officialSourceCandidates", { enumerable: true, get: function () { return official_source_candidates_1.officialSourceCandidates; } });
const kinds = new Set(['home', 'service', 'packages', 'guide', 'comparison', 'trust', 'technical_seo', 'internal_link']);
const services = new Set(['company-formation', 'misa-license', 'corporate-banking', 'contract-drafting', 'premium-residency', 'investment-funds']);
const languages = new Set(['ar', 'en', 'zh']);
const statuses = new Set(['pending', 'approved', 'rejected']);
const risks = new Set(['low', 'medium', 'high']);
const safeText = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.length <= max && !/[<>]/.test(v);
// Chinese ideographs carry substantially more meaning per character than English prose.
// These minima validate unpublished draft substance only; human review is still required.
const editorialMin = (lang, latin, chinese) => lang === 'zh' ? chinese : latin;
/** Bounds sent to the translation model, in the same order as localized
 * fields. They describe the existing validator, not permission to pad facts. */
function editorialTranslationBounds(e, lang) {
    const bounds = [[editorialMin(lang, 12, 6), 170], [30, 360], [editorialMin(lang, 100, 80), 10000]];
    for (const section of e.sections || []) {
        bounds.push([editorialMin(lang, 6, 4), 170], [editorialMin(lang, 70, 20), 5000]);
        for (const sub of section.subsections || [])
            bounds.push([editorialMin(lang, 6, 4), 170], [editorialMin(lang, 60, 20), 4000]);
    }
    for (const _ of e.internal_links || [])
        bounds.push([editorialMin(lang, 5, 3), 120]);
    return bounds;
}
/** Canonicalize known model-facing topic routes/IDs to existing service slugs.
 * Reject unknown routes downstream: never create a new service implicitly. */
function canonicalServiceTarget(value) {
    if (typeof value !== 'string')
        return value;
    const raw = value.trim();
    const slug = raw.startsWith('/services/') ? raw.slice('/services/'.length) : raw;
    if (services.has(slug))
        return slug;
    const route = (0, content_tree_1.topicNodeById)(slug)?.route;
    if (route?.startsWith('/services/')) {
        const resolved = route.slice('/services/'.length);
        if (services.has(resolved))
            return resolved;
    }
    return raw;
}
function safeSlug(slug) { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 90; }
function approvedEditorial(items, lang, kind, target) {
    return (items || []).filter(x => x.status === 'approved' && x.reviewedAt && x.lang === lang && (!kind || x.kind === kind) && (!target || x.target === target) && (x.approval_method === 'automated' || Boolean(x.verified_sources?.length)) && !(0, public_copy_policy_1.hasEditorialPublicCopyNotice)(x));
}
/** Publication gate: reject planning instructions accidentally saved as visitor-facing copy.
 * Run only on new approvals; pending legacy proposals remain editable and preserved. */
function editorialPublicationIssues(item) {
    const parts = [item.title || '', item.summary || '', item.body, ...(item.sections || []).flatMap(s => [s.h2, s.body, ...(s.subsections || []).flatMap(h => [h.h3, h.body])]), ...(item.internal_links || []).map(l => l.anchor)];
    const patterns = [
        /نشر هذا المحتوى اليا|نشر هذا المحتوى آليا|نحافظ على تخطيط (?:الحزمة|الباقة)|مع التأكد من أن (?:المشترين|العملاء|الزوار|المستخدمين) يفهم|(?:يرجى|ينصح|يجب|ينبغي|عليك) (?:ب)?(?:التحقق|مراجعة|الرجوع إلى|الرجوع الى) (?:من )?(?:المصادر الرسمية|الجهات الرسمية|القوانين الحالية)|تحقق من الجهات الرسمية قبل|تحقق من المصادر الرسمية قبل/,
        /(?:自动发布|自动系统发布|建议查阅官方来源|请查阅官方来源|请再次核对主管部门|建议在做决定前核实当前法律|套餐页面应|不修改.{0,25}(?:布局|视觉)|核实官方来源前)/,
        /\b(?:automatically published|AI-generated content|references may not be independently verified|check with official authorities before|verify (?:the )?current rules with the competent authority|verify official sources before|consult official sources (?:to verify|before)|review official sources (?:to confirm|before)|preserve the (?:existing|current) three-stage (?:layout|presentation)|we maintain the (?:existing|current) three-stage (?:layout|presentation)|ensure (?:buyers|visitors|users) understand)\b/i,
        /خطة المحتوى|ملاحظات تحريرية|ملاحظات داخلية|تعليمات الكتابة|اقتراح العنوان|الكلمة المفتاحية الرئيسية|مقترح تحريري|مراجعة تحريرية قبل النشر|خاضع[ة]? للمراجعة التحريرية|قبل النشر|العنوان الحالي|ترتيبها البصري|دون تغيير العرض الحالي|يقترح هذا القسم|يمكن تنظيم المعلومات على الصفحة|ويفضل عرض هذه العناصر|ويُفضل عرض هذه العناصر|سياسة داخلية|تعليمات الوكيل|المسارات المنشورة فعليًا/,
        /内部备注|写作指令|编辑计划|编辑提案|内容提案|发布前.{0,12}(?:审核|审查)|保留.{0,12}(?:标题|布局|设计)|不改变.{0,12}(?:页面|布局|套餐)|首页决策支持模块|服务页强化|内部指令|主关键词|建议.{0,10}(?:页面|模块).{0,10}(?:展示|添加)/,
        /\b(?:editorial proposal|content proposal|editorial review before publication|retain the current (?:title|layout|design)|without changing the (?:current |existing )?(?:layout|design|page title)|decision-support (?:block|section) for the (?:live |homepage)|fee-and-scope explanation section for the live|internal instructions)\b/i,
        /\b(?:the|this) (?:home\s?page|service page|page|guide|article|section|package (?:page|content)|insights hub) should \b/i,
        /\bpackage (?:content|page) should\b/i,
        /\b(?:this is (?:a )?(?:content|navigation) proposal|the primary keyword (?:comes|is inferred)|this is (?:a )?technical SEO task)\b/i,
        /\b(?:this|the) (?:service )?page should (?:explain|describe|include|cover|list|discuss)\b/i,
        /\b(?:this|the) (?:section|article|guide) should (?:explain|describe|include|cover|list|discuss)\b/i,
        /(?:^|[.!?]\s+)(?:describe|explain|list|include|add|write|mention|outline|provide a (?:general |brief )?(?:checklist|overview))\s+(?:the|a|an|how|what|tasks|steps|information|proposed|current|practical)\b/i,
        /\b(?:the H1 suggestion is for review|primary keyword is taken from the site tree|demand is unverified)\b/i
    ];
    const issues = [];
    if ((0, public_copy_policy_1.hasEditorialPublicCopyNotice)({ ...item, title: item.title || '', summary: item.summary || '' }) || parts.some(p => patterns.some(rx => rx.test(p.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g, '')))))
        issues.push('Visitor copy contains internal instructions, publication notes or delegated verification instead of the answer.');
    if (item.kind === 'packages' && parts.some(p => /(?:\b(?:SAR|USD|AED|EUR|GBP)\s*[\d٠-٩۰-۹]|[\d٠-٩۰-۹][\d٠-٩۰-۹,.٬،\s]*\s*(?:SAR\b|ريال(?:ا|اً| سعودي)?|ر\.س|里亚尔|美元))/i.test(p)))
        issues.push('Package amounts belong only to the approved package catalogue.');
    if (item.kind === 'internal_link' || item.kind === 'technical_seo')
        issues.push('SEO tasks must never be published as visitor content.');
    return issues;
}
function validateEditorialItem(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item))
        throw Error('Invalid editorial item');
    const e = { ...item };
    if (e.kind === 'service')
        e.target = canonicalServiceTarget(e.target);
    if (e.related_service)
        e.related_service = canonicalServiceTarget(e.related_service);
    if (!safeText(e.id, 8, 128) || !kinds.has(e.kind) || !languages.has(e.lang) || !statuses.has(e.status) || !risks.has(e.risk_level))
        throw Error('Invalid editorial identity/type/language/status');
    if (!safeText(e.title, editorialMin(e.lang, 12, 6), 170) || !safeText(e.summary, 30, 360) || !safeText(e.body, editorialMin(e.lang, 100, 80), 10000))
        throw Error('Editorial content needs a substantive original title, summary and body');
    if (!Array.isArray(e.evidence_ids) || !Array.isArray(e.evidence_refs) || e.evidence_ids.length > 12 || e.evidence_refs.length > 12)
        throw Error('Invalid editorial provenance');
    if (e.kind === 'home' || e.kind === 'trust') {
        if (e.target !== '/')
            throw Error('Invalid home target');
    }
    else if (e.kind === 'packages') {
        if (e.target !== '/packages')
            throw Error('Invalid packages target');
    }
    else if (e.kind === 'service') {
        if (!services.has(e.target))
            throw Error('Unknown service target');
    }
    else if (e.kind === 'guide' || e.kind === 'comparison') {
        if (!e.slug || !safeSlug(e.slug) || e.target !== e.slug)
            throw Error('Invalid guide slug');
        if (e.related_service && !services.has(e.related_service))
            throw Error('Invalid related service');
    }
    else if (e.kind === 'technical_seo' || e.kind === 'internal_link') {
        if (!/^\/(?:$|packages$|services\/(?:company-formation|misa-license|corporate-banking|contract-drafting|premium-residency|investment-funds)$|insights(?:\/[a-z0-9-]+)?$)/.test(e.target))
            throw Error('Invalid technical/internal link target');
    }
    if (e.topic_node_id) {
        const node = (0, content_tree_1.topicNodeById)(e.topic_node_id);
        if (!node)
            throw Error('Unknown topic node');
        if (e.kind === 'service' && node.route !== '/services/' + e.target)
            throw Error('Topic tree service target mismatch');
        if (e.kind === 'packages' && node.id !== 'packages')
            throw Error('Topic tree package target mismatch');
        if ((e.kind === 'home' || e.kind === 'trust') && node.id !== 'investor-hub')
            throw Error('Topic tree homepage mismatch');
    }
    if (e.primary_keyword && !safeText(e.primary_keyword, 3, 160))
        throw Error('Invalid primary keyword');
    if (e.h1_suggestion && !safeText(e.h1_suggestion, editorialMin(e.lang, 12, 6), 170))
        throw Error('Invalid H1 suggestion');
    if (e.secondary_keywords && (!Array.isArray(e.secondary_keywords) || e.secondary_keywords.length > 10 || !e.secondary_keywords.every(x => safeText(x, 3, 150))))
        throw Error('Invalid supporting keywords');
    if (e.sections && (!Array.isArray(e.sections) || e.sections.length > 6 || !e.sections.every(s => safeText(s.h2, editorialMin(e.lang, 6, 4), 170) && safeText(s.body, editorialMin(e.lang, 70, 20), 5000) && (!s.subsections || (Array.isArray(s.subsections) && s.subsections.length <= 5 && s.subsections.every(h => safeText(h.h3, editorialMin(e.lang, 6, 4), 170) && safeText(h.body, editorialMin(e.lang, 60, 20), 4000)))))))
        throw Error('Invalid H2/H3 section structure');
    if (e.internal_links && (!Array.isArray(e.internal_links) || e.internal_links.length > 6 || !e.internal_links.every(x => safeText(x.node_id, 2, 90) && safeText(x.anchor, editorialMin(e.lang, 5, 3), 120) && Boolean((0, content_tree_1.siteTopicPath)(x.node_id)))))
        throw Error('Internal links must point to existing live tree pages');
    if (e.schema_suggestions && (!Array.isArray(e.schema_suggestions) || e.schema_suggestions.length > 5 || !e.schema_suggestions.every(s => ['Article', 'BreadcrumbList', 'Service', 'WebPage', 'FAQPage', 'CollectionPage'].includes(s))))
        throw Error('Invalid Schema suggestion');
    if (e.claim_evidence !== undefined)
        e.claim_evidence = (0, geo_claim_evidence_1.normalizeClaimEvidence)(e.claim_evidence, [e.title, e.summary, e.body, ...(e.h1_suggestion ? [e.h1_suggestion] : []), ...(e.sections || []).flatMap(s => [s.h2, s.body, ...(s.subsections || []).flatMap(h => [h.h3, h.body])]), ...(e.internal_links || []).map(l => l.anchor)].join(' '), e.evidence_refs);
    if (!Number.isFinite(Date.parse(e.createdAt)))
        throw Error('Invalid editorial creation date');
    if (e.status === 'approved') {
        if (!e.reviewedAt || !Number.isFinite(Date.parse(e.reviewedAt)))
            throw Error('Editorial approval must have reviewedAt');
        if (e.kind === 'technical_seo' || e.kind === 'internal_link')
            throw Error('Technical SEO and links are implementation tasks, never published by content store');
        if (!Array.isArray(e.verified_sources) || e.verified_sources.length > 12 ||
            (e.approval_method !== 'automated' && e.verified_sources.length === 0))
            throw Error('Approval needs reviewed sources unless explicitly labeled automated and unverified');
        for (const v of e.verified_sources) {
            try {
                const u = new URL(v);
                if (u.protocol !== 'https:' || !u.hostname || u.username || u.password)
                    throw Error('Bad URL');
            }
            catch {
                throw Error('Reviewed sources require HTTPS URLs');
            }
        }
        if (e.approval_method === 'automated' && e.cited_sources &&
            (!Array.isArray(e.cited_sources) || e.cited_sources.length > 12 ||
                !e.cited_sources.every(s => { try {
                    const u = new URL(s);
                    return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash;
                }
                catch {
                    return false;
                } })))
            throw Error('Automated research citations must be safe HTTPS links');
    }
    return e;
}
function validateEditorialBatch(items) {
    if (!Array.isArray(items) || items.length > 50)
        throw Error('Invalid editorial batch');
    const ids = new Set();
    return items.map(item => { const valid = validateEditorialItem(item); if (ids.has(valid.id))
        throw Error('Duplicate editorial ID'); ids.add(valid.id); return valid; });
}
function publicGuide(items, lang, slug) {
    return approvedEditorial(items, lang).find(e => (e.kind === 'guide' || e.kind === 'comparison') && e.slug === slug);
}

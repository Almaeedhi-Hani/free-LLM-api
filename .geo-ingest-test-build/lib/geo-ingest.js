"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeGeoBatch = normalizeGeoBatch;
exports.persistGeoBatch = persistGeoBatch;
const geo_claim_evidence_1 = require("./geo-claim-evidence");
const editorial_workflow_1 = require("./editorial-workflow");
const textOk = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !v.includes("\uFFFD");
const validUrlFreeText = (v) => v === undefined || textOk(v, 2000);
/** Preserves observed provenance, never marks a source official or verified. */
function normalizeReferences(raw) {
    if (raw === undefined || raw === null)
        return [];
    if (!Array.isArray(raw) || raw.length > 12)
        throw new Error("Invalid GEO evidence references");
    const result = [];
    for (const e of raw) {
        if (!e || typeof e !== "object" || !textOk(e.id, 150) || !textOk(e.label, 240) || !textOk(e.source, 100) || !textOk(e.kind, 100))
            throw new Error("Invalid GEO evidence reference metadata");
        let url;
        if (e.url !== undefined && e.url !== null && e.url !== "") {
            if (!textOk(e.url, 1200))
                throw new Error("Invalid GEO evidence URL");
            try {
                const parsed = new URL(e.url);
                if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password)
                    throw new Error("URL rejected");
                url = parsed.toString();
            }
            catch {
                throw new Error("Invalid GEO evidence URL");
            }
        }
        if (e.observed_at !== undefined && e.observed_at !== null && e.observed_at !== "") {
            if (!textOk(e.observed_at, 60) || !Number.isFinite(Date.parse(e.observed_at)))
                throw new Error("Invalid GEO observation date");
        }
        result.push({ id: e.id, label: e.label, source: e.source, kind: e.kind, ...(url ? { url } : {}), ...(e.observed_at ? { observed_at: e.observed_at } : {}) });
    }
    return result;
}
function normalizeGeoBatch(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        throw new Error("Expected GEO data object");
    const value = raw;
    const out = {};
    let hasInput = false;
    for (const key of ["opportunities", "goals", "drafts", "editorial_actions"]) {
        if (value[key] === undefined)
            continue;
        hasInput = true;
        const items = value[key];
        if (!Array.isArray(items) || items.length > 50)
            throw new Error("Invalid " + key + " array or size");
        if (key === "opportunities") {
            if (!items.every(o => o && textOk(o.title, 500) && ["gap", "content", "keyword"].includes(o.type) && typeof o.score === "number" && Number.isFinite(o.score) && o.score >= 0 && o.score <= 100 && validUrlFreeText(o.description)))
                throw new Error("Invalid opportunities");
            out.opportunities = items;
        }
        else if (key === "goals") {
            if (!items.every(g => g && textOk(g.title, 500) && ["high", "medium", "low"].includes(g.priority)))
                throw new Error("Invalid goals");
            if (!items.every(g => g.publication_target === undefined || textOk(g.publication_target, 180)))
                throw new Error('Invalid goal target');
            out.goals = items;
        }
        else if (key === "editorial_actions") {
            out.editorial_actions = items.map(d => (0, editorial_workflow_1.validateEditorialItem)(d));
        }
        else {
            out.drafts = items.map((d, index) => {
                const invalid = (code) => new Error(`Invalid drafts[${index}]: ${code}`);
                if (!d || typeof d !== "object" || Array.isArray(d))
                    throw invalid("invalid_item");
                if (!textOk(d.q || d.question, 1000))
                    throw invalid("invalid_question");
                if (!textOk(d.a || d.answer, 5000))
                    throw invalid("invalid_answer");
                if (!["high", "medium", "low"].includes(d.risk_level))
                    throw invalid("invalid_risk_level");
                if (d.lang !== undefined && !['ar', 'en', 'zh'].includes(d.lang))
                    throw invalid('invalid_language');
                const refs = normalizeReferences(d.evidence_refs);
                const claims = (0, geo_claim_evidence_1.normalizeClaimEvidence)(d.claim_evidence, d.a || d.answer, refs);
                return { q: d.q || d.question, a: d.a || d.answer, ...(d.lang ? { lang: d.lang } : {}), risk_level: d.risk_level, evidence_ids: Array.isArray(d.evidence_ids) ? d.evidence_ids.filter((id) => textOk(id, 150)).slice(0, 12) : [], evidence_refs: refs, ...(claims !== undefined ? { claim_evidence: claims } : {}) };
            });
        }
    }
    if (value.run_report !== undefined) {
        hasInput = true;
        const r = value.run_report;
        if (!r || typeof r !== "object" || Array.isArray(r) || !["success", "partial", "error"].includes(String(r.status)) || !textOk(r.run_at, 64) || !Number.isFinite(Date.parse(String(r.run_at))) || !textOk(r.last_result, 1000))
            throw new Error("Invalid run_report");
        out.run_report = r;
    }
    if (!hasInput)
        throw new Error("No GEO records provided");
    return out;
}
async function persistGeoBatch(batch, actions) {
    const result = { ok: false, saved: { opportunities: 0, goals: 0, drafts: 0, run_report: 0, editorial_actions: 0 }, requested: { opportunities: batch.opportunities?.length || 0, goals: batch.goals?.length || 0, drafts: batch.drafts?.length || 0, run_report: batch.run_report ? 1 : 0, editorial_actions: batch.editorial_actions?.length || 0 }, errors: [] };
    for (const item of batch.opportunities || []) {
        try {
            await actions.saveOpportunity(item);
            result.saved.opportunities++;
        }
        catch (e) {
            result.errors.push("opportunities: " + (e instanceof Error ? e.message : "storage error"));
        }
    }
    for (const item of batch.goals || []) {
        try {
            await actions.saveGoal(item);
            result.saved.goals++;
        }
        catch (e) {
            result.errors.push("goals: " + (e instanceof Error ? e.message : "storage error"));
        }
    }
    if (batch.drafts?.length) {
        try {
            const count = await actions.saveDrafts(batch.drafts);
            result.saved.drafts = count;
            if (count !== batch.drafts.length)
                result.errors.push("drafts: persisted count did not match requested count");
        }
        catch (e) {
            result.errors.push("drafts: " + (e instanceof Error ? e.message : "storage error"));
        }
    }
    if (batch.editorial_actions?.length) {
        try {
            const saved = await actions.saveEditorial(batch.editorial_actions);
            result.saved.editorial_actions = saved;
            if (saved !== batch.editorial_actions.length)
                result.errors.push('editorial_actions: persisted count mismatch');
        }
        catch (e) {
            result.errors.push('editorial_actions: ' + (e instanceof Error ? e.message : 'storage error'));
        }
    }
    if (batch.run_report) {
        try {
            await actions.saveReport(batch.run_report);
            result.saved.run_report = 1;
        }
        catch (e) {
            result.errors.push("run_report: " + (e instanceof Error ? e.message : "storage error"));
        }
    }
    result.ok = result.errors.length === 0;
    return result;
}

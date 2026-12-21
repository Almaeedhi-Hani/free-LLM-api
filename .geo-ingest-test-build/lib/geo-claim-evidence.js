"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeClaimEvidence = normalizeClaimEvidence;
exports.exactClaimCoverage = exactClaimCoverage;
const geo_publication_catalog_1 = require("./geo-publication-catalog");
/** Pending claim mapping is provenance, not independent fact verification. */
const normalized = (value) => value.normalize('NFC').replace(/\s+/g, ' ').trim();
function normalizeClaimEvidence(raw, copy, refs) {
    if (raw === undefined)
        return undefined;
    if (!Array.isArray(raw) || raw.length > 10)
        throw Error('Invalid claim evidence');
    const urls = new Set(refs.filter(r => ['official_candidate', 'official-manual'].includes(r.kind)).map(r => r.url));
    const catalog = new Set(refs.filter(r => r.kind === 'first_party_catalog' && typeof r.url === 'string' && (0, geo_publication_catalog_1.isCatalogProofUrl)(r.url)).map(r => r.url));
    return raw.map(e => {
        if (e && typeof e.claim === 'string' && typeof e.quote === 'string' && typeof e.url === 'string' && catalog.has(e.url) && e.claim.length >= 6 && e.claim.length <= 450 && normalized(e.claim) === normalized(e.quote) && normalized(copy).includes(normalized(e.claim)))
            return { claim: normalized(e.claim), quote: normalized(e.quote), url: e.url };
        if (!e || typeof e.claim !== 'string' || typeof e.quote !== 'string' || typeof e.url !== 'string' || e.claim.length < 25 || e.claim.length > 450 || e.quote.length < 28 || e.quote.length > 500 || !normalized(copy).includes(normalized(e.claim)) || !urls.has(e.url))
            throw Error('Invalid claim evidence mapping');
        const u = new URL(e.url);
        if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash || !(u.hostname === 'gov.sa' || u.hostname.endsWith('.gov.sa')))
            throw Error('Invalid official claim evidence URL');
        return { claim: normalized(e.claim), quote: normalized(e.quote), url: u.href };
    });
}
/** Conservative exact-text coverage. A paraphrase or translated claim is not
 * independently supported solely because a related quotation was observed. */
function exactClaimCoverage(fields, proofs) {
    const normalize = (s) => normalized(s).replace(/[.!?。！？؟]+$/, '').trim();
    const parts = fields.flatMap(s => s.split(/[.!?。！？؟]+\s*|\n+/)).map(normalize).filter(Boolean);
    const unique = Array.from(new Set(parts));
    const matched = unique.filter(part => proofs.some(p => normalize(p.claim) === part && normalize(p.quote) === part)).length;
    return { total: unique.length, matched, complete: unique.length > 0 && matched === unique.length };
}

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.botFamily = botFamily;
exports.recordFeed = recordFeed;
exports.recordAiReferral = recordAiReferral;
exports.knowledgeMetrics = knowledgeMetrics;
const emptyCounter = () => ({ requests: 0, botRequests: 0, bytes: 0, ms: 0, notModified: 0, errors: 0, botBodyResponses: 0, botNotModified: 0, botHeadResponses: 0, botErrors: 0 });
const emptyBot = () => ({ requests: 0, bodyResponses: 0, notModified: 0, headResponses: 0, errors: 0 });
const G = globalThis;
const state = () => G.__aiKnowledgeMetricsV2 ?? (G.__aiKnowledgeMetricsV2 = { since: Date.now(), hours: new Map(), referrals: new Map(), bots: new Map(), logMinute: -1, logs: 0 });
function botFamily(ua) {
    const families = [['OpenAI', /\b(?:GPTBot|OAI-SearchBot|ChatGPT-User)\b/i], ['Anthropic', /\b(?:ClaudeBot|Claude-Web|Claude-User|Claude-SearchBot|Anthropic-AI)\b/i], ['Perplexity', /\b(?:PerplexityBot|Perplexity-User)\b/i], ['Google', /\b(?:Googlebot|Google-Extended)\b/i], ['Bing', /\bbingbot\b/i], ['Other AI', /\b(?:Bytespider|CCBot|Meta-ExternalAgent|Applebot-Extended|Cohere-AI|GrokBot|DeepSeekBot)\b/i]];
    return families.find(([, rx]) => rx.test(ua))?.[0] || null;
}
const keyOf = (path) => path.startsWith('/llms/') && path.endsWith('.md') ? '/llms/page.md' : path;
function prune(s, hour) { for (const k of Array.from(s.hours.keys()))
    if (k < hour - 23)
        s.hours.delete(k); for (const k of Array.from(s.referrals.keys()))
    if (k < hour - 23)
        s.referrals.delete(k); for (const k of Array.from(s.bots.keys()))
    if (k < hour - 23)
        s.bots.delete(k); }
function recordFeed(path, ua, status, bytes, ms, method = 'GET') {
    const s = state(), now = Date.now(), hour = Math.floor(now / 3600000);
    prune(s, hour);
    const family = botFamily(ua), key = keyOf(path);
    const bucket = s.hours.get(hour) || new Map();
    s.hours.set(hour, bucket);
    const old = bucket.get(key) || emptyCounter();
    old.requests++;
    old.botRequests += Number(!!family);
    old.bytes += bytes;
    old.ms += ms;
    old.notModified += Number(status === 304);
    old.errors += Number(status >= 400);
    bucket.set(key, old);
    if (family) {
        const body = Number(method === 'GET' && status === 200 && bytes > 0), cached = Number(status === 304), head = Number(method === 'HEAD' && status === 200), error = Number(status >= 400);
        old.botBodyResponses += body;
        old.botNotModified += cached;
        old.botHeadResponses += head;
        old.botErrors += error;
        const botBucket = s.bots.get(hour) || new Map();
        s.bots.set(hour, botBucket);
        const bot = botBucket.get(family) || emptyBot();
        bot.requests++;
        bot.bodyResponses += body;
        bot.notModified += cached;
        bot.headResponses += head;
        bot.errors += error;
        botBucket.set(family, bot);
    }
    const minute = Math.floor(now / 60000);
    if (s.logMinute !== minute) {
        s.logMinute = minute;
        s.logs = 0;
    }
    if (family && s.logs < 120) {
        s.logs++;
        process.stdout.write(JSON.stringify({ event: 'ai_knowledge_feed_request', feed: key, bot_claim: family, status, method: method === 'HEAD' ? 'HEAD' : 'GET', body_bytes: bytes, server_ms: ms }) + '\n');
    }
}
function recordAiReferral() { const s = state(), h = Math.floor(Date.now() / 3600000); prune(s, h); s.referrals.set(h, (s.referrals.get(h) || 0) + 1); }
function knowledgeMetrics() {
    const s = state(), h = Math.floor(Date.now() / 3600000);
    prune(s, h);
    const rows = {};
    for (const bucket of Array.from(s.hours.values()))
        for (const [key, r] of Array.from(bucket.entries())) {
            const a = rows[key] || (rows[key] = emptyCounter());
            for (const k of Object.keys(a))
                a[k] += r[k];
        }
    const byFeed = Object.entries(rows).map(([path, r]) => ({ path, ...r, averageServerMs: r.requests ? Math.round(r.ms / r.requests) : null })).sort((a, b) => b.botRequests - a.botRequests || b.requests - a.requests);
    const familyTotals = {};
    for (const bucket of Array.from(s.bots.values()))
        for (const [family, row] of Array.from(bucket.entries())) {
            const a = familyTotals[family] || (familyTotals[family] = emptyBot());
            for (const k of Object.keys(a))
                a[k] += row[k];
        }
    const byBotFamily = Object.entries(familyTotals).map(([family, r]) => ({ family, ...r })).sort((a, b) => b.requests - a.requests);
    return { byBotFamily, botBodyResponses: byFeed.reduce((n, r) => n + r.botBodyResponses, 0), botNotModified: byFeed.reduce((n, r) => n + r.botNotModified, 0), botHeadResponses: byFeed.reduce((n, r) => n + r.botHeadResponses, 0), botErrors: byFeed.reduce((n, r) => n + r.botErrors, 0), scope: 'current_process_last_24_hour_buckets', since: new Date(Math.max(s.since, (h - 23) * 3600000)).toISOString(), byFeed, requests: byFeed.reduce((n, r) => n + r.requests, 0), botRequests: byFeed.reduce((n, r) => n + r.botRequests, 0), bodyBytes: byFeed.reduce((n, r) => n + r.bytes, 0), averageServerMs: byFeed.length ? Math.round(byFeed.reduce((n, r) => n + r.ms, 0) / byFeed.reduce((n, r) => n + r.requests, 0)) : null, aiReferrals: Array.from(s.referrals.values()).reduce((a, b) => a + b, 0) };
}

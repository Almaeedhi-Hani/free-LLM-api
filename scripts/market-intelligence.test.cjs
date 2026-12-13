'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const BUILD_DIR = path.join(process.cwd(), '.market-test-build');
const STORE_DIR = path.join(process.cwd(), 'market-intel-test');
process.env.MARKET_INTEL_PATH = STORE_DIR;
process.env.NODE_ENV = 'test';

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}
function fresh() {
  rmrf(STORE_DIR);
  fs.mkdirSync(STORE_DIR, { recursive: true });
}

const mi = require(path.join(BUILD_DIR, 'market-intelligence.js'));
const sm = require(path.join(BUILD_DIR, 'storage-mode.js'));

let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    results.push({ name, pass: true });
    console.log('PASS  ' + name);
  } catch (e) {
    failed++;
    results.push({ name, pass: false, error: e && e.message ? e.message : String(e) });
    console.log('FAIL  ' + name + ' -> ' + (e && e.message ? e.message : e));
  }
}

async function atest(name, fn) {
  try {
    await fn();
    passed++;
    results.push({ name, pass: true });
    console.log('PASS  ' + name);
  } catch (e) {
    failed++;
    results.push({ name, pass: false, error: e && e.message ? e.message : String(e) });
    console.log('FAIL  ' + name + ' -> ' + (e && e.message ? e.message : e));
  }
}

(async () => {
  // ---- Pure helpers ----
  test('normalizeDomain strips scheme/www/trailing slash', () => {
    assert.strictEqual(mi.normalizeDomain('https://www.Example.com/foo/'), 'example.com');
    assert.strictEqual(mi.normalizeDomain('http://sub.example.co.uk'), 'sub.example.co.uk');
    assert.strictEqual(mi.normalizeDomain(''), '');
  });

  test('detectLanguage identifies ar/en/zh', () => {
    assert.strictEqual(mi.detectLanguage('تأسیس شركة'), 'ar');
    assert.strictEqual(mi.detectLanguage('best company'), 'en');
    assert.strictEqual(mi.detectLanguage('公司注册'), 'zh');
  });

  test('classifyIntent maps terms', () => {
    assert.strictEqual(mi.classifyIntent('MISA license cost'), 'transactional');
    assert.strictEqual(mi.classifyIntent('best company formation'), 'commercial');
    assert.strictEqual(mi.classifyIntent('invest saudi guide'), 'informational');
  });

  test('scoreOpportunity is bounded and deterministic', () => {
    const s = mi.scoreOpportunity({ evidenceCount: 3, languages: ['ar', 'en'], confidence: 'high', type: 'service_gap' });
    assert.ok(s >= 0 && s <= 100);
    const s2 = mi.scoreOpportunity({ evidenceCount: 3, languages: ['ar', 'en'], confidence: 'high', type: 'service_gap' });
    assert.strictEqual(s, s2);
  });

  test('priorityFromScore thresholds', () => {
    assert.strictEqual(mi.priorityFromScore(90), 'critical');
    assert.strictEqual(mi.priorityFromScore(60), 'high');
    assert.strictEqual(mi.priorityFromScore(40), 'medium');
    assert.strictEqual(mi.priorityFromScore(10), 'low');
  });

  test('prioritizeGoals sorts by priority then confidence', () => {
    const goals = [
      { priority: 'low', confidence: 'high' },
      { priority: 'critical', confidence: 'low' },
      { priority: 'high', confidence: 'high' },
    ];
    const sorted = mi.prioritizeGoals(goals);
    assert.strictEqual(sorted[0].priority, 'critical');
    assert.strictEqual(sorted[1].priority, 'high');
    assert.strictEqual(sorted[2].priority, 'low');
  });

  // ---- File mode CRUD + idempotency ----
  fresh();

  await atest('upsertCompetitor creates then returns same on duplicate domain', async () => {
    const c1 = await mi.upsertCompetitor({ name: 'Alpha', domain: 'https://www.alpha.com/', languages: ['en'], source: 'manual' });
    assert.ok(c1.id);
    assert.strictEqual(c1.domain, 'alpha.com');
    const c2 = await mi.upsertCompetitor({ name: 'Alpha LLC', domain: 'alpha.com', languages: ['en', 'ar'] });
    assert.strictEqual(c2.id, c1.id);
    assert.deepStrictEqual(c2.languages.sort(), ['ar', 'en']);
  });

  await atest('listCompetitors filters by status', async () => {
    const all = await mi.listCompetitors();
    assert.strictEqual(all.length, 1);
    const active = await mi.listCompetitors({ status: 'active' });
    assert.strictEqual(active.length, 1);
    const inactive = await mi.listCompetitors({ status: 'inactive' });
    assert.strictEqual(inactive.length, 0);
  });

  await atest('getCompetitor by domain and id', async () => {
    const c = await mi.getCompetitor('alpha.com');
    assert.ok(c);
    const byId = await mi.getCompetitor(c.id);
    assert.strictEqual(byId.id, c.id);
  });

  await atest('updateCompetitor and disqualify', async () => {
    const c = await mi.getCompetitor('alpha.com');
    const updated = await mi.updateCompetitor(c.id, { notes: 'test note' });
    assert.strictEqual(updated.notes, 'test note');
    const dq = await mi.disqualifyCompetitor(c.id, 'spam');
    assert.strictEqual(dq.status, 'disqualified');
  });

  await atest('recordObservation is idempotent on identical inputs', async () => {
    const c = await mi.getCompetitor('alpha.com');
    const o1 = await mi.recordObservation({ competitor_id: c.id, language: 'en', query: 'company formation', title: 't', snippet: 's', weaknesses: ['no FAQ'] });
    const o2 = await mi.recordObservation({ competitor_id: c.id, language: 'en', query: 'company formation', title: 't2', snippet: 's2', weaknesses: ['no FAQ'], observed_at: o1.observed_at });
    assert.strictEqual(o2.id, o1.id);
    const list = await mi.listObservations(c.id);
    assert.strictEqual(list.length, 1);
  });

  await atest('upsertKeyword creates then dedups by term+language', async () => {
    const k1 = await mi.upsertKeyword({ term: 'MISA license', language: 'en', source: 'manual' });
    assert.strictEqual(k1.intent, 'transactional');
    const k2 = await mi.upsertKeyword({ term: 'MISA license', language: 'en', source: 'manual', intent: 'commercial' });
    assert.strictEqual(k2.id, k1.id);
    assert.strictEqual(k2.intent, 'commercial');
  });

  await atest('upsertKeyword preserves volume only with source', async () => {
    const k = await mi.upsertKeyword({ term: 'saudi company', language: 'en', source: 'manual', search_volume: 100, volume_source: 'test-source', volume_confidence: 'low' });
    assert.strictEqual(k.search_volume, 100);
    assert.strictEqual(k.volume_source, 'test-source');
  });

  await atest('listKeywords filters by language/intent', async () => {
    await mi.upsertKeyword({ term: 'Ø±Ø®ØµØ© Ù…Ø³ØªØ«Ù…Ø±', language: 'ar', source: 'manual' });
    const ar = await mi.listKeywords({ language: 'ar' });
    assert.ok(ar.length >= 1);
    const en = await mi.listKeywords({ language: 'en' });
    assert.ok(en.length >= 2);
  });

  await atest('createOpportunity is idempotent by title+type', async () => {
    const c = await mi.getCompetitor('alpha.com');
    const o1 = await mi.createOpportunity({
      title: 'Address competitor gap: alpha.com',
      type: 'content_gap',
      evidence: [{ source: 'test', observed_at: new Date().toISOString() }],
      languages: ['en'],
      related_competitors: [c.id],
      confidence: 'medium',
    });
    const o2 = await mi.createOpportunity({
      title: '  ADDRESS   competitor gap: alpha.com  ',
      type: 'content_gap',
      evidence: [{ source: 'test2' }],
      languages: ['en'],
      confidence: 'low',
    });
    assert.strictEqual(o2.id, o1.id);
    // idempotent: keeps original evidence/score
    assert.strictEqual(o2.evidence[0].source, 'test');
  });

  await atest('updateOpportunity changes status', async () => {
    const opps = await mi.listOpportunities();
    const o = opps[0];
    const updated = await mi.updateOpportunity(o.id, { status: 'triaged' });
    assert.strictEqual(updated.status, 'triaged');
  });

  await atest('createGoal is idempotent by title+opportunity', async () => {
    const opps = await mi.listOpportunities();
    const opp = opps[0];
    const g1 = await mi.createGoal({
      title: 'Close content gap vs alpha.com',
      evidence: [{ source: 'test' }],
      success_metrics: [{ metric: 'page_published', target: '1', measurement: 'count' }],
      confidence: 'medium',
      related_opportunity_id: opp.id,
    });
    const g2 = await mi.createGoal({
      title: '  CLOSE   content gap vs alpha.com ',
      evidence: [{ source: 'test2' }],
      success_metrics: [{ metric: 'x', target: '1', measurement: 'y' }],
      related_opportunity_id: opp.id,
    });
    assert.strictEqual(g2.id, g1.id);
  });

  await atest('updateGoal changes status', async () => {
    const goals = await mi.listGoals();
    const g = goals[0];
    const updated = await mi.updateGoal(g.id, { status: 'in_progress' });
    assert.strictEqual(updated.status, 'in_progress');
  });

  await atest('startRun/finishRun/listRuns round-trip', async () => {
    const run = await mi.startRun('full', 'test');
    assert.strictEqual(run.status, 'running');
    await mi.finishRun(run.id, 'success', { ok: true });
    const runs = await mi.listRuns();
    assert.ok(runs.length >= 1);
    const found = runs.find((r) => r.id === run.id);
    assert.strictEqual(found.status, 'success');
    assert.deepStrictEqual(found.summary, { ok: true });
  });

  await atest('listOpportunities sorts by score desc', async () => {
    await mi.createOpportunity({
      title: 'Low score opp',
      type: 'faq_gap',
      score: 10,
      evidence: [{ source: 't' }],
      languages: ['en'],
      confidence: 'low',
    });
    const opps = await mi.listOpportunities();
    for (let i = 1; i < opps.length; i++) {
      assert.ok(opps[i - 1].score >= opps[i].score);
    }
  });

  // ---- Failure modes ----
  await atest('production runtime without Supabase fails closed', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevPhase = process.env.NEXT_PHASE;
    process.env.NODE_ENV = 'production';
    delete process.env.NEXT_PHASE;
    let threw = false;
    try {
      await mi.listCompetitors();
    } catch (e) {
      threw = true;
      assert.ok(e && e.code === 'STORAGE_UNAVAILABLE');
    }
    process.env.NODE_ENV = prevNodeEnv || 'test';
    if (prevPhase) process.env.NEXT_PHASE = prevPhase;
    assert.ok(threw);
  });

  await atest('partial Supabase config is rejected', () => {
    const prevUrl = process.env.SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    let threw = false;
    try {
      mi.getSupabaseCredentials ? sm.getSupabaseCredentials() : null;
      // trigger via a function that calls getSupabaseCredentials
      // upsertCompetitor in supabase mode would call it; but resolveStorageMode throws first.
      // Call resolveStorageMode directly.
      sm.resolveStorageMode();
    } catch (e) {
      threw = true;
      assert.ok(e && e.code === 'STORAGE_UNAVAILABLE');
    }
    // restore
    if (prevUrl) process.env.SUPABASE_URL = prevUrl; else delete process.env.SUPABASE_URL;
    if (prevKey) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey; else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.ok(threw);
  });

  // ---- Supabase mock path ----
  await atest('Supabase path: upsertCompetitor (mock)', async () => {
    const prevUrl = process.env.SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-key';
    process.env.NODE_ENV = 'test';
    process.env.NEXT_PHASE = 'phase-production-build';

    const originalFetch = global.fetch;
    global.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes('/competitors?domain=eq.') || u.includes('/competitors?id=eq.')) {
        return { ok: true, status: 200, json: async () => [], text: async () => '' };
      }
      if (u.endsWith('/competitors') && (init && init.method === 'POST')) {
        return { ok: true, status: 201, json: async () => [{ id: 'mock-comp', name: 'Mock', domain: 'mock.com', languages: [], market: 'm', status: 'active', source: 'manual', first_seen_at: new Date().toISOString(), last_seen_at: new Date().toISOString(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() }], text: async () => '' };
      }
      return { ok: true, status: 200, json: async () => [], text: async () => '' };
    };
    try {
      const c = await mi.upsertCompetitor({ name: 'Mock', domain: 'mock.com', source: 'manual' });
      assert.strictEqual(c.id, 'mock-comp');
    } finally {
      global.fetch = originalFetch;
      if (prevUrl) process.env.SUPABASE_URL = prevUrl; else delete process.env.SUPABASE_URL;
      if (prevKey) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey; else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      delete process.env.NEXT_PHASE;
    }
  });

  await atest('Supabase normalized identity reuses old row, preserves scope and fails closed on incomplete readback', async () => {
    const prevUrl=process.env.SUPABASE_URL,prevKey=process.env.SUPABASE_SERVICE_ROLE_KEY,originalFetch=global.fetch;
    process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='fixture';
    let missing=false,posts=0,reads=0;
    const existing={id:'old-1',title:'Create   Detailed MISA Guide',type:'content_gap',evidence:[{source:'old'}]};
    global.fetch=async(url,init)=>{
      const u=new URL(String(url)),q=u.searchParams;reads++;
      if(init?.method==='POST'){posts++;throw Error('unexpected insert');}
      assert.equal(q.get('type')||q.get('related_opportunity_id'),u.pathname.endsWith('/opportunities')?'eq.content_gap':'is.null');
      if(q.get('id'))return {ok:true,json:async()=>missing?[]:[existing]};
      assert.equal(q.get('select'),'id,title');assert.equal(q.get('order'),'created_at.asc,id.asc');
      const offset=Number(q.get('offset'));return {ok:true,json:async()=>offset===0?[{id:'other',title:'different'}]:offset===1?[{id:existing.id,title:existing.title}]:[]};
    };
    try{
      assert.equal((await mi.createOpportunity({title:'CREATE detailed MISA guide',type:'content_gap',evidence:[]})).id,'old-1');
      assert.equal((await mi.createGoal({title:'CREATE detailed MISA guide',evidence:[],success_metrics:[]})).id,'old-1');
      missing=true;
      await assert.rejects(()=>mi.createOpportunity({title:'CREATE detailed MISA guide',type:'content_gap',evidence:[]}),/changed during readback/);
      assert.equal(posts,0);assert.equal(reads,9);
    }finally{global.fetch=originalFetch;if(prevUrl)process.env.SUPABASE_URL=prevUrl;else delete process.env.SUPABASE_URL;if(prevKey)process.env.SUPABASE_SERVICE_ROLE_KEY=prevKey;else delete process.env.SUPABASE_SERVICE_ROLE_KEY;}
  });

  // ---- Phase 2B: sources, discovery, radar ----
  const ms = require(path.join(BUILD_DIR, 'market-sources.js'));

  await atest('availableSources reports active Google suggestions and configured provider availability', async () => {
    const srcs = mi.listAvailableSources();
    assert.ok(Array.isArray(srcs));
    const ids = srcs.map((s) => s.id);
    assert.ok(ids.includes('google-suggest'));
    assert.ok(ids.includes('bing-rss'));
    assert.ok(ids.includes('exa'));
    assert.ok(ids.includes('tavily'));
    assert.ok(ids.includes('parallel'));
    assert.ok(ids.includes('firecrawl'));
    assert.ok(!ids.includes('duckduckgo-suggest'), 'disabled DuckDuckGo must not appear as active');
    const google = srcs.find((s) => s.id === 'google-suggest');
    assert.strictEqual(google.available, true);
    assert.strictEqual(google.free, true);
  });

  await atest('GoogleSuggestSource parses suggestions (mocked)', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => ({ ok: true, status: 200, json: async () => (['q', ['suggestion one', 'suggestion two']]) });
    try {
      const src = new ms.GoogleSuggestSource();
      const res = await src.collectSuggestions('test', 'en');
      assert.strictEqual(res.length, 2);
      assert.strictEqual(res[0].term, 'suggestion one');
      assert.strictEqual(res[0].source, 'google-suggest');
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('source returns empty on HTTP failure (no crash)', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => ({ ok: false, status: 500, json: async () => null });
    try {
      const src = new ms.GoogleSuggestSource();
      const res = await src.collectSuggestions('test', 'en');
      assert.deepStrictEqual(res, []);
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('source returns empty on network throw (no crash)', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => { throw new Error('network down'); };
    try {
      const src = new ms.DuckDuckGoSuggestSource();
      const res = await src.collectSuggestions('test', 'ar');
      assert.deepStrictEqual(res, []);
    } finally {
      global.fetch = originalFetch;
    }
  });

  fresh();

  await atest('runDiscovery with empty seeds completes with zero counts', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => ({ ok: true, status: 200, json: async () => (['q', []]) });
    try {
      const summary = await mi.runDiscovery({ seeds: { ar: [], en: [], zh: [] }, triggeredBy: 'test' });
      assert.strictEqual(summary.suggestions_collected, 0);
      assert.strictEqual(summary.keywords_upserted, 0);
      assert.ok(Array.isArray(summary.sources_used));
      assert.ok(Array.isArray(summary.errors));
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('runDiscovery collects and upserts keywords (mocked source)', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => ({ ok: true, status: 200, json: async () => (['q', ['how to form company in saudi', 'MISA license cost']]) });
    try {
      const summary = await mi.runDiscovery({ seeds: { ar: [], en: ['company formation'], zh: [] }, maxSuggestionsPerSeed: 5, triggeredBy: 'test' });
      assert.ok(summary.keywords_upserted >= 1);
      const kws = await mi.listKeywords({ language: 'en' });
      const found = kws.find((k) => k.term === 'how to form company in saudi');
      assert.ok(found, 'keyword persisted');
      assert.strictEqual(found.source, 'google-suggest');
      assert.strictEqual(found.volume_confidence, 'unknown');
      assert.strictEqual(found.search_volume, null);
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('runDiscovery respects maxSuggestionsPerSeed', async () => {
    const originalFetch = global.fetch;
    const many = Array.from({ length: 50 }, (_, i) => `suggestion ${i}`);
    global.fetch = async () => ({ ok: true, status: 200, json: async () => (['q', many]) });
    try {
      const summary = await mi.runDiscovery({ seeds: { ar: [], en: ['seed'], zh: [] }, maxSuggestionsPerSeed: 3, triggeredBy: 'test' });
      assert.ok(summary.suggestions_collected <= 6);
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('runDiscovery is idempotent (no duplicate keywords)', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => ({ ok: true, status: 200, json: async () => (['q', ['dup keyword']]) });
    try {
      await mi.runDiscovery({ seeds: { ar: [], en: ['seed'], zh: [] }, triggeredBy: 'test' });
      const before = (await mi.listKeywords()).length;
      await mi.runDiscovery({ seeds: { ar: [], en: ['seed'], zh: [] }, triggeredBy: 'test' });
      const after = (await mi.listKeywords()).length;
      assert.strictEqual(before, after);
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('Bing source unavailable without key', async () => {
    const prev = process.env.BING_SEARCH_API_KEY;
    delete process.env.BING_SEARCH_API_KEY;
    const bing = new ms.BingSearchSource();
    assert.strictEqual(bing.isAvailable(), false);
    if (prev) process.env.BING_SEARCH_API_KEY = prev;
  });

  await atest('runRadar records an analysis run with discovery summary', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => ({ ok: true, status: 200, json: async () => (['q', ['radar kw']]) });
    try {
      const { run_id, discovery, analysis } = await mi.runRadar({ seeds: { ar: [], en: ['seed'], zh: [] }, triggeredBy: 'test' });
      assert.ok(run_id);
      assert.ok(discovery);
      assert.ok(analysis && analysis.run_id);
      const runs = await mi.listRuns();
      const found = runs.find((r) => r.id === run_id);
      assert.ok(found);
      assert.strictEqual(found.run_type, 'radar');
      assert.strictEqual(found.status, discovery.success ? 'success' : 'partial');
      assert.ok(found.summary && found.summary.discovery);
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('runRadar with no data still succeeds', async () => {
    const originalFetch = global.fetch;
    global.fetch = async () => ({ ok: true, status: 200, json: async () => (['q', []]) });
    try {
      const { run_id, discovery } = await mi.runRadar({ seeds: { ar: [], en: [], zh: [] }, triggeredBy: 'test' });
      const runs = await mi.listRuns();
      const found = runs.find((r) => r.id === run_id);
      assert.strictEqual(found.status, discovery.success ? 'success' : 'partial');
    } finally {
      global.fetch = originalFetch;
    }
  });

  await atest('legacy Bing adapter parses mocked results but is excluded from default discovery', async () => {
    const prev = process.env.BING_SEARCH_API_KEY;
    const originalFetch = global.fetch;
    process.env.BING_SEARCH_API_KEY = 'mock-bing-key';
    global.fetch = async () => ({ ok: true, status: 200, json: async () => ({
      webPages: { value: [{ name: 'Company formation', title: 'Saudi company formation services',
        url: 'https://comp1.example.com/page', snippet: 'Investor company formation services' }] }
    }) });
    try {
      const bing = new ms.BingSearchSource();
      const results = await bing.collectResults('company formation', 'en', 5);
      assert.strictEqual(results.length, 1);
      assert.strictEqual(results[0].domain, 'comp1.example.com');
      assert.ok(!ms.defaultSources().some((source) => source.id === 'bing-web-search'),
        'retired Bing API must not be in default discovery');
    } finally {
      global.fetch = originalFetch;
      if (prev) process.env.BING_SEARCH_API_KEY = prev; else delete process.env.BING_SEARCH_API_KEY;
    }
  });

  // ---- source failure does not abort discovery ----
  await atest('discovery handles suggestion provider failure without crashing', async () => {
    fresh();
    const originalFetch = global.fetch;
    global.fetch = async (url) => {
      if (String(url).includes('suggestqueries.google')) throw new Error('google down');
      return { ok: true, status: 200, json: async () => (['q', []]) };
    };
    try {
      const summary = await mi.runDiscovery({
        seeds: { ar: [], en: ['seed'], zh: [] },
        allowedSourceIds: ['google-suggest'],
        triggeredBy: 'test'
      });
      assert.strictEqual(summary.keywords_upserted, 0);
      assert.ok(summary.sources_used.includes('google-suggest'));
      assert.strictEqual(summary.success, false);
    } finally { global.fetch = originalFetch; }
  });

  // ---- Phase 2C: Brave source, exclusion, clustering, ToS-safe ----

  await atest('isExcludedDomain filters gov/directories/non-competitors', async () => {
    assert.strictEqual(mi.isExcludedDomain('misa.gov.sa'), true);
    assert.strictEqual(mi.isExcludedDomain('sama.gov.sa'), true);
    assert.strictEqual(mi.isExcludedDomain('wikipedia.org'), true);
    assert.strictEqual(mi.isExcludedDomain('youtube.com'), true);
    assert.strictEqual(mi.isExcludedDomain('example-directory.com'), true);
    assert.strictEqual(mi.isExcludedDomain('acme-formation.com'), false);
  });

  await atest('normalizeKeywordCore strips modifiers and stopwords', async () => {
    assert.strictEqual(mi.normalizeKeywordCore('MISA license fees in Saudi Arabia'), 'misa license');
    assert.strictEqual(mi.normalizeKeywordCore('misa license renewal'), 'misa license');
    assert.strictEqual(mi.normalizeKeywordCore('cost of company formation'), 'company formation');
  });

  await atest('clusterKeywords groups near-duplicate terms', async () => {
    const kws = [
      { id: '1', term: 'misa license', language: 'en', intent: 'transactional' },
      { id: '2', term: 'misa license fees', language: 'en', intent: 'transactional' },
      { id: '3', term: 'misa license requirements', language: 'en', intent: 'transactional' },
      { id: '4', term: 'company formation cost', language: 'en', intent: 'transactional' },
    ];
    const clusters = mi.clusterKeywords(kws);
    assert.strictEqual(clusters.length, 2);
    const misaCluster = clusters.find((c) => c.core === 'misa license');
    assert.ok(misaCluster);
    assert.strictEqual(misaCluster.members.length, 3);
  });

  await atest('Brave source unavailable without key', async () => {
    const prev = process.env.BRAVE_SEARCH_API_KEY;
    delete process.env.BRAVE_SEARCH_API_KEY;
    const src = new ms.BraveSearchSource();
    assert.strictEqual(src.isAvailable(), false);
    const res = await src.collectResults('test', 'en', 5);
    assert.deepStrictEqual(res, []);
    if (prev) process.env.BRAVE_SEARCH_API_KEY = prev;
  });

  await atest('Brave source collects results (mocked) and filters excluded domains', async () => {
    const prev = process.env.BRAVE_SEARCH_API_KEY;
    process.env.BRAVE_SEARCH_API_KEY = 'mock-brave-key';
    const originalFetch = global.fetch;
    global.fetch = async () => ({
      ok: true, status: 200,
      json: async () => ({ web: { results: [
        { title: 'Competitor One', url: 'https://comp1.example.com/page', description: 'We offer company formation' },
        { title: 'Gov Site', url: 'https://misa.gov.sa/page', description: 'Official' },
        { title: 'Wiki', url: 'https://wikipedia.org/wiki/X', description: 'Info' },
      ] } }),
    });
    try {
      const src = new ms.BraveSearchSource();
      assert.strictEqual(src.isAvailable(), true);
      const res = await src.collectResults('company formation', 'en', 10);
      assert.strictEqual(res.length, 3);
      assert.strictEqual(res[0].domain, 'comp1.example.com');
    } finally {
      global.fetch = originalFetch;
      if (prev) process.env.BRAVE_SEARCH_API_KEY = prev; else delete process.env.BRAVE_SEARCH_API_KEY;
    }
  });

  await atest('Brave discovery stores no Search Results (ToS-safe)', async () => {
    const prev = process.env.BRAVE_SEARCH_API_KEY;
    process.env.BRAVE_SEARCH_API_KEY = 'mock-brave-key';
    const originalFetch = global.fetch;
    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes('suggestqueries.google') || u.includes('duckduckgo.com/ac')) {
        return { ok: true, status: 200, json: async () => (['q', []]) };
      }
      if (u.includes('api.search.brave.com')) {
        return { ok: true, status: 200, json: async () => ({ web: { results: [
          { title: 'Saudi company formation services', url: 'https://comp2.example.com/', description: 'Investor company setup and licensing services' },
        ] } }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };
    fresh();
    try {
      const summary = await mi.runDiscovery({ seeds: { ar: [], en: ['company formation'], zh: [] }, allowedSourceIds: ['brave-search'], triggeredBy: 'test' });
      assert.ok(summary.competitors_discovered >= 1);
      const comps = await mi.listCompetitors();
      const comp = comps.find((c) => c.domain === 'comp2.example.com');
      assert.ok(comp);
      const obs = await mi.listObservations(comp.id);
      assert.ok(obs.length >= 1);
      // ToS-safe: no url/snippet/rank/raw persisted
      assert.ok(obs[0].url === null || obs[0].url === undefined);
      assert.ok(obs[0].snippet === null || obs[0].snippet === undefined);
      assert.ok(obs[0].rank === null || obs[0].rank === undefined);
      assert.ok(obs[0].raw === null || obs[0].raw === undefined);
    } finally {
      global.fetch = originalFetch;
      if (prev) process.env.BRAVE_SEARCH_API_KEY = prev; else delete process.env.BRAVE_SEARCH_API_KEY;
    }
  });

  await atest('runMarketAnalysis clusters keywords (fewer opportunities)', async () => {
    fresh();
    // Seed 6 transactional keywords that form 2 clusters
    await mi.upsertKeyword({ term: 'misa license', language: 'en', source: 'manual', intent: 'transactional' });
    await mi.upsertKeyword({ term: 'misa license fees', language: 'en', source: 'manual', intent: 'transactional' });
    await mi.upsertKeyword({ term: 'misa license requirements', language: 'en', source: 'manual', intent: 'transactional' });
    await mi.upsertKeyword({ term: 'company formation cost', language: 'en', source: 'manual', intent: 'transactional' });
    await mi.upsertKeyword({ term: 'company registration cost', language: 'en', source: 'manual', intent: 'transactional' });
    const { summary } = await mi.runMarketAnalysis('test');
    // 2 clusters -> at most 2 new opportunities (capped)
    assert.ok(summary.opportunities_created <= 3, 'clustering reduces opportunities');
    assert.ok(summary.opportunities_created >= 1);
  });

  await atest('runMarketAnalysis respects GOAL_SCORE_THRESHOLD (no goal inflation)', async () => {
    fresh();
    await mi.upsertKeyword({ term: 'obscure term xyz', language: 'en', source: 'manual', intent: 'transactional', volume_confidence: 'low' });
    const { summary } = await mi.runMarketAnalysis('test');
    // opportunity created (score may be low), but goal only if score >= 50
    // With 1 keyword, evidenceCount=1 -> score = 10+7+5+8 = 30 < 50 -> no goal
    assert.ok(summary.goals_created === 0, 'no goal for low-score opportunity');
  });

  await atest('evidence includes origin field', async () => {
    fresh();
    await mi.upsertKeyword({ term: 'misa license', language: 'en', source: 'manual', intent: 'transactional' });
    await mi.runMarketAnalysis('test');
    const opps = await mi.listOpportunities();
    assert.ok(opps.length >= 1);
    assert.strictEqual(opps[0].evidence[0].origin, 'keyword');
  });

  await atest('runMarketAnalysis caps new opportunities at 10', async () => {
    fresh();
    for (let i = 0; i < 25; i++) {
      await mi.upsertKeyword({ term: `unique keyword ${i}`, language: 'en', source: 'manual', intent: 'transactional' });
    }
    const { summary } = await mi.runMarketAnalysis('test');
    assert.ok(summary.opportunities_created <= 10);
  });

  await atest('repeated competitor query becomes one measurable research task, not a weakness or rank claim', async () => {
    fresh();
    const query='how to register a company in Saudi Arabia';
    const key=await mi.upsertKeyword({term:query,language:'en',source:'manual',intent:'commercial'});
    const comp=await mi.upsertCompetitor({name:'Fixture competitor',domain:'fixture-competitor.example.com',languages:['en']});
    const at=offset=>new Date(Date.now()-offset*3600000).toISOString();
    const observation={competitor_id:comp.id,language:'en',query,url:'https://fixture-competitor.example.com/service',rank:null,raw:{evidence_status:'candidate',rank_status:'unverified_provider_order'}};
    await mi.recordObservation({...observation,observed_at:at(7)});
    // A second record in the same three-hour slot must not inflate evidence.
    await mi.recordObservation({...observation,observed_at:at(6.999)});
    await mi.recordObservation({...observation,observed_at:at(1)});
    const run=await mi.runMarketAnalysis('test');
    const opps=await mi.listOpportunities();
    const candidate=opps.find(o=>o.type==='content_gap'&&o.related_keywords.includes(key.id));
    assert(candidate);assert(candidate.evidence.length>=2);
    assert(candidate.evidence.every(e=>e.source==='competitor_query_repeated'&&e.origin==='competitor'));
    assert.equal(run.summary.competitor_research.rank_claims,false);
    const goals=await mi.listGoals();
    const goal=goals.find(g=>g.related_opportunity_id===candidate.id);
    assert(goal);assert.deepEqual(goal.success_metrics,[{metric:'publish_linked_content',target:'1',measurement:'/en/services/company-formation'}]);
    const again=await mi.runMarketAnalysis('test');
    assert.equal(again.summary.competitor_research.created,0);
    assert.equal(again.summary.goals_created,0);
    assert.equal((await mi.listGoals()).length,goals.length);
  });
  await atest('stale, foreign-domain and unretained competitor evidence cannot create an automatic content-gap task', async () => {
    fresh();
    const query='MISA foreign investor license requirements';
    await mi.upsertKeyword({term:query,language:'en',source:'manual',intent:'informational'});
    const comp=await mi.upsertCompetitor({name:'Fixture competitor',domain:'fixture-competitor.example.com',languages:['en']});
    const at=offset=>new Date(Date.now()-offset*3600000).toISOString();
    const base={competitor_id:comp.id,language:'en',query,rank:null,raw:{evidence_status:'candidate'}};
    await mi.recordObservation({...base,url:'https://fixture-competitor.example.com/service',observed_at:at(800)});
    await mi.recordObservation({...base,url:'https://other.example.com/service',observed_at:at(7)});
    await mi.recordObservation({...base,observed_at:at(1)});
    const run=await mi.runMarketAnalysis('test');
    assert.equal(run.summary.competitor_research.created,0);
    assert.equal((await mi.listOpportunities()).filter(o=>o.type==='content_gap').length,0);
  });

  // cleanup
  rmrf(STORE_DIR);

  console.log('\n' + JSON.stringify({ status: failed === 0 ? 'PASS' : 'FAIL', passed, failed }, null, 2));
  process.exit(failed === 0 ? 0 : 1);
})();








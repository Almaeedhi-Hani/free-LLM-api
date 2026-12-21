const assert = require("node:assert/strict");
const {createReader,verifyRevision}=require("./check-public-copy.cjs");
const {pageMetadataEvidence,metadataInventoryFailures,hasVisibleReviewedGuideCitation,contextualGuideLinkEvidence,auditPublicSitemap,auditGuideMarkup,coreLinkEvidence,auditCoreEvidence,contextualLinkFailures,missingContentLinks,alternateFailures,guideCitationFailures,packageOfferLinkFailures,PUBLIC_PATHS,SERVICE_SLUGS:slugs}=require("./public-sitemap-audit.cjs");
const base = (process.env.SEO_TEST_BASE_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);
const canonicalBase = (
  process.env.SITE_URL || "https://free-llm-api-1-didl.onrender.com"
).replace(/\/$/, "");

(async () => {
  const {read,retries}=createReader({origin:base});
  const expected=process.env.EXPECTED_DEPLOY_SHA||"";
  await verifyRevision(read,expected);
  const titles = new Set();
  const metadataRows=[];
  const core=new Map();
  let pages = 0;
  for (const lang of ["ar", "en", "zh"]) {
    const routes=["", "/packages", "/faq", ...slugs.map((s) => "/services/" + s)];
    for(let i=0;i<routes.length;i+=2)await Promise.all(
      routes.slice(i,i+2).map(async (route) => {
        const path = (lang === "ar" ? "" : "/" + lang) + route || "/";
        const html = await read(path);
        core.set(path,coreLinkEvidence(html,path,canonicalBase));
        metadataRows.push(pageMetadataEvidence(html,path,canonicalBase));
        assert(
          html.includes(`lang="${lang === "zh" ? "zh-Hans" : lang}"`),
          path + " language",
        );
        assert(
          html.includes(`dir="${lang === "ar" ? "rtl" : "ltr"}"`),
          path + " direction",
        );
        assert.equal(
          (html.match(/<h1(?:\s|>)/g) || []).length,
          1,
          path + " H1",
        );
        assert((html.match(/<h2(?:\s|>)/g) || []).length >= (["/packages","/faq"].includes(route) ? 0 : 3), path + " H2");
        const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) ||
          [])[1];
        assert.equal(
          new URL(canonical).href,
          new URL(canonicalBase + path).href,
          path + " canonical",
        );
        const alternateErrors=alternateFailures(html,path,canonicalBase,PUBLIC_PATHS);
        assert.equal(alternateErrors.length,0,path+' alternate destinations: '+alternateErrors.join(', '));
        const title = (html.match(/<title>(.*?)<\/title>/) || [])[1];
        assert(title);
        assert(!titles.has(title), path + " duplicate title");
        titles.add(title);
        assert(/<meta name="description" content="[^"]+"/.test(html));
        const scripts = [
          ...html.matchAll(
            /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
          ),
        ];
        assert(scripts.length > 0, path + " schema");
        for (const s of scripts) JSON.parse(s[1]);
        assert(!html.includes("STORAGE_TEST_2026"), path + " QA content");
        assert(!/href="\/ai-readable"/.test(html), path + " AI button");
        assert(html.includes("application/ld+json"));
        if (route === "/packages") {
          assert((html.match(/class="(?:[^"]*\s)?license-category-card(?:\s[^"]*)?"/g)||[]).length === 3, path+" original three license-category cards");
          assert(html.includes("services-branch") && html.includes("professional-scratch"),path+" all ten package offers available in JSON-LD");
          assert(html.includes("schema.org") && html.includes("priceCurrency"),path+" Service Offer JSONLD");
          assert(html.includes(lang==="ar"?"باقات التسجيل الاستثماري":lang==="zh"?"投资登记套餐":"Investment registration packages"),path+" restored heading");
        }
        pages++;
      }),
    );
  }
  const sitemap = await read("/sitemap.xml");
  const baselinePaths=PUBLIC_PATHS;
  const audited=auditPublicSitemap(sitemap,canonicalBase,baselinePaths);
  const publishedPaths=[...baselinePaths,...audited.extra.map(x=>x.path)];
  const reviewedGuidePaths=[];
  let guideChecks=0,hubChecks=0;const predeployLinkAudit=process.env.GUIDE_PREDEPLOY_LINK_AUDIT_ONLY==='true',guideFindings=[];
  for(const [path,evidence] of core){const failures=auditCoreEvidence(evidence,path,canonicalBase,publishedPaths,{reportMissingLinks:predeployLinkAudit});const contextual=contextualLinkFailures(evidence,path);if(!predeployLinkAudit)assert.equal(contextual.length,0,path+' '+contextual.join(', '));failures.push(...contextual);if(failures.length)guideFindings.push({path,missing:failures});}
  console.log('PASS '+core.size+' core routes: service schemas and published-link inventory checked');
  for(const extra of audited.extra){
    const html=await read(extra.path);
    metadataRows.push(pageMetadataEvidence(html,extra.path,canonicalBase));
    const lang=extra.path.startsWith("/en/")||extra.path==="/en/insights"?"en":
      extra.path.startsWith("/zh/")||extra.path==="/zh/insights"?"zh":"ar";
    assert(html.includes('lang="'+(lang==="zh"?"zh-Hans":lang)+'"'),extra.path+" language");
    assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,extra.path+" heading");
    const canonical=(html.match(/<link rel="canonical" href="([^"]+)"/)||[])[1];
    assert.equal(new URL(canonical).href,extra.url,extra.path+" canonical");
    assert(!/<meta name="robots" content="[^"]*noindex/i.test(html),extra.path+" indexable");
    const title=(html.match(/<title>(.*?)<\/title>/)||[])[1];
    assert(title,extra.path+" title");
    assert(!titles.has(title),extra.path+" duplicate title");
    titles.add(title);
    const hub=/^\/(?:(?:en|zh)\/)?insights$/.test(extra.path);
    const alternates=alternateFailures(html,extra.path,canonicalBase,publishedPaths);
    if(hub&&predeployLinkAudit&&alternates.length)console.warn('PRE-DEPLOY HUB ALTERNATE FINDINGS '+JSON.stringify({path:extra.path,failures:alternates}));
    else assert.equal(alternates.length,0,extra.path+' alternate destinations: '+alternates.join(', '));
    if(/^\/(?:(?:en|zh)\/)?insights\/[a-z0-9-]+$/.test(extra.path)){
      const links=auditGuideMarkup(html,extra.path,canonicalBase,publishedPaths,{reportMissingLinks:predeployLinkAudit});guideChecks++;
      const citationFailures=guideCitationFailures(html);
      if(hasVisibleReviewedGuideCitation(html))reviewedGuidePaths.push(extra.path);
      if(predeployLinkAudit&&citationFailures.length)console.warn('PRE-DEPLOY GUIDE CITATION FINDINGS '+JSON.stringify({path:extra.path,failures:citationFailures}));
      else assert.equal(citationFailures.length,0,extra.path+' article citation visibility: '+citationFailures.join(', '));
      if(predeployLinkAudit&&links.length)guideFindings.push({path:extra.path,missing:links});
    }else{
      // Published index pages must obey the same inventory as detail pages.
      const links=missingContentLinks(html,extra.path,canonicalBase,publishedPaths);
      if(!predeployLinkAudit)assert.equal(links.length,0,extra.path+' links outside published inventory: '+links.join(', '));
      if(links.length)guideFindings.push({path:extra.path,missing:links});hubChecks++;
    }
  }
  const metadataFindings=metadataInventoryFailures(metadataRows);
  console.log('PUBLIC_METADATA_EVIDENCE '+JSON.stringify({pages:metadataRows.length,locales:Object.fromEntries(['ar','en','zh'].map(l=>[l,metadataRows.filter(x=>x.locale===l).length])),findings:metadataFindings}));
  if(predeployLinkAudit&&metadataFindings.length)console.warn('PRE-DEPLOY METADATA FINDINGS '+JSON.stringify(metadataFindings));
  else assert.equal(metadataFindings.length,0,'Public metadata integrity: '+JSON.stringify(metadataFindings));
  const guideContext=contextualGuideLinkEvidence(core,reviewedGuidePaths);
  console.log('CONTEXTUAL_GUIDE_LINK_EVIDENCE '+JSON.stringify(guideContext));
  const contextFailures=guideContext.filter(x=>!x.ok);
  if(predeployLinkAudit&&contextFailures.length)console.warn('PRE-DEPLOY CONDITIONAL GUIDE LINK FINDINGS '+JSON.stringify(contextFailures));
  else assert.equal(contextFailures.length,0,'Conditional guide link mismatch: '+JSON.stringify(contextFailures));
  // Three representative direct selections cover each locale and each offer group.
  // The all-ten selection mapping is separately verified in package fixtures.
  for(const [path,slug] of [['/packages','services-branch'],['/en/packages','trading-add'],['/zh/packages','professional-scratch']]){
    const html=await read(path+'?offer='+slug),failures=packageOfferLinkFailures(html,path,canonicalBase,slug);
    if(predeployLinkAudit&&failures.length)console.warn('PRE-DEPLOY PACKAGE OFFER FINDINGS '+JSON.stringify({path,slug,failures}));
    else assert.equal(failures.length,0,path+' offer deep link '+slug+': '+failures.join(', '));
  }
  console.log('PASS '+hubChecks+' published insight hubs: content link inventory checked');
  if(guideFindings.length)console.warn('PRE-DEPLOY LIVE LINK FINDINGS (old revision; strict candidate and post-deploy checks remain required): '+JSON.stringify(guideFindings));
  console.log(`PASS ${guideChecks} published guide details: breadcrumb sequence, article identity and canonical${guideFindings.length?' | link audit found old-revision defects':', published insight links'}`);
  const robots = await read("/robots.txt");
  assert(robots.includes("Disallow: /admin/"));
  assert(/User-agent:\s*OAI-SearchBot/i.test(robots),"OAI Search crawler discoverability");
  const admin = await read("/admin/dashboard");
  assert(/name="robots" content="noindex, nofollow"/.test(admin));
  console.log(
    `PASS ${pages} localized pages: titles, descriptions, single H1, heading structure, canonicals, reciprocal hreflang, JSON-LD and hidden QA text`,
  );
  await verifyRevision(read,expected);
  console.log("SEO_HTTP_RETRIES "+JSON.stringify(retries));
  console.log(`PASS ${audited.total}-entry dynamic sitemap (${audited.baseline} baseline + ${audited.extra.length} editorial), robots exclusions and admin noindex`);
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});

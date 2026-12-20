"use strict";
const assert=require("node:assert/strict");
const {LANGS,chooseResearchEvidence,selectLocaleEvidence,promptForLocale,promptForDirectLocale}=require("./geo-opencode-planner.cjs");
const evidence=[
{id:"a1",type:"keyword_suggestion",source:"google-suggest",language:"ar",name:"خدمات تأسيس الشركات"},
{id:"a2",type:"competitor_candidate",source:"exa",language:"ar",name:"خدمات الأعمال"},
{id:"e1",type:"keyword_suggestion",source:"google-suggest",language:"en",name:"company formation Saudi Arabia"},
{id:"e2",type:"observation",source:"tavily",language:"en",name:"regulatory overview"},
{id:"z1",type:"keyword_suggestion",source:"google-suggest",language:"zh",name:"沙特公司注册"},
{id:"z2",type:"competitor_candidate",source:"parallel",language:"zh",name:"沙特投资"},
];
const gathered=chooseResearchEvidence([...evidence,...evidence],6);
assert.equal(gathered.length,6,"avoid duplicate gathered evidence");
for(const lang of LANGS){
 const batch=selectLocaleEvidence(gathered,lang,4);
 assert.equal(batch[0].language,lang,"prioritize own language research");
 const prompt=promptForLocale(lang,batch);
 for(const key of ["ACTUAL SITE CONTENT TREE","topic_node_id","primary_keyword","h1_suggestion","sections","h2","h3","internal_links","schema_suggestions","human","planned"])assert(prompt.toLowerCase().includes(key.toLowerCase()),key);
 assert(prompt.includes("company-formation"),"must address real live site routes");
}
// Regression for a genuine scheduled failure: a short Chinese FAQ question
// was rejected as question_too_short and its repair hit quota_reached.
// Keep the server quality limits untouched and spend no diagnostic model calls.
const directZh=JSON.parse(promptForDirectLocale("zh",evidence.slice(0,2)));
assert(directZh.instructions.some(line=>line.includes("ZH FAQ QUESTION FINAL CHECK")&&
  line.includes("15 Han ideographs")&&line.includes("drafts:[]")),
  "Chinese prompts must prioritize sufficiently substantive questions or omit them");
const zhRepair=JSON.parse(promptForDirectLocale("zh",evidence.slice(0,2),
  {drafts:[{index:0,reason:"question_too_short"}]}));
assert.deepEqual(zhRepair.validation_errors.drafts,[{index:0,reason:"question_too_short"}]);
assert(zhRepair.instructions.some(line=>line.includes("ZH FAQ QUESTION FINAL CHECK")),
  "same Chinese question guard must apply during the single allowed repair");
const directEn=JSON.parse(promptForDirectLocale("en",evidence.slice(0,2)));
assert(!directEn.instructions.some(line=>line.includes("ZH FAQ QUESTION FINAL CHECK")));
// Regression for production run #45149050032: guide/comparison slug mismatch
// must be prevented in the model brief, not silently rewritten or accepted.
for(const locale of LANGS){
 const source=JSON.parse(promptForDirectLocale(locale,evidence.slice(0,2)));
 assert.deepEqual(source.service_target_contract.allowed_values,['company-formation','misa-license','corporate-banking','contract-drafting','premium-residency','investment-funds']);
 assert(source.service_target_contract.topic_nodes.some(n=>n.target==='misa-license'&&n.topic_node_id==='misa-registration'));
 assert(source.instructions.some(line=>line.includes('SERVICE TARGET FINAL CHECK')));
 const rule=source.instructions.find(line=>line.includes('GUIDE/COMPARISON SLUG FINAL CHECK'));
 assert(rule,'guide/comparison slug contract must be present for '+locale);
 for(const required of ['target and slug','exactly equal','1..90','ASCII lowercase','OMIT']){
  assert(rule.includes(required),'missing slug guard '+required+' for '+locale);
 }
 const repair=JSON.parse(promptForDirectLocale(locale,evidence.slice(0,2),
  {editorial_actions:[{index:0,reason:'invalid_guide_slug'}]}));
 assert(repair.instructions.some(line=>line.includes('GUIDE/COMPARISON SLUG FINAL CHECK')),
  'single allowed repair must retain slug guard for '+locale);
}
const draining=JSON.parse(promptForDirectLocale('en',evidence.slice(0,2),undefined,true,true));
assert(draining.instructions.some(s=>s.includes('Verified net backlog growth')&&s.includes('do not create new goals or FAQ drafts')));
assert(!directEn.instructions.some(s=>s.includes('Verified net backlog growth')));
assert.throws(()=>promptForLocale("fr",evidence),/Unsupported/);
assert.throws(()=>promptForLocale("ar",[]),/Evidence must/);
const worker=require("node:fs").readFileSync("scripts/opencode-geo-analysis.js","utf8");
assert(worker.includes('selectLocaleEvidence('),"each language gets distinct research context");
assert(worker.includes('promptForLocale('),"OpenCode must receive site-tree-informed briefs");
assert(!worker.includes('evidenceItems.slice(0, 8)'),"first eight evidence anti-pattern removed");
console.log("PASS bounded trilingual OpenCode research plus parent-child topic schema and evidence-aware publishing strategy");

// The visitor-copy rule must reach every locale and the validation repair lane.
for (const locale of LANGS) {
  const normal = JSON.parse(promptForDirectLocale(locale,evidence.slice(0,2)));
  const repaired = JSON.parse(promptForDirectLocale(locale,evidence.slice(0,2),{drafts:[{index:0,reason:'quality'}]}));
  const rule = normal.instructions.find(line=>line.startsWith('Consultation-first visitor copy:'));
  assert(rule && rule.includes('optional case-specific help') && rule.includes('evidenced service scope'));
  assert(rule.includes('Never imply our service is required or guarantee'));
  assert(repaired.instructions.includes(rule));
  assert(promptForLocale(locale,evidence.slice(0,2)).includes(rule));
  assert(JSON.stringify(normal).length<=15500);
}

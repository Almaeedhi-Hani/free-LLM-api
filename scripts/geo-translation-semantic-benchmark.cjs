#!/usr/bin/env node
'use strict';
// Offline, advisory benchmark for #479. Run: node scripts/geo-translation-semantic-benchmark.cjs
// Curated labels are fixture ground truth, not an automated semantic reviewer.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/geo-content-translations.ts'), 'utf8');
const start = source.indexOf('const digits=');
const end = source.indexOf('function proposalFields(', start);
assert(start >= 0 && end > start, 'extract actual translation field validator');
const productionValidator = source.slice(start, end)
  .replace('(s:string)', '(s)')
  .replace('(a:string,b:string)', '(a,b)')
  .replace('(s:string,lang:EditorialLocale)', '(s,lang)')
  .replace('(job:Job,p:unknown):string|null', '(job,p)')
  .replace('(p as {fields?:unknown}).fields', 'p.fields');
const validate = vm.runInNewContext(productionValidator + '\ntranslationFieldsIssue');
const rows = [
  { target: 'en', source: 'أرسل النسخة بعد التحقق، إلا إذا كانت قديمة.', faithful: 'Once verified, send the copy unless it is outdated.', omitted: 'Once verified, send the copy.' },
  { target: 'zh', source: 'Send the copy after verification unless it is obsolete.', faithful: '核验后发送副本；如果副本已过时，则不要发送。', omitted: '核验后发送副本。' },
  { target: 'ar', source: '核验后发送副本，但如果副本已过时则不要发送。', faithful: 'بعد التحقق أرسل النسخة، لكن لا ترسلها إذا كانت قديمة.', omitted: 'بعد التحقق أرسل النسخة.' },
];
const results = rows.map(row => {
  assert(row.omitted.length < row.faithful.length, 'fixture must remove an exception');
  const job = { locale: row.target, source: { fields: [row.source] } };
  const faithful = validate(job, { fields: [row.faithful] });
  const omission = validate(job, { fields: [row.omitted] });
  const malformed = validate(job, { fields: [] });
  const numeric = validate({ locale: row.target, source: { fields: [row.source + ' 12'] } }, { fields: [row.faithful + ' 21'] });
  assert.equal(faithful, null, row.target + ' faithful control');
  assert.equal(malformed, 'translation_fields_invalid', row.target + ' malformed control');
  assert.equal(numeric, 'translation_numeric_mismatch', row.target + ' numeric control');
  return { locale: row.target, faithfulAccepted: !faithful, omissionAccepted: !omission, omissionResult: omission, malformed, numeric };
});
console.log(JSON.stringify({
  advisory: true,
  scope: 'translationFieldsIssue only; not publication, actual model quality, or acceptance evidence',
  count: results.length,
  omissionsAccepted: results.filter(row => row.omissionAccepted).length,
  malformedControlsRejected: results.filter(row => row.malformed).length,
  numericControlsRejected: results.filter(row => row.numeric).length,
  results,
}, null, 2));

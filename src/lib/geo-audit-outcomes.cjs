'use strict';
// Only confirmed read-back outcomes, not a model's self-rating. An accepted
// no-issue verdict does NOT establish independent factual verification.
const kinds=Object.freeze(['model_no_issue','saved_repair','model_uncertain','source_unavailable','no_verdict','rewrite_not_saved']);
const locales=['ar','en','zh'];
function classify({status,verdict}){
 if(status==='source_unavailable')return 'source_unavailable';
 if(status==='repaired'&&verdict==='rewrite')return 'saved_repair';
 if(status==='no_issue_found'&&verdict==='no_issue_found')return 'model_no_issue';
 if(status==='uncertain'){
  if(verdict==='uncertain')return 'model_uncertain';
  if(verdict==='rewrite')return 'rewrite_not_saved';
  if(verdict==null)return 'no_verdict';
 }
 return null;
}
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const empty=()=>Object.fromEntries(kinds.map(k=>[k,0]));
function summarizeAudit({records,selected,reviewed,requests,searchRequests,confirmed}){
 if(confirmed!==true||!nat(selected)||selected>4||!nat(reviewed)||reviewed>selected||!nat(requests)||requests>4||!nat(searchRequests)||!Array.isArray(records)||records.length!==selected)return null;
 const counts=empty(),by_locale=Object.fromEntries(locales.map(l=>[l,empty()]));
 for(const r of records){
  if(!locales.includes(r?.locale))return null;
  const k=classify(r);if(!k)return null;
  counts[k]++;by_locale[r.locale][k]++;
 }
 const verdicts=counts.model_no_issue+counts.saved_repair+counts.model_uncertain+counts.rewrite_not_saved;
 if(verdicts!==reviewed||(!requests&&verdicts))return null;
 return {version:1,confirmed:true,selected,reviewed,requests,search_requests:searchRequests,counts,by_locale,independent_verification:false};
}
module.exports={kinds,classify,summarizeAudit};

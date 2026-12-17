'use strict';
// Rank validated translation slots per paid inference call. Use the same
// bounded 24h history, never infer quotas from performance or bypass guards.
// A weakly measured provider remains a fallback, not a permanent ban.
function measured(h){
 return !!h&&Number.isSafeInteger(h.attempted)&&h.attempted>=2&&h.attempted<=128&&Number.isSafeInteger(h.slots)&&h.slots>=3&&h.slots<=h.attempted*3&&Number.isSafeInteger(h.usefulSlots)&&h.usefulSlots>=0&&h.usefulSlots<=h.slots&&Number.isFinite(h.latencyMs)&&h.latencyMs>=0&&h.latencyMs<=85000;
}
function translationOrder(preferred,history){
 const ids=[...new Set(preferred)],ready=ids.filter(id=>measured(history?.[id]));
 if(!ready.length)return ids;
 const good=ready.filter(id=>history[id].usefulSlots>0);
 // When no provider has demonstrated useful output, retain normal fallback.
 if(!good.length)return ids;
 const score=id=>{const h=history[id];return (h.usefulSlots+1)/(h.attempted+2)*(0.75+0.25/(1+h.latencyMs/15000));};
 const ranked=good.sort((a,b)=>score(b)-score(a)||ids.indexOf(a)-ids.indexOf(b));
 return [...ranked,...ids.filter(id=>!ready.includes(id)),...ready.filter(id=>!ranked.includes(id))];
}

const exactServiceTitle=value=>typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase():'';
function hasServiceTranslationTitleCollision(rows,candidate){
 if(candidate.kind!=='service'||!candidate.lang||!candidate.target)return false;
 const title=exactServiceTitle(candidate.title);
 return Boolean(title)&&rows.some(row=>row.kind==='service'&&row.lang===candidate.lang&&row.target===candidate.target&&
  (row.status==='pending'||row.status==='approved')&&exactServiceTitle(row.title)===title);
}
// Only exact, same-route service copy. Keep the title out of the identity so
// renamed duplicates cannot become new active proposals.
const serviceCopyKey=e=>e.kind==='service'&&e.lang&&e.target&&e.summary&&e.body?
 JSON.stringify([e.lang,e.target,e.related_service??null,e.summary,e.body,
  (e.sections||[]).map(s=>[s.h2,s.body,(s.subsections||[]).map(h=>[h.h3,h.body])])]):null;
const sourceUrls=e=>[...(e.verified_sources||[]),...(e.cited_sources||[]),...(e.evidence_refs||[]).map(r=>r.url)].filter(x=>typeof x==='string'&&x);
function serviceTranslationCopyIssue(rows,candidate){
 const key=serviceCopyKey(candidate);
 if(!key)return null;
 const peers=rows.filter(e=>(e.status==='pending'||e.status==='approved')&&serviceCopyKey(e)===key);
 if(!peers.length)return null;
 const known=new Set(peers.flatMap(sourceUrls));
 // Never mutate the peer: carry a distinct signal for normal source review.
 return sourceUrls(candidate).some(url=>!known.has(url))?
  'translation_service_copy_source_review':'translation_duplicate_service_copy';
}
module.exports={translationOrder,measured,hasServiceTranslationTitleCollision,serviceTranslationCopyIssue};

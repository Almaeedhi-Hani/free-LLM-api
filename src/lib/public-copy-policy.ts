import patterns from '../data/public-copy-policy.json';
const rules=patterns.map(p=>new RegExp(p,'i'));
export function hasPublicCopyNotice(value:unknown):boolean{
 if(typeof value!=='string')return false;
 const normalized=value.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/\s+/g,' ');
 return rules.some(r=>r.test(normalized));
}
export function hasEditorialPublicCopyNotice(e:{title:string;summary:string;body:string;sections?:Array<{h2:string;body:string;subsections?:Array<{h3:string;body:string}>}>;internal_links?:Array<{anchor:string}>}):boolean{
 return [e.title,e.summary,e.body,...(e.sections||[]).flatMap(s=>[s.h2,s.body,...(s.subsections||[]).flatMap(h=>[h.h3,h.body])]),...(e.internal_links||[]).map(l=>l.anchor)].some(hasPublicCopyNotice);
}

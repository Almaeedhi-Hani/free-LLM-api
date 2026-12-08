import type {EditorialItem} from './editorial-types';
import type {ContentFAQ} from './content-store';
import {buildPublishedLinks} from './published-links';
import {editorialReviewIdentity,faqReviewIdentity} from './admin-content-review';
import {editorialAnchor,faqAnchor} from './publication-anchors';
import {targetKey,validPublishedTargets} from './admin-published-batch';
import type {BulkTarget} from './admin-published-batch';
export type BulkRow={key:string;version:string;title:string;href:string;target:BulkTarget};
export function publishedBulkRows(editorial:readonly EditorialItem[],faqs:readonly ContentFAQ[]):BulkRow[]{
 const byId=new Map<string,EditorialItem>(),byQuestion=new Map<string,ContentFAQ>(),duplicates=new Set<string>();
 for(const e of editorial){if(byId.has(e.id))duplicates.add('editorial:'+e.id);byId.set(e.id,e);}
 for(const f of faqs){if(byQuestion.has(f.q))duplicates.add('faq:'+f.q);byQuestion.set(f.q,f);}
 return buildPublishedLinks(editorial,faqs).flatMap(p=>{
  const target:BulkTarget=p.kind==='faq'?{kind:'faq',question:p.title}:{kind:'editorial',id:p.id.slice('editorial:'.length)};
  const key=targetKey(target);
  if(duplicates.has(key)||!validPublishedTargets([target]))return [];
  const item=target.kind==='editorial'?byId.get(target.id):undefined;
  const faq=target.kind==='faq'?byQuestion.get(target.question):undefined;
  const identity=item?editorialReviewIdentity(item):faq?faqReviewIdentity(faq):null;
  const href=faq?p.path+'#'+faqAnchor(faq.q):item&&!['guide','comparison'].includes(item.kind)?p.path+'#'+editorialAnchor(item.id):p.path;
  if(!identity||!/^\/(?!\/)[a-z0-9/-]*(?:#[a-zA-Z0-9_.:-]+)?$/.test(href)||/^\/(?:admin|api)(?:\/|$)/.test(href))return [];
  return [{...identity,title:p.title,href,target}];
 });
}

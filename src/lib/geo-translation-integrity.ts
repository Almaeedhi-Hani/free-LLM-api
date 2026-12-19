import {createHash} from 'node:crypto';
import type {SiteContent,ContentDraft} from './content-store';
import type {EditorialItem,EditorialLocale} from './editorial-types';
import {approvedEditorial,editorialPublicationIssues} from './editorial-workflow';
import {faqLocale,assessGeoDraftCopy} from './geo-draft-quality';

export const translationHash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const translationIsGuide=(e:EditorialItem)=>e.kind==='guide'||e.kind==='comparison';
export const translationEditorialKey=(e:EditorialItem)=>translationIsGuide(e)?'guide:'+e.slug:'editorial:'+e.id;
export function translationEditorialFields(e:EditorialItem){
 return [e.title,e.summary,e.body,...(e.sections||[]).flatMap(s=>[s.h2,s.body,...(s.subsections||[]).flatMap(h=>[h.h3,h.body])]),...(e.internal_links||[]).map(l=>l.anchor)];
}
type Link={key:string;locale:EditorialLocale;digest:string;targetDigest?:string};
type Linked<T>=T&{translation_source?:Link};
export type TranslationSource={key:string;locale:EditorialLocale;fields:string[];editorial?:Linked<EditorialItem>;faq?:SiteContent['faqs'][number];draft?:Linked<ContentDraft>};
// A single shared source inventory prevents the planner and publication gate
// from choosing different originals for the same localized route.
export function translationSourceInventory(c:SiteContent){
 const sources=new Map<string,TranslationSource>();
 const all=(c.editorialItems||[]) as Linked<EditorialItem>[],drafts=(c.drafts||[]) as Linked<ContentDraft>[];
 const locales:EditorialLocale[]=['ar','en','zh'];
 let legacySameRoute=0;
 const publicItems=locales.flatMap(l=>approvedEditorial(all,l)).filter(e=>!editorialPublicationIssues(e).length) as Linked<EditorialItem>[];
 for(const e of publicItems.filter(x=>!x.translation_source).sort((a,b)=>(a.reviewedAt||a.createdAt).localeCompare(b.reviewedAt||b.createdAt))){
  if(translationIsGuide(e)&&!e.slug)continue;
  const key=translationEditorialKey(e);
  if(sources.has(key)){if(translationIsGuide(e))legacySameRoute++;continue}
  sources.set(key,{key,locale:e.lang,fields:translationEditorialFields(e),editorial:e});
 }
 for(const faq of c.faqs||[]){
  const l=faqLocale(faq);
  if(!l||!assessGeoDraftCopy(faq.q,faq.a).publishable)continue;
  const draft=drafts.find(d=>d.status==='approved'&&d.q===faq.q&&d.a===faq.a);
  if(draft?.translation_source)continue;
  const key='faq:'+translationHash(faq.q);
  sources.set(key,{key,locale:l,fields:[faq.q,faq.a],faq,draft});
 }
 return {sources,legacySameRoute};
}
export function translationPublicationIssue(c:SiteContent,kind:'faq'|'editorial',candidate:Linked<ContentDraft>|Linked<EditorialItem>):string|null{
 if(candidate.translation_source===undefined)return null;
 const link=candidate.translation_source;
 if(!link||typeof link.key!=='string'||!link.targetDigest||!['ar','en','zh'].includes(link.locale)||!candidate.lang||candidate.lang===link.locale)return 'translation_link_invalid';
 const source=translationSourceInventory(c).sources.get(link.key);
 if(!source||source.locale!==link.locale||Boolean(source.faq)!==(kind==='faq'))return 'translation_source_unavailable';
 if(translationHash([source.locale,source.fields])!==link.digest)return 'translation_source_changed';
 if(kind==='editorial'){
  const item=candidate as EditorialItem;
  const original=source.editorial!;
  if(item.kind!==original.kind||item.target!==original.target||item.slug!==original.slug)return 'translation_route_changed';
 }
 const fields=kind==='faq'?[(candidate as ContentDraft).q,(candidate as ContentDraft).a]:translationEditorialFields(candidate as EditorialItem);
 if(translationHash(fields)!==link.targetDigest)return 'translation_target_changed';
 return null;
}

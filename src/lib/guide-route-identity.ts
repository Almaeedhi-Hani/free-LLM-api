import type {EditorialItem,EditorialLocale} from './editorial-types';

// The same route identity is used before publication and by the public renderer.
// No network request or inference is needed to evaluate a prospective guide.
export function guideRouteIdentity(lang:EditorialLocale,slug:string|undefined,title:string,base:string){
 if(!['ar','en','zh'].includes(lang)||!slug||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||typeof title!=='string'||!title.trim())return null;
 let origin:URL;
 try{origin=new URL(base)}catch{return null}
 if(!['http:','https:'].includes(origin.protocol)||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)return null;
 const prefix=lang==='ar'?'':'/'+lang;
 const path=prefix+'/insights/'+slug;
 const url=origin.origin+path;
 const breadcrumbs={'@type':'BreadcrumbList',itemListElement:[
  {'@type':'ListItem',position:1,name:lang==='ar'?'الرئيسية':lang==='zh'?'首页':'Home',item:origin.origin+(prefix||'/')},
  {'@type':'ListItem',position:2,name:lang==='ar'?'الأدلة':lang==='zh'?'指南':'Guides',item:origin.origin+prefix+'/insights'},
  {'@type':'ListItem',position:3,name:title,item:url}
 ]};
 return {path,url,breadcrumbs};
}
export function guidePublicationRouteIssue(candidate:EditorialItem,live:readonly EditorialItem[],expectedPath:string|null,base:string):string|null{
 if(candidate.kind!=='guide'&&candidate.kind!=='comparison')return null;
 const identity=guideRouteIdentity(candidate.lang,candidate.slug,candidate.title,base);
 if(!identity||candidate.target!==candidate.slug||identity.path!==expectedPath)return 'guide_route_identity_invalid';
 // Human-approved guides also own their public route. Never create a second
 // owner merely because the existing guide is not marked auto_published.
 if(live.some(e=>e.id!==candidate.id&&e.lang===candidate.lang&&e.slug===candidate.slug&&(e.kind==='guide'||e.kind==='comparison')))return 'existing_route_improvement';
 return null;
}

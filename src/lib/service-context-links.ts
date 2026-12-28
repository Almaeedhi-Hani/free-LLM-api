import type { Text } from './service-catalog';
type Locale=keyof Text;
type Field='prepare'|'budget'|'answer'|'insight';
type Rule={field:Field;route:string;anchor:Text;guideSlug?:string};
const rules:Record<string,Rule[]>={
 'company-formation':[
  {field:'prepare',route:'/services/misa-license',anchor:{ar:'التسجيل الاستثماري',en:'investment registration',zh:'投资登记'}},
  {field:'budget',route:'/packages',anchor:{ar:'باقتك بسعرها المعلن',en:'package at its published price',zh:'按公布价格选择套餐'}},
  {field:'answer',route:'/services/corporate-banking',anchor:{ar:'تجهيزات بنكية',en:'banking',zh:'银行'}},
  {field:'insight',route:'/insights/saudi-company-legal-structure',guideSlug:'saudi-company-legal-structure',anchor:{ar:'الشركة ذات المسؤولية المحدودة والفرع الأجنبي',en:'LLC, foreign branch',zh:'有限责任公司、外国公司分支机构'}}
 ],
 'misa-license':[
  {field:'insight',route:'/services/corporate-banking',anchor:{ar:'تجهيز الحساب البنكي للشركة',en:'corporate bank account preparation',zh:'企业银行开户资料'}},
  {field:'budget',route:'/services/company-formation',anchor:{ar:'باقتك بسعرها المعلن',en:'package at its published price',zh:'按公布价格选择套餐'}},
  {field:'insight',route:'/services/premium-residency',anchor:{ar:'الإقامة المميزة',en:'Premium Residency',zh:'高级居留'}},
  {field:'insight',route:'/insights/misa-registration-process-guide',guideSlug:'misa-registration-process-guide',anchor:{ar:'اكتمال التسجيل الاستثماري',en:'completed investment registration',zh:'投资登记完成通知'}}
 ]
};
// The caller must supply only current locale-specific, route-backed approved
// guides with recorded reviewed sources. A missing guide never creates a URL.
export function contextualGuideTargets(slug:string):string[]{
 return (rules[slug]||[]).flatMap(r=>r.guideSlug?[r.guideSlug]:[]);
}
// CompactFormationGuide renders this eligible target directly in its main
// explanation. Keep the related-card fallback when that link cannot render.
export function alreadyShownInFormationGuide(slug:string,guideSlug:string|undefined,verifiedGuideSlugs:readonly string[]):boolean {
 return slug==='company-formation'&&guideSlug==='saudi-company-legal-structure'&&verifiedGuideSlugs.includes(guideSlug);
}
// Only wrap exact, unique phrases of existing static copy. Do not rewrite it.
// Overlapping anchors fail closed for the later rule; source text stays intact.
export function contextualServiceParts(slug:string,lang:Locale,field:Field,copy:string,verifiedGuideSlugs:readonly string[]=[]):{text:string;route?:string}[]{
 const matches:{start:number;end:number;route:string}[]=[];
 for(const rule of rules[slug]||[]){
  if(rule.field!==field||rule.guideSlug&&!verifiedGuideSlugs.includes(rule.guideSlug))continue;
  const anchor=rule.anchor[lang],start=copy.indexOf(anchor),end=start+anchor.length;
  if(start<0||copy.indexOf(anchor,start+anchor.length)>=0||matches.some(m=>start<m.end&&end>m.start))continue;
  matches.push({start,end,route:rule.route});
 }
 const parts:{text:string;route?:string}[]=[];let cursor=0;
 for(const m of matches.sort((a,b)=>a.start-b.start)){
  if(m.start>cursor)parts.push({text:copy.slice(cursor,m.start)});
  parts.push({text:copy.slice(m.start,m.end),route:m.route});cursor=m.end;
 }
 if(cursor<copy.length)parts.push({text:copy.slice(cursor)});
 return parts.length?parts:[{text:copy}];
}

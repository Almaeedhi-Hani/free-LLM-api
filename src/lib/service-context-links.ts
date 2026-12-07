import type { Text } from './service-catalog';
type Locale=keyof Text;
type Field='prepare'|'budget'|'answer'|'insight';
type Rule={field:Field;route:string;anchor:Text};
const rules:Record<string,Rule[]>={
 'company-formation':[
  {field:'prepare',route:'/services/misa-license',anchor:{ar:'التسجيل الاستثماري',en:'investment registration',zh:'投资登记'}},
  {field:'budget',route:'/packages',anchor:{ar:'أتعاب الخدمات',en:'professional fees',zh:'专业服务费'}},
  {field:'answer',route:'/services/corporate-banking',anchor:{ar:'تجهيزات بنكية',en:'banking',zh:'银行'}}
 ],
 'misa-license':[
  {field:'budget',route:'/services/company-formation',anchor:{ar:'تأسيس الكيان',en:'incorporation',zh:'公司设立'}},
  {field:'insight',route:'/services/premium-residency',anchor:{ar:'الإقامة المميزة',en:'Premium Residency',zh:'高级居留'}}
 ]
};
// Only wrap an exact, unique phrase of approved static copy. If copy changes,
// preserve the text unchanged and let the acceptance check flag missing links.
export function contextualServiceParts(slug:string,lang:Locale,field:Field,copy:string):{text:string;route?:string}[]{
 const rule=rules[slug]?.find(r=>r.field===field);
 if(!rule)return [{text:copy}];
 const anchor=rule.anchor[lang],i=copy.indexOf(anchor);
 if(i<0||copy.indexOf(anchor,i+anchor.length)>=0)return [{text:copy}];
 return [{text:copy.slice(0,i)},{text:anchor,route:rule.route},{text:copy.slice(i+anchor.length)}].filter(p=>p.text.length>0);
}

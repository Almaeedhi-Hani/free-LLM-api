import {investorEvents,type InvestorEvent} from "./investor-events";
export const pageLabels={home:"الرئيسية",packages:"الباقات",insights:"الأدلة",insight:"المقالات", "misa-license":"التسجيل الاستثماري","company-formation":"تأسيس الشركات","corporate-banking":"الحسابات البنكية","contract-drafting":"صياغة العقود","premium-residency":"الإقامة المميزة","investment-funds":"الصناديق الاستثمارية","company-formation-timeline":"دليل مدة تأسيس الشركات","saudi-arabia-vs-uae-company-formation":"دليل السعودية مقابل الإمارات","chinese-investor-guide":"دليل المستثمر الصيني","corporate-bank-account":"دليل الحساب البنكي للشركة"} as const;
/** Guides measurement starts on this Riyadh date; earlier periods are unmeasured, never zero. */
export const guidesMeasurementStart="2026-12-29";
export const localeLabels={ar:"العربية",en:"الإنجليزية",zh:"الصينية",ur:"الأردو",hi:"الهندية",bn:"البنغالية"} as const;
/** Measurement start per locale (Riyadh date); ur/hi/bn start 2026-12-29, earlier periods unmeasured, never zero. */
export const localeMeasurementStart={ar:"2026-11-25",en:"2026-11-25",zh:"2026-11-25",ur:"2026-12-29",hi:"2026-12-29",bn:"2026-12-29"} as const;
export const eventLabels:Record<InvestorEvent,string>={page_view:"مشاهدات الصفحات",whatsapp_click:"نقرات واتساب",call_click:"نقرات الاتصال",packages_open:"فتح الباقات",category_open:"فتح التصنيف",offer_choose:"اختيار الباقة",request_start:"بدء الطلب",assessment_complete:"إكمال تقييم الإقامة"};
type Row={day:string;page:string;locale:string;total:number};
export type AiReferralRow={day:string;source:string;total:number};
/** Persistent AI-referral daily counter starts on this Riyadh date; earlier periods are unmeasured, never zero. */
export const aiReferralsMeasurementStart="2026-12-29";
export type InvestorReport={from:string;to:string;firstRecordedDay:string|null;guidesMeasurementStart?:string;aiReferralsMeasurementStart?:string;localeMeasurementStart?:Record<string,string>;signals:(Row&{event:InvestorEvent})[];testSignals?:(Row&{event:InvestorEvent})[];requests:Row[];aiReferrals?:AiReferralRow[]};
export function reportFilters(days:string,locale:string,page:string){return ['7','30','90'].includes(days)&&(locale==='all'||Object.hasOwnProperty.call(localeLabels,locale))&&(page==='all'||Object.hasOwnProperty.call(pageLabels,page))}
export function summarizeReport(report:InvestorReport){
 const totals=Object.fromEntries(investorEvents.map(e=>[e,0])) as Record<InvestorEvent,number>;
 type Bucket={views:number;contacts:number;requests:number};
 const byPage:Record<string,Bucket>={},byLocale:Record<string,Bucket>={},byDay:Record<string,Bucket>={};
 const bucket=(map:Record<string,Bucket>,key:string)=>map[key]??(map[key]={views:0,contacts:0,requests:0});
 for(const r of report.signals){
  totals[r.event]+=r.total;
  for(const b of [bucket(byPage,r.page),bucket(byLocale,r.locale),bucket(byDay,r.day)]){
   if(r.event==='page_view')b.views+=r.total;
   if(r.event==='whatsapp_click'||r.event==='call_click')b.contacts+=r.total;
  }
 }
 let requests=0;for(const r of report.requests){requests+=r.total;for(const b of [bucket(byPage,r.page),bucket(byLocale,r.locale),bucket(byDay,r.day)])b.requests+=r.total}
 const contacts=totals.whatsapp_click+totals.call_click;
 // Daily-aggregated rows: always SUM(total), never count rows.
 const aiReferralsBySource:Record<string,number>={};let aiReferrals=0;
 for(const r of report.aiReferrals??[]){aiReferrals+=r.total;aiReferralsBySource[r.source]=(aiReferralsBySource[r.source]??0)+r.total}
 const testTotals=Object.fromEntries(investorEvents.map(e=>[e,0])) as Record<InvestorEvent,number>;
 for(const r of report.testSignals??[])testTotals[r.event]+=r.total;
 const daysWithPageViews=Object.values(byDay).filter(day=>day.views>0).length;
 return {totals,testTotals,contacts,requests,aiReferrals,aiReferralsBySource,daysWithPageViews,ratio:totals.page_view?100*contacts/totals.page_view:null,byPage,byLocale,byDay};
}

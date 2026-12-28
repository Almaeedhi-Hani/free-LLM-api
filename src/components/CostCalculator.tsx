"use client";
import { useState } from "react";
const packs=[{v:27000,ar:"الأساسية 27,000",en:"Essential SAR 27,000",zh:"基础档 27,000里亚尔"},{v:47000,ar:"الموصى بها 47,000",en:"Recommended SAR 47,000",zh:"推荐档 47,000里亚尔"},{v:82000,ar:"الشاملة 77,000–87,000 (وسط النطاق)",en:"Comprehensive SAR 77,000–87,000 (midpoint)",zh:"综合档 77,000—87,000里亚尔（中位）"}];
export default function CostCalculator({lang}:{lang:"ar"|"en"|"zh"}){
 const [p,setP]=useState(47000);const gov=1955;const total=p+gov;
 const t={ar:{h:"حاسبة بداية السنة الأولى",l:"اختر الباقة",g:"رسوم وزارة التجارة المعروفة",tot:"المجموع المعروف حتى الآن",n:"لا يشمل رسم التسجيل الاستثماري (يحدد عند الموافقة) ولا البنود المتغيرة بالنشاط والمدينة."},
 en:{h:"First-year starting calculator",l:"Choose a package",g:"Known Ministry of Commerce fees",tot:"Known total so far",n:"Excludes the investment registration fee (set on approval) and activity/city-dependent items. USD figures are approximate (SAR 3.75 ≈ USD 1)."},
 zh:{h:"第一年已知费用计算器",l:"选择套餐",g:"已知的商务部费用",tot:"目前已知合计",n:"不含投资登记费（获批时确定）及因业务与城市而异的项目。"}}[lang];
 return <section className="guide-calc" aria-label={t.h}><h2>{t.h}</h2><label>{t.l}<select value={p} onChange={e=>setP(Number(e.target.value))}>{packs.map(x=><option key={x.v} value={x.v}>{x[lang]}</option>)}</select></label>
 <dl><div><dt>{t.g}</dt><dd>{gov.toLocaleString()} SAR</dd></div><div><dt>{t.tot}</dt><dd><strong>{total.toLocaleString()} SAR</strong>{lang==="en"?` ≈ USD ${Math.round(total/3.75).toLocaleString()}`:""}</dd></div></dl><p>{t.n}</p></section>;
}

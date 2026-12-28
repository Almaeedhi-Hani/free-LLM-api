"use client";
import { useState } from "react";
const packs=[{v:27000,ar:"الأساسية 27,000",en:"Essential SAR 27,000",zh:"基础档 27,000里亚尔"},{v:47000,ar:"الموصى بها 47,000",en:"Recommended SAR 47,000",zh:"推荐档 47,000里亚尔"},{v:82000,ar:"الشاملة 77,000–87,000 (وسط النطاق)",en:"Comprehensive SAR 77,000–87,000 (midpoint)",zh:"综合档 77,000—87,000里亚尔（中位）"}];
export default function CostCalculator({lang}:{lang:"ar"|"en"|"zh"}){
 const [p,setP]=useState(47000);const total=p;
 const t={ar:{h:"حاسبة أسعار الباقات",l:"اختر الباقة",g:"سعر الباقة",tot:"سعر باقتك",n:"هذه الباقة بهذا السعر، ونطاقها يثبت في عرض مكتوب بعد مراجعة نشاطك وملفك."},
 en:{h:"Package price calculator",l:"Choose a package",g:"Package price",tot:"Your package price",n:"One package, one price; its scope is confirmed in a written quotation after we review your activity and file. USD figures are approximate (SAR 3.75 ≈ USD 1)."},
 zh:{h:"套餐价格计算器",l:"选择套餐",g:"套餐价格",tot:"您的套餐价格",n:"一个套餐一个价格；范围将在复核您的业务与档案后以书面报价确认。"}}[lang];
 return <section className="guide-calc" aria-label={t.h}><h2>{t.h}</h2><label>{t.l}<select value={p} onChange={e=>setP(Number(e.target.value))}>{packs.map(x=><option key={x.v} value={x.v}>{x[lang]}</option>)}</select></label>
 <dl><div><dt>{t.tot}</dt><dd><strong>{total.toLocaleString()} SAR</strong>{lang==="en"?` ≈ USD ${Math.round(total/3.75).toLocaleString()}`:""}</dd></div></dl><p>{t.n}</p></section>;
}

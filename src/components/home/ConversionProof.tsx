import ArrowUpRight from "@/components/ArrowUpRight";
import { localizedPath } from "@/lib/site-language";
import type { HomeModel } from "@/lib/home/model";

export default function ConversionProof({lang}: Pick<HomeModel, "lang">) {
  return (
    <>
      <section className="conversion-proof section-wrap" aria-labelledby="conversion-proof-title">
        <div className="conversion-proof-heading">
          <p className="eyebrow">{lang==="ar"?"خدماتنا لك":lang==="zh"?"我们的服务":"OUR SERVICES FOR YOU"}</p>
          <h2 id="conversion-proof-title">{lang==="ar"?"ابدأ قرارك، اختر باقتك وخطواتك.":lang==="zh"?"开始您的决策：选择套餐与步骤。":"Start your decision: choose your package and your steps."}</h2>
          <p>{lang==="ar"?"نرتب قرارك في ثلاث خدمات واضحة: مراجعة نشاطك، اختيار باقتك، وتجهيز خطواتك حتى اكتمال ملفك.":lang==="zh"?"三项清晰服务陪您决策：核查业务、选择套餐、备齐步骤，直至材料完整。":"Three clear services shape your decision: we review your activity, help you choose your package, and prepare your steps through to a complete file."}</p>
        </div>
        <div className="conversion-proof-grid">
          <article><span>01</span><h3>{lang==="ar"?"نراجع نشاطك وأهليتك":lang==="zh"?"核查业务与资格":"We review your activity and eligibility"}</h3><p>{lang==="ar"?"نراجع طبيعة النشاط وصفة المستثمر ووجود شركة أجنبية أو إقامة مميزة.":lang==="zh"?"核查业务类型、投资者身份、境外公司或高级居留情况。":"Check activity, investor status, foreign entity records or residency status."}</p></article>
          <article><span>02</span><h3>{lang==="ar"?"تختار باقتك بسعرها":lang==="zh"?"按公开价格选择套餐":"You choose your package at its price"}</h3><p>{lang==="ar"?"باقات بأسعار معلنة: 27,000 و47,000 و77,000–87,000 ريال، اختر باقتك بسعرها.":lang==="zh"?"套餐价格公开：27,000、47,000、77,000—87,000里亚尔，按价格选择套餐。":"Packages at published prices: SAR 27,000, 47,000 and 77,000–87,000. Pick your package at its price."}</p></article>
          <article><span>03</span><h3>{lang==="ar"?"نجهّز خطواتك ومستنداتك":lang==="zh"?"备齐步骤与材料":"We prepare your steps and documents"}</h3><p>{lang==="ar"?"نرتب المستندات والجهات والمخرجات في عرض مكتوب واضح.":lang==="zh"?"文件、主管机构与交付内容均写入清晰的书面方案。":"Documents, regulators and deliverables, set out in a clear written proposal."}</p></article>
        </div>
        <a href={localizedPath(lang,"/packages")} className="conversion-proof-link">{lang==="ar"?"استعرض الباقات العشر":lang==="zh"?"查看十个服务套餐":"Explore all 10 packages"} <ArrowUpRight /></a>
      </section>
    </>
  );
}

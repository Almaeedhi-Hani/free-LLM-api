import { packageOffers, packageFeeNote, type PackageLocale } from "@/lib/package-offers";
import { localizedPath } from "@/lib/site-language";
import { whatsAppServiceInquiry, type WhatsAppContact } from "@/lib/whatsapp-contacts";
import styles from "./VisiblePackagePricing.module.css";

const copy = {
  ar: {
    eyebrow: "أسعار ظاهرة بلا مفاجآت",
    title: "باقات التأسيس وأتعابها",
    intro: "ثلاث باقات واجهة لأغلب الحالات، وتحتها جدول الباقات العشر كاملًا. كل الأسعار أتعاب خدمتنا المهنية فقط؛ الرسوم الحكومية منفصلة ومفصّلة أدناه.",
    recommended: "الموصى بها",
    sar: "ر.س",
    approx: "≈",
    usd: "دولار",
    installments: "دفعات",
    ask: "استفسر عبر واتساب",
    details: "تفاصيل الباقة",
    tableTitle: "جدول الباقات العشر كاملًا",
    colPackage: "الباقة",
    colFee: "أتعابنا (ر.س)",
    colUsd: "تقريبًا بالدولار",
    colInstallments: "الدفعات",
    fxNote: "الدولار تقريبي بسعر الربط 1 دولار = 3.75 ريال.",
    govTitle: "الرسوم الحكومية منفصلة عن أتعابنا",
    govBody: "رسم التسجيل الاستثماري لدى وزارة الاستثمار لا مبلغ ثابت منشور له؛ تحدده الوزارة عند الموافقة على الطلب. ورسوم تأسيس شركة ذات مسؤولية محدودة لدى وزارة التجارة 1,200 ريال للسجل التجاري و500 ريال للنشر، تضاف إليها ضريبة القيمة المضافة 15% (المجموع 1,955 ريالًا). الغرفة التجارية والتراخيص القطاعية والإقامة والتصديق والترجمة تختلف بالنشاط والمدينة وعدد الأشخاص. نقدّر لك الرسوم الحكومية بندًا بندًا في عرض مكتوب قبل أي التزام، وتُسدد للجهات بسعرها دون زيادة منا.",
    govSource: "رسوم وزارة التجارة المنشورة",
    front: [
      { slug: "services-branch", name: "الانطلاق", range: null as string | null, blurb: "لشركة أجنبية قائمة تفتح فرعًا أو تسجّل في السعودية: مراجعة الوثائق والتصديقات وملف التسجيل وخطة السجل." },
      { slug: "services-scratch", name: "التأسيس الكامل", range: null, blurb: "للمستثمر الجديد من الصفر: هيكل الملكية والأهلية وخطة الوثائق والتسجيل متدرجة خطوة بخطوة." },
      { slug: "trading-scratch", name: "التجاري والمهني الشامل", range: "77,000–87,000", blurb: "للأنشطة التجارية والمهنية المقيدة بملكية أو اعتماد مهني؛ يُثبّت النطاق بعرض مكتوب قبل الالتزام." },
    ],
  },
  en: {
    eyebrow: "Visible prices, no surprises",
    title: "Formation packages and fees",
    intro: "Three front packages for the most common cases, with the full table of all ten below. Every price is our professional service fee only; government fees are separate and itemised below.",
    recommended: "Recommended",
    sar: "SAR",
    approx: "≈",
    usd: "USD",
    installments: "instalments",
    ask: "Ask on WhatsApp",
    details: "Package details",
    tableTitle: "All ten packages",
    colPackage: "Package",
    colFee: "Our fee (SAR)",
    colUsd: "Approx. USD",
    colInstallments: "Instalments",
    fxNote: "USD figures are approximate at the pegged rate of 1 USD = 3.75 SAR.",
    govTitle: "Government fees are separate from our fees",
    govBody: "The Ministry of Investment registration fee has no published fixed amount; the Ministry sets it when the application is approved. Ministry of Commerce fees to form a limited liability company are SAR 1,200 for the commercial register plus SAR 500 for publication, plus 15% VAT (SAR 1,955 in total). Chamber, sector licences, residency, attestation and translation vary by activity, city and headcount. We itemise government fees for you in a written quotation before any commitment, payable to the authorities at their price with no mark-up from us.",
    govSource: "Published Ministry of Commerce fees",
    front: [
      { slug: "services-branch", name: "Launch", range: null as string | null, blurb: "For an existing foreign company opening a branch or registering in Saudi Arabia: document review, attestations, registration file and register plan." },
      { slug: "services-scratch", name: "Complete formation", range: null, blurb: "For a new investor starting from zero: ownership structure, eligibility, and a step-by-step document and registration plan." },
      { slug: "trading-scratch", name: "Trading & professional, end to end", range: "77,000–87,000", blurb: "For trading and professional activities restricted by ownership or professional accreditation; scope is fixed in a written quotation before commitment." },
    ],
  },
  zh: {
    eyebrow: "价格公开透明",
    title: "设立套餐及服务费",
    intro: "以下三款为最常见情形的主推套餐，其后附全部十款套餐表。所有标价仅为我们的专业服务费；政府费用另计，明细见下。",
    recommended: "推荐",
    sar: "沙特里亚尔",
    approx: "≈",
    usd: "美元",
    installments: "期付款",
    ask: "通过 WhatsApp 咨询",
    details: "套餐详情",
    tableTitle: "全部十款套餐",
    colPackage: "套餐",
    colFee: "我们的服务费（里亚尔）",
    colUsd: "约合美元",
    colInstallments: "付款期数",
    fxNote: "美元金额按固定汇率 1 美元 = 3.75 里亚尔估算。",
    govTitle: "政府费用与我们的服务费分开计算",
    govBody: "沙特投资部的投资登记费没有公布的固定金额，由投资部在申请获批时确定。商务部设立有限责任公司的费用为商业登记 1,200 里亚尔、公告 500 里亚尔，另加 15% 增值税（合计 1,955 里亚尔）。商会、行业许可、居留、认证与翻译费用因业务、城市和人数而异。我们会在委托前以书面报价逐项列明政府费用，按主管部门收费原价缴纳，我们不加价。",
    govSource: "商务部公布的收费",
    front: [
      { slug: "services-branch", name: "启程套餐", range: null as string | null, blurb: "适用于现有外国公司在沙特设立分支机构或登记：文件审核、认证、登记档案与登记计划。" },
      { slug: "services-scratch", name: "全程设立套餐", range: null, blurb: "适用于从零开始的新投资者：股权结构、资格评估，以及分步的文件与登记计划。" },
      { slug: "trading-scratch", name: "贸易与专业全程套餐", range: "77,000–87,000", blurb: "适用于受所有权或专业认证限制的贸易与专业活动；服务范围在委托前以书面报价确定。" },
    ],
  },
} as const;

const fmt = (n: number) => n.toLocaleString("en-US");
const usd = (sar: number) => fmt(Math.round(sar / 3.75));

/** Server-rendered, crawlable pricing: three front packages + full ten-package table. */
export default function VisiblePackagePricing({ lang, contact }: { lang: PackageLocale; contact: WhatsAppContact }) {
  const t = copy[lang];
  return (
    <section className={`section-wrap ${styles.section}`} aria-labelledby="visible-pricing-title" data-visible-pricing>
      <p className={styles.eyebrow}>{t.eyebrow}</p>
      <h2 id="visible-pricing-title">{t.title}</h2>
      <p className={styles.intro}>{t.intro}</p>
      <div className={styles.grid}>
        {t.front.map((front, i) => {
          const offer = packageOffers.find((o) => o.slug === front.slug);
          if (!offer) return null;
          const href = whatsAppServiceInquiry(contact, lang, front.name) || localizedPath(lang, "/packages");
          return (
            <article key={front.slug} className={`${styles.card} ${i === 1 ? styles.recommended : ""}`}>
              {i === 1 && <span className={styles.badge}>{t.recommended}</span>}
              <h3>{front.name}</h3>
              <p className={styles.subtitle}>{offer.title[lang]}</p>
              <p className={styles.price} dir="ltr">
                {front.range ?? fmt(offer.price)} <span>{t.sar}</span>
              </p>
              <p className={styles.usd} dir="ltr">
                {t.approx} {front.range ? "20,533–23,200" : usd(offer.price)} {t.usd}
              </p>
              <p>{front.blurb}</p>
              <p className={styles.note}>{packageFeeNote[lang]}</p>
              <p className={styles.actions}>
                <a className={styles.cta} href={href} target="_blank" rel="noopener noreferrer">{t.ask}</a>
                <a href={`${localizedPath(lang, "/packages")}?offer=${offer.slug}#${offer.slug}`}>{t.details}</a>
              </p>
            </article>
          );
        })}
      </div>
      <h3 className={styles.tableTitle}>{t.tableTitle}</h3>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr><th>{t.colPackage}</th><th>{t.colFee}</th><th>{t.colUsd}</th><th>{t.colInstallments}</th></tr>
          </thead>
          <tbody>
            {packageOffers.map((offer) => (
              <tr key={offer.slug}>
                <td><a href={`${localizedPath(lang, "/packages")}?offer=${offer.slug}#${offer.slug}`}>{offer.title[lang]}</a></td>
                <td dir="ltr">{fmt(offer.price)}</td>
                <td dir="ltr">{t.approx} {usd(offer.price)}</td>
                <td>{offer.installments} {t.installments}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>{t.fxNote} {packageFeeNote[lang]}</p>
      <h3 className={styles.tableTitle}>{t.govTitle}</h3>
      <p className={styles.intro}>{t.govBody}</p>
      <p className={styles.note}>
        <a href="https://mc.gov.sa/ar/eservices/Pages/ServiceDetails.aspx?sID=99" target="_blank" rel="noopener noreferrer">{t.govSource}</a>
      </p>
    </section>
  );
}

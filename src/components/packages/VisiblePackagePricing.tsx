import { packageOffers, packageFeeNote, type PackageLocale } from "@/lib/package-offers";
import { localizedPath } from "@/lib/site-language";
import { whatsAppServiceInquiry, type WhatsAppContact } from "@/lib/whatsapp-contacts";
import styles from "./VisiblePackagePricing.module.css";

const copy = {
  ar: {
    eyebrow: "أسعار ظاهرة بلا مفاجآت",
    title: "باقات التأسيس وأسعارها",
    intro: "ثلاث باقات واجهة لأغلب الحالات، وتحتها جدول الباقات العشر كاملًا. اختر باقتك بسعرها المعلن، ونطاقها مكتوب قبل أي التزام.",
    recommended: "الموصى بها",
    sar: "ر.س",
    approx: "≈",
    usd: "دولار",
    installments: "دفعات",
    ask: "استفسر عبر واتساب",
    details: "تفاصيل الباقة",
    tableTitle: "جدول الباقات العشر كاملًا",
    colPackage: "الباقة",
    colFee: "سعر الباقة (ر.س)",
    colUsd: "تقريبًا بالدولار",
    colInstallments: "الدفعات",
    fxNote: "الدولار تقريبي بسعر الربط 1 دولار = 3.75 ريال.",
    govTitle: "كيف تختار باقتك؟",
    govBody: "الأساسية لمن لديه شركة قائمة ويفتح فرعًا أو يسجّل نشاطه، والموصى بها للمستثمر الجديد من الصفر، والشاملة للأنشطة التجارية والمهنية ذات المتطلبات الإضافية. نراجع نشاطك وصفتك كمستثمر أولًا، ثم نثبّت الباقة المناسبة وسعرها ونطاقها في عرض مكتوب قبل أي التزام.",
    govSource: "صفحة التكلفة والحاسبة",
    front: [
      { slug: "services-branch", name: "الانطلاق", range: null as string | null, blurb: "لشركة أجنبية قائمة تفتح فرعًا أو تسجّل في السعودية: مراجعة الوثائق والتصديقات وملف التسجيل وخطة السجل." },
      { slug: "services-scratch", name: "التأسيس الكامل", range: null, blurb: "للمستثمر الجديد من الصفر: هيكل الملكية والأهلية وخطة الوثائق والتسجيل متدرجة خطوة بخطوة." },
      { slug: "trading-scratch", name: "التجاري والمهني الشامل", range: "77,000–87,000", blurb: "للأنشطة التجارية والمهنية ذات الموافقات الخاصة بالملكية أو اعتماد مهني؛ يُثبّت النطاق بعرض مكتوب قبل الالتزام." },
    ],
  },
  en: {
    eyebrow: "Visible prices, no surprises",
    title: "Formation packages and prices",
    intro: "Three front packages for the most common cases, with the full table of all ten below. Pick your package at its published price; its scope is in writing before any commitment.",
    recommended: "Recommended",
    sar: "SAR",
    approx: "≈",
    usd: "USD",
    installments: "instalments",
    ask: "Ask on WhatsApp",
    details: "Package details",
    tableTitle: "All ten packages",
    colPackage: "Package",
    colFee: "Package price (SAR)",
    colUsd: "Approx. USD",
    colInstallments: "Instalments",
    fxNote: "USD figures are approximate at the pegged rate of 1 USD = 3.75 SAR.",
    govTitle: "Which package fits you?",
    govBody: "Essential suits an existing foreign company opening a branch or registering its activity, Recommended suits a new investor starting from zero, and Comprehensive suits trading and professional activities with extra requirements. We review your activity and investor profile first, then fix the right package, its price and its scope in a written quotation before any commitment.",
    govSource: "Cost page and calculator",
    front: [
      { slug: "services-branch", name: "Launch", range: null as string | null, blurb: "For an existing foreign company opening a branch or registering in Saudi Arabia: document review, attestations, registration file and register plan." },
      { slug: "services-scratch", name: "Complete formation", range: null, blurb: "For a new investor starting from zero: ownership structure, eligibility, and a step-by-step document and registration plan." },
      { slug: "trading-scratch", name: "Trading & professional, end to end", range: "77,000–87,000", blurb: "For trading and professional activities with specific ownership approvals or professional accreditation; scope is fixed in a written quotation before commitment." },
    ],
  },
  zh: {
    eyebrow: "价格公开透明",
    title: "设立套餐及价格",
    intro: "以下三款为最常见情形的主推套餐，其后附全部十款套餐表。按公布价格选择套餐，范围在委托前书面确认。",
    recommended: "推荐",
    sar: "沙特里亚尔",
    approx: "≈",
    usd: "美元",
    installments: "期付款",
    ask: "通过 WhatsApp 咨询",
    details: "套餐详情",
    tableTitle: "全部十款套餐",
    colPackage: "套餐",
    colFee: "套餐价格（里亚尔）",
    colUsd: "约合美元",
    colInstallments: "付款期数",
    fxNote: "美元金额按固定汇率 1 美元 = 3.75 里亚尔估算。",
    govTitle: "哪款套餐适合您？",
    govBody: "基础档适合已有境外公司设立分支或登记业务，推荐档适合从零开始的新投资者，综合档适合有额外要求的贸易与专业活动。我们先复核您的业务与投资者情况，再以书面报价确定合适的套餐、价格与范围。",
    govSource: "费用页与计算器",
    front: [
      { slug: "services-branch", name: "启程套餐", range: null as string | null, blurb: "适用于现有外国公司在沙特设立分支机构或登记：文件审核、认证、登记档案与登记计划。" },
      { slug: "services-scratch", name: "全程设立套餐", range: null, blurb: "适用于从零开始的新投资者：股权结构、资格评估，以及分步的文件与登记计划。" },
      { slug: "trading-scratch", name: "贸易与专业全程套餐", range: "77,000–87,000", blurb: "适用于受所有权或专业认证专项要求的贸易与专业活动；服务范围在委托前以书面报价确定。" },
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
        <a href={localizedPath(lang, "/guides/company-formation-cost")} target="_blank" rel="noopener noreferrer">{t.govSource}</a>
      </p>
    </section>
  );
}

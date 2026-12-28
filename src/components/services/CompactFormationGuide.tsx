import { localizedPath } from "@/lib/site-language";
import type { ServiceModel } from "@/lib/services/model";

const summary = {
  ar: {
    applicantHeading: "أي مستندات أجهّز حسب صفتي؟",
    applicants: [
      "شركة أجنبية قائمة: جهّز سجلها وقوائم آخر سنة مالية، مصدّقة من السفارة السعودية.",
      "حامل إقامة مميزة: لا يلزم سجل شركة أجنبية ولا قوائمها المالية، وتظل شروط النشاط مطبقة.",
      "رائد أعمال: تحقّق من مسار التسجيل الريادي قبل التقديم، وجهّز خطاب دعم من حاضنة معتمدة.",
    ],
    applicantSource: "متطلبات وزارة الاستثمار", applicantHelp: "اطلب تحديد المسار قبل تجهيز الملف",
    application: "خدمة التأسيس بشهادة التسجيل",
    steps: "كيف تبدأ؟", docs: "مستندات تأسيس شركة في السعودية", forms: "شركة أم فرع؟",
    stepsContent: [
      ["حدّد النشاط والشكل القانوني.", "اختر الكيان المناسب وتحقق من الموافقات الخاصة بالنشاط."],
      ["ابدأ بالتسجيل الاستثماري.", "سجّل لدى وزارة الاستثمار إذا كان هذا المسار ينطبق عليك."],
      ["قدّم طلب التأسيس.", "استخدم المركز السعودي للأعمال، ثم تابع الاعتمادات والفاتورة وإصدار السجل."],
    ],
    docItems: ["اسم الشركة ونشاطها وعنوانها.", "بيانات الشركاء والإدارة وعقد التأسيس أو النظام الأساس.", "شهادة التسجيل الاستثماري وموافقات النشاط، حسب الحالة."],
    entity: "الشركة التابعة كيان مستقل. الفرع يمارس نشاط الشركة الأم ويحتاج قرارًا مصدّقًا وموافقة المدير.",
    fees: "اختر باقتك بسعرها المعلن: 27,000 أو 47,000 أو 77,000–87,000 ريال، ونطاقها مكتوب قبل الالتزام.",
    branchChecks: ["شهادة التسجيل الاستثماري: صلاحية 30 يومًا على الأقل لمسار التأسيس بهذه الشهادة.", "للفرع: قرار مصدّق يحدد المدير والنشاط والموقع، وموافقة المدير كتابةً.", "تحقق من ترخيص الجهة المختصة إذا كان النشاط يتطلبه."],
    more: "الشروط التفصيلية وحالات الفرع", feeDetails: "تفاصيل الرسوم", faq: "الأسئلة الشائعة", official: "دليل التسجيل الاستثماري", packages: "قارن الباقات", bank: "دليل فتح الحساب البنكي",
  },
  en: {
    applicantHeading: "Which documents fit my investor type?",
    applicants: [
      "Existing foreign company: prepare its commercial registration and latest annual financial statements, authenticated by the Saudi embassy.",
      "Premium Residency holder: foreign company registration and accounts are not required. Activity conditions still apply.",
      "Entrepreneur: check eligibility for entrepreneurial registration and prepare a support letter from an accredited incubator.",
    ],
    applicantSource: "Ministry of Investment requirements", applicantHelp: "Ask which route fits before preparing your file",
    application: "Official incorporation service (investment certificate)",
    steps: "How to start", docs: "Key documents", forms: "Company or branch?",
    stepsContent: [
      ["Choose your activity and legal form.", "Check whether your activity needs extra approvals."],
      ["Start with investment registration.", "Register with the Ministry of Investment if this route applies."],
      ["Apply to incorporate.", "Use the Saudi Business Center, then follow approvals, the invoice and commercial registration."],
    ],
    docItems: ["Proposed company name, activity and address.", "Shareholder and management details and constitutional documents.", "Investment registration certificate and activity approvals, as applicable."],
    entity: "A subsidiary is a separate entity. A branch carries on the parent company’s business and requires an authenticated resolution and the manager’s consent.",
    fees: "Pick your package at its published price: SAR 27,000, 47,000 or 77,000–87,000, scope in writing before commitment.",
    branchChecks: ["Certificate route: at least 30 days of remaining investment registration validity.", "Foreign branch: authenticated resolution naming the manager, activity and location, plus the manager’s written consent.", "Check whether the activity requires a sector licence."],
    more: "Detailed requirements and foreign branches", feeDetails: "Fee details", faq: "Frequently asked questions", official: "Investment registration guide", packages: "Compare packages", bank: "Corporate bank account guide",
  },
  zh: {
    applicantHeading: "不同投资者需要准备哪些文件？",
    applicants: [
      "已有境外公司：准备经沙特使馆认证的商业登记及最近一个财年的财务报表。",
      "高级居留持有人：无需提交境外公司登记或财务报表，但仍须满足业务要求。",
      "创业者：先核实创业投资登记资格，并准备获认可孵化器出具的支持函。",
    ],
    applicantSource: "沙特投资部要求（英文）", applicantHelp: "准备材料前，请先咨询适用途径",
    application: "凭投资登记证设立公司（英文官网）",
    steps: "如何开始？", docs: "主要文件", forms: "设立公司还是分支机构？",
    stepsContent: [
      ["选定业务和法律形式。", "核实该业务是否需要额外审批。"],
      ["先办理投资登记。", "如适用，先向沙特投资部登记。"],
      ["提交设立申请。", "通过沙特商务中心提交，并跟进审批、账单和商业登记。"],
    ],
    docItems: ["拟用公司名称、业务和地址。", "股东和管理层资料、公司章程。", "适用时，提供投资登记证及行业批准。"],
    entity: "子公司是独立实体。分支机构开展母公司的业务，须提交经认证的决议和经理的同意。",
    fees: "按公布价格选择套餐：27,000、47,000或77,000—87,000里亚尔，范围在委托前书面确认。",
    branchChecks: ["凭证设立：投资登记证剩余有效期至少30天。", "外国公司分支机构：提交载明经理、业务和地点的经认证决议，以及经理的书面同意。", "核实所选业务是否需要监管许可。"],
    more: "详细要求与外国公司分支机构", feeDetails: "费用详情", faq: "常见问题", official: "投资登记指南", packages: "比较服务套餐", bank: "企业银行开户指南",
  },
};

export default function CompactFormationGuide({ lang, guide, labels, contextualGuideSlugs }: Pick<ServiceModel, "lang" | "guide" | "labels" | "contextualGuideSlugs">) {
  const c = summary[lang];
  const applicationLanguage = lang === "ar" ? "ar" : "en";
  return <section className="investor-guide-body" data-compact-formation>
    <h2 id="service-preparation">{c.steps}</h2>
    <ol className="investor-preparation-list">
      {c.stepsContent.map(([title, body], i) => <li className="detail-step" key={title}>
        <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
        <div><strong>{title}</strong><p>{body}{i===1 && <> <a data-service-context="prepare" href={localizedPath(lang, "/services/misa-license")}>{c.official}</a></>}{i===2 && <> <a data-formation-official-service hrefLang={applicationLanguage} href={`https://scbc.gov.sa/${applicationLanguage}/eservices/details/2487249f-078c-44e3-1063-08dd6aa798b2`}>{c.application}</a></>}</p></div>
      </li>)}
    </ol>
    <h2>{c.docs}</h2>
    <ul className="list-disc ps-5">{c.docItems.map(item => <li key={item}>{item}</li>)}</ul>
    <details id="formation-applicant-checklist" className="service-decision-checklist">
      <summary>{c.applicantHeading}</summary>
      <ul className="formation-branch-checks">{c.applicants.map(item => <li key={item}>{item}</li>)}</ul>
      <p><a href={lang === "ar" ? "https://misa.gov.sa/ar/frequently-asked-questions/" : "https://misa.gov.sa/frequently-asked-questions/"}>{c.applicantSource}</a></p>
      <p><a href="#service-consultation">{c.applicantHelp}</a></p>
    </details>
    <h2 id="service-insight">{c.forms}</h2>
    <p>{c.entity}{contextualGuideSlugs.includes("saudi-company-legal-structure") && <> <a data-service-context="insight" href={localizedPath(lang, "/insights/saudi-company-legal-structure")}>{lang === "ar" ? "دليل مقارنة الأشكال القانونية للشركات" : lang === "zh" ? "公司法律形式对比指南" : "Guide to company legal structures"}</a></>}</p>
    <details id="service-decisions" className="service-decision-checklist">
      <summary>{c.more}</summary>
      <ul className="formation-branch-checks">{c.branchChecks.map(item => <li key={item}>{item}</li>)}</ul>
    </details>
    <div className="guide-budget">
      <h2 id="service-budget">{labels.budget}</h2>
      <p>{c.fees} <a data-service-context="budget" href={localizedPath(lang, "/packages")}>{c.packages}</a></p>
      <details><summary>{c.feeDetails}</summary><p>{guide.budget[lang]}</p></details>
    </div>
    <h2 id="service-question">{guide.q[lang]}</h2>
    <p>{guide.a[lang]} <a data-service-context="answer" href={localizedPath(lang, "/services/corporate-banking")}>{c.bank}</a></p>
    <p><a href={localizedPath(lang, "/faq")}>{c.faq}</a></p>
  </section>;
}

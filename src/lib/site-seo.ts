import type { Metadata } from "next";
import { getLocale, localizedPath } from "./site-language";
import { services, copy } from "./service-catalog";
export const siteUrl = (
  process.env.SITE_URL || "https://free-llm-api-1-didl.onrender.com"
).replace(/\/$/, "");
export async function pageMetadata(slug?: string): Promise<Metadata> {
  const lang = await getLocale();
  const service = services.find((s) => s.slug === slug);
  const path = service ? `/services/${service.slug}` : "/";
  const intentTitle = service?.slug === "misa-license"
    ? { ar: "التسجيل الاستثماري للمستثمر الأجنبي في السعودية | الخطوات والمستندات",
        en: "MISA Investment Registration in Saudi Arabia | Steps & Documents",
        zh: "沙特投资部（MISA）投资登记｜外国投资者办理流程与材料" }[lang]
    : service?.slug === "corporate-banking"
      ? { ar: "فتح حساب بنكي للشركات في السعودية | المتطلبات والمستندات",
          en: "Open a Corporate Bank Account in Saudi Arabia | Requirements",
          zh: "沙特企业银行开户｜条件与所需材料" }[lang]
    : service?.slug === "contract-drafting"
      ? { ar: "عقد تأسيس واتفاقية شركاء لشركة سعودية | جسور الاستثمار",
          en: "Saudi LLC Articles & Shareholder Agreement Drafting",
          zh: "沙特公司章程与股东协议：条款须一致" }[lang]
    : service?.slug === "investment-funds"
      ? { ar: "صندوق استثماري في السعودية؟ ابدأ بفحص الأهلية",
          en: "Saudi Investment Fund? Start With CMA Eligibility",
          zh: "在沙特设立投资基金：先确认CMA牌照路径" }[lang]
    : service?.slug === "company-formation"
      ? { ar: "تأسيس شركة في السعودية للأجانب | الخطوات والمستندات",
          en: "Company Formation in Saudi Arabia for Foreign Investors | Steps",
          zh: "外国投资者在沙特设立公司｜流程与材料" }[lang]
    : undefined;
  const title = intentTitle ?? (service
    ? `${service.title[lang]} ${lang === "ar" ? "في السعودية" : lang === "zh" ? "｜沙特阿拉伯" : "in Saudi Arabia"} | ${copy[lang].brand}`
    : {
        ar: "تأسيس شركة أجنبية في السعودية من جدة | جسور الاستثمار",
        en: "Foreign Company Formation in Saudi Arabia | Jusur Investment",
        zh: "沙特公司注册与外国投资者服务｜聚桥投资",
      }[lang]);
  const intentDescription = service?.slug === "misa-license"
    ? { ar: "نتولى طلب التسجيل الاستثماري لدى وزارة الاستثمار (رخصة MISA سابقًا) من تجهيز الملف إلى الشهادة، بنطاق مكتوب ومتابعة واضحة.",
        en: "We handle your Saudi investment registration (formerly the MISA licence) from file preparation to certificate, with a written scope.",
        zh: "了解外国投资者向沙特投资部（MISA）办理投资登记的流程、不同投资者所需材料，以及因业务活动而异的审批要求。" }[lang]
    : service?.slug === "contract-drafting"
      ? { ar: "عقد تأسيس واتفاقية شركاء لشركة سعودية | جسور الاستثمار",
          en: "Saudi LLC Articles & Shareholder Agreement Drafting",
          zh: "沙特公司章程与股东协议：条款须一致" }[lang]
    : service?.slug === "investment-funds"
      ? { ar: "صندوق استثماري في السعودية؟ ابدأ بفحص الأهلية",
          en: "Saudi Investment Fund? Start With CMA Eligibility",
          zh: "在沙特设立投资基金：先确认CMA牌照路径" }[lang]
    : service?.slug === "corporate-banking"
      ? { ar: "نجهّز ملف حساب شركتك البنكي ونرافقك حتى قرار البنك: المستندات ومتطلبات الامتثال، دون وعد بفتح الحساب.",
          en: "We prepare your company's bank file and support you through the bank's decision: documents and KYC, with no promise of approval.",
          zh: "准备公司开户材料并跟进银行审核：文件与合规要求讲清，不承诺开户结果。" }[lang]
    : service?.slug === "contract-drafting"
      ? { ar: "صياغة عقد التأسيس واتفاقية الشركاء بحيث يتوافقان ولا يتعارضان، بتنسيق مع محامٍ مرخص وبنود حماية واضحة للطرفين.",
          en: "Articles of association and a shareholder agreement that match, coordinated with a licensed Saudi lawyer, with clear protection clauses.",
          zh: "章程与股东协议起草并与持牌沙特律师协调：哪些条款必须写进章程，中文逐条说明。" }[lang]
    : service?.slug === "investment-funds"
      ? { ar: "إدارة الصناديق وطرحها نشاط منظم بترخيص هيئة السوق المالية: نفهم نوع صندوقك ونرشدك إلى المسار المرخص المناسب.",
          en: "Fund management and offerings are CMA-regulated: understand your fund type and the licensed route before committing to a structure.",
          zh: "基金管理与发行受资本市场管理局监管：先明确基金类型与持牌路径，再谈结构。" }[lang]
    : service?.slug === "company-formation"
      ? { ar: "خطوات تأسيس شركة في السعودية للمستثمر الأجنبي: اختر بين شركة محلية وفرع أجنبي، وجهّز مستندات التأسيس، وتعرّف على ما بعد إصدار السجل.",
          en: "Compare a Saudi subsidiary and a foreign branch, prepare incorporation documents, and see what to do after commercial registration.",
          zh: "比较沙特本地子公司与外国公司分支机构，了解设立材料及取得商业登记后的事项。" }[lang]
    : undefined;
  const description =
    intentDescription || service?.summary[lang] ||
    {
      ar: "من التسجيل الاستثماري إلى السجل التجاري والحساب البنكي: خطوات ومستندات وباقات بأسعار ظاهرة، واستشارة مجانية عبر واتساب من جدة.",
      en: "From MISA investment registration to commercial registration and banking: steps, documents, openly priced packages, free WhatsApp consultation.",
      zh: "从MISA投资注册到商业登记与银行开户：流程、材料与价格透明的套餐，WhatsApp免费咨询，中文沟通。",
    }[lang];
  const canonical = siteUrl + localizedPath(lang, path);
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        ar: siteUrl + path,
        en: siteUrl + localizedPath("en", path),
        "zh-Hans": siteUrl + localizedPath("zh", path),
        "x-default": siteUrl + path,
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: copy[lang].brand,
      type: "website",
      locale: { ar: "ar_SA", en: "en_US", zh: "zh_CN" }[lang],
      images: [{url:siteUrl+"/media/riyadh-monochrome.webp",width:1600,height:1067,alt:"Jusur Investment — Saudi Arabia"}],
    },
    twitter: { card: "summary_large_image", title, description, images: [siteUrl+"/media/riyadh-monochrome.webp"] },
    robots: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  };
}

export function packageMetadata(lang: "ar" | "en" | "zh"): Metadata {
  const path = localizedPath(lang, "/packages");
  const titles = {
    ar: "باقات التأسيس: 27,000 و47,000 و77,000–87,000 ر.س | جسور الاستثمار",
    en: "Formation Packages: SAR 27,000 / 47,000 / 77,000–87,000 | Jusur",
    zh: "沙特公司注册套餐价格：服务费与政府费分开｜聚桥投资",
  };
  const descriptions = {
    ar: "قارن باقات تأسيس الشركات والتسجيل الاستثماري: ماذا تشمل كل باقة وماذا تستثني، وأتعاب الخدمة منفصلة عن الرسوم الحكومية.",
    en: "Compare Saudi company-formation packages: what each includes and excludes, with service fees kept separate from government fees.",
    zh: "比较设立套餐包含与不包含的项目：服务费27,000至87,000沙特里亚尔，政府费用单独列明，不做固定人民币换算。",
  };
  const canonical = siteUrl + path;
  return {
    title: titles[lang], description: descriptions[lang],
    alternates: {
      canonical,
      languages: {
        ar: siteUrl + "/packages",
        en: siteUrl + "/en/packages",
        "zh-Hans": siteUrl + "/zh/packages",
        "x-default": siteUrl + "/packages",
      },
    },
    openGraph: { title: titles[lang], description: descriptions[lang], url: canonical, type:"website", locale: {ar:"ar_SA",en:"en_US",zh:"zh_CN"}[lang], images: [{url:siteUrl+"/media/riyadh-monochrome.webp",width:1600,height:1067,alt:"Jusur Investment — Saudi Arabia"}] },
    twitter: { card: "summary_large_image", title: titles[lang], description: descriptions[lang], images: [siteUrl+"/media/riyadh-monochrome.webp"] },
    robots: { index:true, follow:true, "max-snippet": -1 },
  };
}

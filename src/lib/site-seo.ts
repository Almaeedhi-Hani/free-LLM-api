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
    : service?.slug === "company-formation"
      ? { ar: "تأسيس شركة في السعودية للأجانب | الخطوات والمستندات",
          en: "Company Formation in Saudi Arabia for Foreign Investors | Steps",
          zh: "外国投资者在沙特设立公司｜流程与材料" }[lang]
    : undefined;
  const title = intentTitle ?? (service
    ? `${service.title[lang]} ${lang === "ar" ? "في السعودية" : lang === "zh" ? "｜沙特阿拉伯" : "in Saudi Arabia"} | ${copy[lang].brand}`
    : {
        ar: "تأسيس الشركات وخدمات المستثمرين في السعودية | التسجيل الاستثماري",
        en: "Saudi Arabia Company Formation & Investor Services | Investment Registration",
        zh: "沙特公司设立与投资者服务｜投资登记与企业银行开户",
      }[lang]);
  const intentDescription = service?.slug === "misa-license"
    ? { ar: "التسجيل الاستثماري لدى وزارة الاستثمار حل محل الترخيص السابق. تعرّف على خطوات التسجيل والمستندات والموافقات اللازمة بحسب نشاطك.",
        en: "Prepare for MISA investment registration in Saudi Arabia: steps, documents by investor type, and activity-specific approvals.",
        zh: "了解外国投资者向沙特投资部（MISA）办理投资登记的流程、不同投资者所需材料，以及因业务活动而异的审批要求。" }[lang]
    : service?.slug === "company-formation"
      ? { ar: "خطوات تأسيس شركة في السعودية للمستثمر الأجنبي: اختر بين شركة محلية وفرع أجنبي، وجهّز مستندات التأسيس، وتعرّف على ما بعد إصدار السجل.",
          en: "Compare a Saudi subsidiary and a foreign branch, prepare incorporation documents, and see what to do after commercial registration.",
          zh: "比较沙特本地子公司与外国公司分支机构，了解设立材料及取得商业登记后的事项。" }[lang]
    : undefined;
  const description =
    intentDescription || service?.summary[lang] ||
    {
      ar: "دليل الاستثمار وتأسيس الشركات في السعودية: التسجيل الاستثماري لدى MISA، الحسابات البنكية، العقود والإقامة المميزة. متطلبات ورسوم موثّقة بمصادر رسمية.",
      en: "Plan company formation in Saudi Arabia: MISA investment registration, corporate banking, contracts and Premium Residency, with official sources and scoped fee guidance.",
      zh: "了解沙特公司设立、MISA投资登记、企业银行开户、合同及高级居留。提供官方来源、材料清单及明确范围的费用说明。",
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
    },
    twitter: { card: "summary", title, description },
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
    ar: "باقات تأسيس الشركات والتراخيص الاستثمارية في السعودية | خدمات المستثمرين",
    en: "Saudi Company Formation Packages & Fees | Investor Services",
    zh: "沙特公司设立及投资许可服务套餐与价格｜投资者服务",
  };
  const descriptions = {
    ar: "قارن 10 باقات لخدمات تأسيس الشركات والتسجيل الاستثماري والتراخيص التجارية والمهنية. أسعار الخدمة والمزايا والوثائق والاستثناءات واضحة، مع تقييم للأهلية قبل العرض النهائي.",
    en: "Compare 10 Saudi company-formation, investment-registration, trading and professional service packages. Transparent service fees, eligibility, deliverables and exclusions.",
    zh: "比较沙特公司设立、投资登记、贸易及专业服务的十种套餐。了解服务费用、资格、交付内容及不包含的项目。",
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
    openGraph: { title: titles[lang], description: descriptions[lang], url: canonical, type:"website", locale: {ar:"ar_SA",en:"en_US",zh:"zh_CN"}[lang] },
    robots: { index:true, follow:true, "max-snippet": -1 },
  };
}

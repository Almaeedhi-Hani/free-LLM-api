import type { Metadata } from "next";
import { getLocale } from "@/lib/site-language";
import { SOCIAL_PROFILES } from "@/lib/identity";
export const dynamic = "force-dynamic";
const articles = [
  { lang: "العربية", title: "تأسيس شركة أجنبية في السعودية: دليلك العملي من جدة إلى السوق السعودي", url: "https://medium.com/@jusurinvestment/تأسيس-شركة-أجنبية-في-السعودية-دليلك-العملي-من-جدة-إلى-السوق-السعودي-33f5dad093ef" },
  { lang: "English", title: "Company Formation in Saudi Arabia: A Practical Guide for Foreign Investors", url: "https://medium.com/@jusurinvestment/company-formation-in-saudi-arabia-a-practical-guide-for-foreign-investors-83964e9075ad" },
  { lang: "中文", title: "在沙特阿拉伯设立外国公司：外国投资者实用指南", url: "https://medium.com/@jusurinvestment/在沙特阿拉伯设立外国公司-外国投资者实用指南-6269202d1991" },
  { lang: "English", title: "Setting Up a Construction Company in Saudi Arabia as a Foreign Investor", url: "https://medium.com/@jusurinvestment/setting-up-a-construction-company-in-saudi-arabia-as-a-foreign-investor-f88f9bfb95bc" },
  { lang: "English", title: "Setting Up a Logistics Company in Saudi Arabia as a Foreign Investor", url: "https://medium.com/@jusurinvestment/setting-up-a-logistics-company-in-saudi-arabia-as-a-foreign-investor-7bb654352a3a" },
  { lang: "English", title: "Setting Up a Factory in Saudi Arabia as a Foreign Investor", url: "https://medium.com/@jusurinvestment/setting-up-a-factory-in-saudi-arabia-as-a-foreign-investor-2fac5617514a" },
  { lang: "English", title: "Closing or Liquidating a Foreign-Owned Company in Saudi Arabia, Organized", url: "https://medium.com/@jusurinvestment/closing-or-liquidating-a-foreign-owned-company-in-saudi-arabia-organized-cbb46280d487" },
];
const copy = {
  ar: { title: "مقالاتنا الخارجية | جسور الاستثمار", h: "مقالات جسور الاستثمار الخارجية", lead: "مقالات نشرناها خارج موقعنا عن تأسيس الشركات للمستثمرين الأجانب في السعودية، وتابعنا على منصاتنا الرسمية.", profiles: "منصاتنا الرسمية" },
  en: { title: "Our External Articles | Jusur Investment", h: "Jusur Investment external articles", lead: "Articles we published beyond our website on company formation in Saudi Arabia for foreign investors, plus our official profiles.", profiles: "Official profiles" },
  zh: { title: "外部文章 | 聚桥投资", h: "聚桥投资外部文章", lead: "我们在本站之外发布的关于外国投资者在沙特设立公司的文章，以及我们的官方账号。", profiles: "官方账号" },
} as const;
export const generateMetadata = async (): Promise<Metadata> => {
  const t = copy[await getLocale()];
  return { title: t.title, description: t.lead };
};
export default async function ExternalArticlesPage() {
  const t = copy[await getLocale()];
  return (
    <article className="guide-page" style={{ maxWidth: 860, margin: "0 auto", padding: "32px 20px 56px", lineHeight: 1.9 }}>
      <h1>{t.h}</h1>
      <p className="guide-lead" style={{ fontSize: "1.12em" }}>{t.lead}</p>
      <ul>
        {articles.map((a) => (
          <li key={a.url}><span>{a.lang} — </span><a href={a.url} target="_blank" rel="noopener noreferrer">{a.title}</a> <span>(Medium)</span></li>
        ))}
      </ul>
      <h2>{t.profiles}</h2>
      <ul>
        {SOCIAL_PROFILES.map((p) => (
          <li key={p.name}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a></li>
        ))}
      </ul>
    </article>
  );
}

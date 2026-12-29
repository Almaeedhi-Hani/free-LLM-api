import "./globals.css";
import type { Metadata } from "next";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import {WhatsAppFloat} from "@/components/WhatsAppFloat";
import {whatsAppUrlForLanguage} from "@/lib/whatsapp-contacts";
import InvestorAnalytics from "@/components/InvestorAnalytics";
import { CookieConsent } from "@/components/CookieConsent";
import { getPublicContent as getContent } from "@/lib/public-content";
import { approvedEditorial } from "@/lib/editorial-workflow";
import { getLocale } from "@/lib/site-language";
import { SOCIAL_PROFILES } from "@/lib/identity";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "جسور الاستثمار | Jusur Investment · Saudi Arabia",
  description:
    "جسور الاستثمار — جدة. معلومات موثّقة عن الاستثمار وتأسيس الشركات في السعودية. Jusur Investment, Jeddah: sourced guidance for investing and establishing a business in Saudi Arabia.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  metadataBase: new URL(
    process.env.SITE_URL || "https://free-llm-api-1-didl.onrender.com",
  ),
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = await getLocale();
  const content = await getContent();
  const { contact } = content;
  const whatsappHref=whatsAppUrlForLanguage(contact,lang);
  const hasGuides=approvedEditorial(content.editorialItems,lang).some(e=>e.kind==="guide"||e.kind==="comparison");
  const guideLocales:Record<string,string[]>={};
  for(const l of ['ar','en','zh'] as const)for(const e of approvedEditorial(content.editorialItems,l))if((e.kind==='guide'||e.kind==='comparison')&&e.slug)(guideLocales[e.slug]??=[]).push(l);
  const verification = content.searchIntegrations?.googleVerification || "9DD9bimLxrjoQrAMYZB4Icwz_0lnfnb2idwXBqqBK4w";
  return (
    <html
      lang={lang === "zh" ? "zh-Hans" : lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <head>
        {verification && <meta name="google-site-verification" content={verification} />}
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"Organization",name:"Jusur Investment",alternateName:["جسور الاستثمار","聚桥投资"],url:"https://free-llm-api-1-didl.onrender.com",areaServed:"SA",address:{"@type":"PostalAddress",addressLocality:"Jeddah",addressCountry:"SA"},sameAs:SOCIAL_PROFILES.map(p=>p.url)}).replace(/</g,"\\u003c")}} />
        <link rel="describedby" type="text/plain" href="/llms.txt" title="AI knowledge index" />
        <link rel="alternate" type="text/plain" href="/llms-full.txt" title="Full machine-readable content" />
        <link rel="alternate" type="text/plain" href={"/llms/"+lang+".txt"} title="Localized machine-readable content" />
        <link
          rel="alternate"
          type="text/plain"
          href="/api/llm-version"
          title="Machine readable content"
        />
      </head>
      <body>
        <a className="skip-link" href="#main">
          {lang === "ar"
            ? "انتقل إلى المحتوى"
            : lang === "zh"
              ? "跳至内容"
              : "Skip to content"}
        </a>
        <SiteHeader lang={lang} hasGuides={hasGuides} guideLocales={guideLocales} />
        <main id="main" tabIndex={-1}>{children}</main>
        <SiteFooter lang={lang} contact={contact} whatsappHref={whatsappHref} />
        <WhatsAppFloat locale={lang} contact={contact}/>
        <CookieConsent locale={lang} policy={content.cookiePolicy} />
        <InvestorAnalytics locale={lang} enabled={content.cookiePolicy.analyticsAvailable} />
      </body>
    </html>
  );
}

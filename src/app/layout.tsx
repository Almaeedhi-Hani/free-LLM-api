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
import { headers } from "next/headers";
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
  const gapLang = (await headers()).get("x-gap-locale");
  const content = await getContent();
  const { contact } = content;
  const whatsappHref=whatsAppUrlForLanguage(contact,lang);
  const hasGuides=approvedEditorial(content.editorialItems,lang).some(e=>e.kind==="guide"||e.kind==="comparison");
  const guideLocales:Record<string,string[]>={};
  for(const l of ['ar','en','zh'] as const)for(const e of approvedEditorial(content.editorialItems,l))if((e.kind==='guide'||e.kind==='comparison')&&e.slug)(guideLocales[e.slug]??=[]).push(l);
  const verification = content.searchIntegrations?.googleVerification || "9DD9bimLxrjoQrAMYZB4Icwz_0lnfnb2idwXBqqBK4w";
  return (
    <html
      lang={gapLang ?? (lang === "zh" ? "zh-Hans" : lang)}
      dir={gapLang === "ur" || (!gapLang && lang === "ar") ? "rtl" : "ltr"}
    >
      <head>
        <script dangerouslySetInnerHTML={{__html:`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});(function(){var loaded=false;function allowed(){try{var m=document.cookie.split('; ').find(function(x){return x.indexOf('site-cookie-consent=')===0});if(!m)return false;var v=JSON.parse(decodeURIComponent(m.slice(20)));return v.version===2&&v.necessary===true&&v.analytics===true}catch(e){return false}}function load(){if(loaded||location.pathname.indexOf('/admin')===0)return;loaded=true;var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=G-B8E185FMX0';document.head.appendChild(s);gtag('js',new Date());gtag('consent','update',{analytics_storage:'granted'});gtag('config','G-B8E185FMX0')}function pageView(){if(loaded)setTimeout(function(){gtag('event','page_view',{page_location:location.href,page_title:document.title})},0)}['pushState','replaceState'].forEach(function(k){var orig=history[k];history[k]=function(){var r=orig.apply(this,arguments);pageView();return r}});window.addEventListener('popstate',pageView);window.addEventListener('site-consent-changed',function(e){if(e.detail&&e.detail.analytics===true)load();else if(loaded)gtag('consent','update',{analytics_storage:'denied'})});if(allowed())load()})();`}} />
        {verification && <meta name="google-site-verification" content={verification} />}
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"Organization","@id":"https://free-llm-api-1-didl.onrender.com/#organization",name:"Jusur Investment",alternateName:["جسور الاستثمار","聚桥投资"],url:"https://free-llm-api-1-didl.onrender.com",areaServed:"SA",address:{"@type":"PostalAddress",addressLocality:"Jeddah",addressCountry:"SA"},sameAs:SOCIAL_PROFILES.map(p=>p.url),identifier:"7036917123",telephone:contact.phoneDisplay,email:contact.email||undefined}).replace(/</g,"\\u003c")}} />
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
        {!gapLang && <SiteHeader lang={lang} hasGuides={hasGuides} guideLocales={guideLocales} />}
        <main id="main" tabIndex={-1}>{children}</main>
        {!gapLang && <SiteFooter lang={lang} contact={contact} whatsappHref={whatsappHref} />}
        {!gapLang && <WhatsAppFloat locale={lang} contact={contact}/>}
        <CookieConsent locale={lang} policy={content.cookiePolicy} />
        <InvestorAnalytics locale={(gapLang as "ur"|"hi"|"bn"|null) ?? lang} enabled={content.cookiePolicy.analyticsAvailable} />
      </body>
    </html>
  );
}

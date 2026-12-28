"use client";
import { usePathname } from "next/navigation";
import {guideLanguageUnavailable} from '@/lib/guide-language';
import {CONSENT_NAME,allowsLanguagePreference} from "@/lib/investor-events";
export function LanguageSwitcher({ locale = "ar",guideLocales }: { locale?: string;guideLocales?:Record<string,string[]> }) {
  const pathname = usePathname();
  const path = pathname.replace(/^\/(ar|en|zh|ur|hi|bn)(?=\/|$)/, "") || "/";
  const gapKnown=["/","/packages","/guides/company-formation-cost","/services/company-formation","/services/misa-license","/services/corporate-banking","/services/contract-drafting","/guides/remote-company-setup","/guides/purchasing-power-saudi-arabia","/guides/investor-guide"].includes(path);
  const missingLabel=locale==='ar'?'النسخة اللغوية قيد الإعداد':locale==='zh'?'此语言版本正在准备中':'This language version is being prepared';
  return (
    <div className="language-switch" aria-label="اختر اللغة / Choose language / 选择语言">
      {["ar", "en", "zh", "ur", "hi", "bn"].map((lang) => {
        const missing=guideLanguageUnavailable(pathname,lang,locale,guideLocales);
        return (
        <a
          key={lang}
          lang={lang}
          aria-current={locale === lang ? "true" : undefined}
          aria-disabled={missing||undefined}
          title={missing?missingLabel:undefined}
          onClick={missing?undefined:() => { const consent=document.cookie.split("; ").find(x=>x.startsWith(CONSENT_NAME+"="))?.slice(CONSENT_NAME.length+1); if(allowsLanguagePreference(consent))document.cookie = `site-language=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`; }}
          href={missing?undefined:lang === "ar" ? (path==='/'?'/?lang=ar':path) : (lang==="ur"||lang==="hi"||lang==="bn")&&!gapKnown ? `/${lang}` : `/${lang}${path === "/" ? "" : path}`}
        >
          {lang === "zh" ? "中文" : lang === "ar" ? "العربية" : lang === "ur" ? "اردو" : lang === "hi" ? "हिन्दी" : lang === "bn" ? "বাংলা" : "English"}
        </a>
      )})}
    </div>
  );
}

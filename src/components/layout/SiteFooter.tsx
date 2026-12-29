import {localizedPath, type Locale} from "@/lib/site-language";
import CookieSettingsButton from "@/components/CookieSettingsButton";
import NextStepCard from "./NextStepCard";
import NonHomeFooterCard from "./NonHomeFooterCard";
import {copy,services} from "@/lib/service-catalog";
import {IDENTITY,SOCIAL_PROFILES} from "@/lib/identity";
import type {getContent} from "@/lib/content-store";
type Contact=Awaited<ReturnType<typeof getContent>>["contact"];

export default function SiteFooter({lang,contact,whatsappHref}:{lang:Locale;contact:Contact;whatsappHref:string|null}) {
  const t=copy[lang];
  const serviceList=services;
  // Display-only directional marks are not valid digits in a telephone URI.
  const dialPhone=contact.phone.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"");
  return (
        <footer className="site-footer">
          <NonHomeFooterCard><NextStepCard lang={lang} label={t.contact} whatsappHref={whatsappHref} /></NonHomeFooterCard>
          <div className="footer-top">
            <div>
              <a className="footer-brand" href={localizedPath(lang)}>
                {t.brand}
              </a>
              <p>{t.tagline}</p>
              <p>{IDENTITY.city[lang]}</p>
              <p>{IDENTITY.crLabel[lang]}</p>
            </div>
            <div>
              <h2>{t.nav}</h2>
              <a href={localizedPath(lang,"/faq")}>{lang==="ar"?"الأسئلة الشائعة":lang==="zh"?"常见问题":"FAQs"}</a>
              <a href={localizedPath(lang,"/guides/company-formation-cost")}>{lang==="ar"?"تكلفة تأسيس شركة":lang==="zh"?"设立费用":"Formation cost"}</a>
              <a href={localizedPath(lang,"/guides/jeddah-company-formation")}>{lang==="ar"?"تأسيس شركة في جدة":lang==="zh"?"在吉达设立公司":"Setting up in Jeddah"}</a>
              <a href={localizedPath(lang,"/guides/company-formation-timeline")}>{lang==="ar"?"مدة تأسيس شركة":lang==="zh"?"设立公司时间":"Formation timeline"}</a>
              <a href={localizedPath(lang,"/packages")}>{lang==="ar"?"الباقات":lang==="zh"?"服务套餐":"Packages"}</a>
              {serviceList.map((s) => (
                <a
                  key={s.slug}
                  href={localizedPath(lang, `/services/${s.slug}`)}
                >
                  {s.title[lang]}
                </a>
              ))}
            </div>
            <div>
              <h2>{t.contact}</h2>
              <a dir="ltr" href={`tel:${dialPhone}`}>
                {contact.phoneDisplay}
              </a>
              {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null}
              {whatsappHref&&<a href={whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
              {SOCIAL_PROFILES.map(p=><a key={p.name} href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a>)}
              <a href={localizedPath(lang,"/external-articles")}>{lang==="ar"?"مقالاتنا الخارجية":lang==="zh"?"外部文章":"Our external articles"}</a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>
              © {new Date().getFullYear()} {t.brand}
            </span>
            <span>{t.foot}</span><CookieSettingsButton lang={lang}/>
          </div>
        </footer>
  );
}

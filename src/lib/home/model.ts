import { siteUrl } from "@/lib/site-seo";
import { getLocale, localizedPath } from "@/lib/site-language";
import { copy, services } from "@/lib/service-catalog";
import {getPublicContent as getContent} from "@/lib/public-content";
import {buildFaqEntries,featuredFaqs} from "@/lib/faq-center";
import {IDENTITY} from "@/lib/identity";

/** Server-only homepage data preparation and structured data. */
export async function loadHomeModel() {
  const lang = await getLocale();
  const content = await getContent();
  const t = copy[lang];
  const serviceList = services;
  const allFaqs = buildFaqEntries(content.faqs,lang,{q:t.q,a:t.a});
  const faqItems = featuredFaqs(allFaqs,6);
  const websiteId = siteUrl + "/#website";
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      // One site identity at the domain root; localized pages refer to it.
      ...(lang === "ar" ? [{
        "@type": "WebSite",
        "@id": websiteId,
        name: t.brand,
        url: siteUrl,
        inLanguage: ["ar", "en", "zh-Hans"],
      }] : []),
      {
        "@type": "ProfessionalService",
        "@id": siteUrl + "/#organization",
        name: IDENTITY.name[lang],
        alternateName: [IDENTITY.name.ar, IDENTITY.name.en, IDENTITY.name.zh],
        url: siteUrl,
        telephone: content.contact.phone,
        identifier: {"@type":"PropertyValue",name:"Commercial registration number",value:IDENTITY.crNumber},
        address: {"@type":"PostalAddress",addressLocality:"Jeddah",addressCountry:"SA"},
        areaServed: {"@type":"Country",name:"Saudi Arabia"},
        description: t.intro,
      },
      {
        "@type": "CollectionPage",
        url: siteUrl + localizedPath(lang),
        name: t.brand,
        description: t.intro,
        inLanguage: lang === "zh" ? "zh-Hans" : lang,
        isPartOf: { "@id": websiteId },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: serviceList.map((s, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: s.title[lang],
            url: siteUrl + localizedPath(lang, `/services/${s.slug}`),
          })),
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: faqItems.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
  return {lang, content, t, serviceList, schema, faqItems, allFaqs};
}

export type HomeModel = Awaited<ReturnType<typeof loadHomeModel>>;

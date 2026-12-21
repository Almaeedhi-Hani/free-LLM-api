import ContextualFaq from '@/components/ContextualFaq';
import {getPublicContent as getContent} from "@/lib/public-content";
import { localizedPath } from "@/lib/site-language";
import { siteUrl } from "@/lib/site-seo";
import { packageOffers, packageFeeNote, packageUpdatedAt, packageOfferBySlug, packageOfferUrl } from "@/lib/package-offers";
import type { PackageLocale } from "@/lib/package-offers";
import PackageRequest from "@/components/packages/PackageRequest";
import { PackageDecisionNote } from "@/components/packages/PackageDecisionNote";
import VisiblePackagePricing from "@/components/packages/VisiblePackagePricing";

export default async function PackagesLanding({lang,initialOffer}:{lang:PackageLocale;initialOffer?:string|string[]}) {
  const content = await getContent();
  const url = siteUrl + localizedPath(lang, "/packages");
  const selected=packageOfferBySlug(initialOffer);
  // Each structured offer points to the existing wizard with that offer
  // selected in the server-rendered view. The default category grid is unchanged.
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type":"CollectionPage", "@id": url, url,
        name: {
          ar:"باقات تأسيس الشركات والتسجيل الاستثماري في السعودية",
          en:"Saudi company formation and investment registration packages",
          zh:"沙特公司设立及投资登记服务套餐",
        }[lang],
        inLanguage: lang==="zh"?"zh-Hans":lang,
        dateModified: packageUpdatedAt,
        mainEntity: {
          "@type":"ItemList",
          numberOfItems:packageOffers.length,
          itemListElement:packageOffers.map((offer,i)=>({
            "@type":"ListItem",position:i+1,
            url:packageOfferUrl(url,offer.slug),
            item:{
              "@type":"Service",name:offer.title[lang],
              description:offer.pitch[lang],
              serviceType:offer.title[lang],
              areaServed:{ "@type":"Country",name:"Saudi Arabia" },
              offers:{
                "@type":"Offer",price:offer.price,
                priceCurrency:"SAR",url:packageOfferUrl(url,offer.slug),
                description:packageFeeNote[lang],
              }
            }
          })),
        }
      }
    ]
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
      <VisiblePackagePricing lang={lang} contact={content.contact}/>
      <PackageRequest key={selected?.slug||'all'} lang={lang} initialOffer={selected?.slug}/>
      <PackageDecisionNote lang={lang} items={content.editorialItems} contact={content.contact}/>
      <ContextualFaq lang={lang} service="packages" wrap/>
    </>
  );
}

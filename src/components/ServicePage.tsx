import ContextualFaq from '@/components/ContextualFaq';
import ServiceHeader from "./services/ServiceHeader";
import ServicePreparation from "./services/ServicePreparation";
import ServiceReferences from "./services/ServiceReferences";
import ServiceRelated from "./services/ServiceRelated";
import ServiceNextStep from "./services/ServiceNextStep";
import {loadServiceModel} from "@/lib/services/model";
import PackagePriceBlock from "@/components/PackagePriceBlock";
import AnswerHub from "@/components/AnswerHub";
import { answerHubs } from "@/lib/answer-hubs";

export async function ServicePage({ slug }: { slug: string }) {
  const {lang,t,s,contact,guide,publicAnswer,labels,relatedGuides,contextualGuideSlugs,schema}=await loadServiceModel(slug);
  return (
    <article className="service-detail service-editorial section-wrap investor-service-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <ServiceHeader lang={lang} t={t} s={s} labels={labels} contact={contact} />
      <PackagePriceBlock lang={lang} />
      {answerHubs[slug] && <AnswerHub hub={answerHubs[slug][lang]} />}
      <div className="detail-columns">
      <ServicePreparation lang={lang} labels={labels} guide={guide} publicAnswer={publicAnswer} slug={slug} contextualGuideSlugs={contextualGuideSlugs} />
      <ServiceReferences lang={lang} t={t} s={s} guide={guide} contact={contact} />
      </div>
      <ServiceRelated lang={lang} slug={slug} relatedGuides={relatedGuides} />
      {slug !== "company-formation" && <ContextualFaq lang={lang} service={slug}/>}
      <ServiceNextStep lang={lang} t={t} contact={contact} slug={slug} />
    </article>
  );
}

import SourceReviewDate from "@/components/SourceReviewDate";
import ArrowUpRight from "@/components/ArrowUpRight";
import {whatsAppUrlForLanguage} from "@/lib/whatsapp-contacts";
import type {ServiceModel} from "@/lib/services/model";
export default function ServiceReferences({lang,t,s,guide,contact}:Pick<ServiceModel,"lang"|"t"|"s"|"guide"|"contact">) {
  const whatsapp=whatsAppUrlForLanguage(contact,lang);
  const links=guide.references.map(ref => (
    <a key={ref.url} href={ref.url} target="_blank" rel="noopener noreferrer">
      {ref.label} <ArrowUpRight />
    </a>
  ));
  return <>
        <aside id="service-references" className="source-panel service-reference-panel">
          <h2>{t.sources}</h2>
          <p>{t.sourceNote}</p>
          <a href={s.source} target="_blank" rel="noopener noreferrer">
            {s.authority} <ArrowUpRight />
          </a>
          {s.slug === "company-formation" ? <details>
            <summary>{lang === "ar" ? "عرض المراجع الرسمية" : lang === "zh" ? "查看官方来源" : "Show official references"}</summary>
            {links}
          </details> : links}
          <SourceReviewDate lang={lang} scope={s.slug} />
          {whatsapp&&<a
            className="action-primary"
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.contact} <ArrowUpRight />
          </a>}
        </aside>
  </>;
}

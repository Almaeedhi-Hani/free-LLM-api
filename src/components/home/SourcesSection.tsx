import SourceReviewDate from "@/components/SourceReviewDate";
import {concisePublicText} from '@/lib/concise-public-text';
import FaqExplorer from '@/components/FaqExplorer';
import {localizedPath} from "@/lib/site-language";
import LegacyFaqAnchor from "@/components/LegacyFaqAnchor";
import ArrowUpRight from "@/components/ArrowUpRight";
import { services } from "@/lib/service-catalog";
import type { HomeModel } from "@/lib/home/model";

export default function SourcesSection({lang, t, content, faqItems, allFaqs}: Pick<HomeModel, "lang" | "t" | "content" | "faqItems" | "allFaqs">) {
  return (
    <>
      <section id="sources" className="section-wrap sources-section">
        <div>
          <p className="eyebrow">{t.sources}</p>
          <h2>{t.faq}</h2>
          <FaqExplorer lang={lang} compact entries={[...faqItems,...allFaqs.filter(f=>!faqItems.some(x=>x.id===f.id))]} hubHref={localizedPath(lang,'/faq')}/>
          <LegacyFaqAnchor anchors={allFaqs.map(f=>f.id)} href={localizedPath(lang,'/faq')}/>
        </div>
        <aside className="source-panel">
          <span className="source-mark"><ArrowUpRight /></span>
          <h3>{t.sources}</h3>
          <p>{t.sourceNote}</p>
          {services.map((s) => (
            <a
              key={s.slug}
              href={s.source}
              target="_blank"
              rel="noopener noreferrer"
            >
              {s.authority}
              <span><ArrowUpRight /></span>
            </a>
          ))}
          <SourceReviewDate lang={lang} scope="home" />
        </aside>
      </section>
      {lang === "ar" && content.goldenParagraph && (
        <section className="editorial-note section-wrap">
          <h2>{t.adminContent}</h2>
          <p>{concisePublicText(content.goldenParagraph,lang)}</p>
        </section>
      )}
    </>
  );
}

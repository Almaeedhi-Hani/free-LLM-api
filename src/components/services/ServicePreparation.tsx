import {publicServiceBrief} from "@/lib/public-service-brief";
import CompactFormationGuide from "./CompactFormationGuide";
import {contextualServiceParts} from '@/lib/service-context-links';
import {localizedPath} from '@/lib/site-language';
import {decisionPrompts,investmentAuthorityNoteFor} from "@/lib/service-guides";
import type {ServiceModel} from "@/lib/services/model";
export default function ServicePreparation({lang,labels,guide,slug,contextualGuideSlugs,publicAnswer}:Pick<ServiceModel,"lang"|"labels"|"guide"|"slug"|"contextualGuideSlugs"|"publicAnswer">) {
  if (slug === "company-formation") return <CompactFormationGuide lang={lang} guide={guide} labels={labels} contextualGuideSlugs={contextualGuideSlugs} />;
  const brief = publicServiceBrief[slug];
  const authorityNote=investmentAuthorityNoteFor(slug,lang);
  const linked=(field:Parameters<typeof contextualServiceParts>[2],copy:string)=>contextualServiceParts(slug,lang,field,copy,contextualGuideSlugs).map((part,i)=>part.route?<a key={i} data-service-context={field} href={localizedPath(lang,part.route)}>{part.text}</a>:part.text);
  return <>
        <section className="investor-guide-body" data-brief-service>
          {authorityNote&&<div data-investment-authority-note>
            <p>{authorityNote.text}</p>
            <p><a href={authorityNote.registration.url}>{authorityNote.registration.label}</a>{" · "}<a href={authorityNote.history.url}>{authorityNote.history.label}</a></p>
          </div>}
          <h2 id="service-preparation">{labels.prepare}</h2>
          <p>{labels.checklist}</p>
          <div className="investor-preparation-list">{(brief?.prepare ?? guide.prepare).map((step, i) => (
            <div className="detail-step" key={i}>
              <span>0{i + 1}</span>
              <div>
                <p>{linked('prepare',step[lang])}</p>
              </div>
            </div>
          ))}</div>
          <h2 id="service-insight">{labels.insight}</h2>
          {(brief?.insight ?? [guide.insight]).map((block,i) => <p key={i}>{linked('insight',block[lang])}</p>)}
          <div className="guide-budget">
            <h2 id="service-budget">{labels.budget}</h2>
            {(brief?.budget ?? [guide.budget]).map((block,i) => <p key={i}>{linked('budget',block[lang])}</p>)}
          </div>
          <section id="service-decisions" className="service-decision-checklist">
            <p className="eyebrow">{lang === "ar" ? "راجع قبل التقديم" : lang === "zh" ? "申请前核对" : "CHECK BEFORE APPLYING"}</p>
            <h2>{lang === "ar" ? "ثلاثة أسئلة تستحق الإجابة" : lang === "zh" ? "三个值得回答的问题" : "Three questions worth answering"}</h2>
            <ol>{decisionPrompts[slug].map((prompt, i) => <li key={i}><span>{String(i + 1).padStart(2, "0")}</span><p>{prompt[lang]}</p></li>)}</ol>
            <p className="service-decision-disclaimer">{lang === "ar" ? "قائمة إرشادية للتحضير وليست قائمة متطلبات رسمية أو استشارة قانونية." : lang === "zh" ? "本清单仅供准备参考，不属于官方要求或法律意见。" : "Planning prompts only; not an official requirements list or legal advice."}</p>
          </section>
          <h2 id="service-question">{labels.question}</h2>
          <h3>{guide.q[lang]}</h3>
          <p data-service-answer>{linked('answer',publicAnswer)}</p>
          <a href="#service-consultation">{lang === "ar" ? "تحتاج جوابًا لحالتك؟ اطلب استشارة" : lang === "zh" ? "想了解您的具体情况？咨询我们" : "Need an answer for your situation? Ask for a consultation"}</a>
        </section>
  </>;
}

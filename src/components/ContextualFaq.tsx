import FaqExplorer from '@/components/FaqExplorer';
import {getPublicContent} from '@/lib/public-content';
import {copy} from '@/lib/service-catalog';
import {localizedPath,type Locale} from '@/lib/site-language';
import {buildFaqEntries,faqLabels,faqTopicForContext,featuredFaqs,type FaqEntry} from '@/lib/faq-center';

export default async function ContextualFaq({lang,service,hint,entries,wrap=false}:{lang:Locale;service?:string;hint?:string;entries?:FaqEntry[];wrap?:boolean}){
 const all=entries??buildFaqEntries((await getPublicContent()).faqs,lang,{q:copy[lang].q,a:copy[lang].a});
 if(!all.length)return null;
 const topic=faqTopicForContext(service,hint);
 const related=topic!=='all'&&all.some(e=>e.topic===topic);
 const initialTopic=related?topic:'all';
 const first=featuredFaqs(all,6),ordered=[...first,...all.filter(e=>!first.includes(e))];
 const title=related?{ar:'أسئلة مرتبطة بهذا الموضوع',en:'Questions about this topic',zh:'与本主题相关的问题'}[lang]:faqLabels[lang].title;
 return <section className={wrap?'section-wrap service-related':'service-related'} aria-label={title}>
  <h2>{title}</h2>
  <FaqExplorer entries={ordered} lang={lang} compact distinctDefaultAnswers={lang==='ar'&&service==='misa-license'} initialTopic={initialTopic} hubHref={localizedPath(lang,'/faq')}/>
 </section>;
}

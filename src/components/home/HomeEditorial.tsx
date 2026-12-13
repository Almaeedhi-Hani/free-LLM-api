import {DiscoveryLink} from "@/components/discovery/DiscoveryCard";
import {localizedPath} from "@/lib/site-language";
import {approvedEditorial} from "@/lib/editorial-workflow";
import {editorialAnchor} from "@/lib/publication-anchors";
import type {HomeModel} from "@/lib/home/model";

const guidance={
  ar:{title:"حدّد خطوتك قبل التقديم",lead:"جهّز نشاطك وصفة المستثمر ومرحلتك الحالية. نساعدك في تحديد المسار والمستندات المناسبة لحالتك.",cta:"اطلب استشارة عن مسارك",more:"تصفح الأدلة"},
  en:{title:"Choose your next step",lead:"Bring your activity, investor status and current stage. An adviser can help you identify the route and documents to prepare.",cta:"Ask an adviser about your route",more:"Browse guides"},
  zh:{title:"明确下一步再提交",lead:"说明业务、投资者身份及当前阶段。顾问可协助明确办理路径和所需材料。",cta:"咨询适合您的路径",more:"查看指南"},
};

export default function HomeEditorial({lang, content}: Pick<HomeModel, "lang" | "content">) {
  const articles=approvedEditorial(content.editorialItems,lang);
  const anchors=articles.filter(item=>item.target==="/"&&(item.kind==="home"||item.kind==="trust"));
  const g=guidance[lang];
  return (
    <section className="section-wrap editorial-note" data-short-decision="home">
      {anchors.map(item=><span key={item.id} id={editorialAnchor(item.id)}/>)}
      <h2>{g.title}</h2>
      <p>{g.lead}</p>
      <DiscoveryLink href="#contact" title={g.cta}/>
      {articles.some(item=>item.kind==="guide"||item.kind==="comparison")&&
        <DiscoveryLink href={localizedPath(lang,"/insights")} title={g.more}/>}
    </section>
  );
}

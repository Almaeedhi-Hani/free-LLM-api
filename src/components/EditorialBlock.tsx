import {editorialAnchor} from "@/lib/publication-anchors";
import type { EditorialItem,EditorialKind,EditorialLocale } from "@/lib/editorial-workflow";
import {approvedEditorial} from "@/lib/editorial-workflow";
import {topicRelatedLiveNodes,siteTopicPath} from "@/lib/content-tree";
import {localizedPath} from "@/lib/site-language";
import {DiscoveryLink} from "@/components/discovery/DiscoveryCard";
/** Editorial placements reuse existing site classes and do not alter original cards. */
export function EditorialBlock({items,lang,kind,target,inside=false}:{items:EditorialItem[]|undefined;lang:EditorialLocale;kind:EditorialKind;target:string;inside?:boolean}){
 const active=approvedEditorial(items,lang,kind,target);
 if(active.length===0)return null;
 return <section className={inside?"service-context-band":"editorial-note section-wrap"} aria-label={lang==='ar'?'محتوى تحريري وإرشادي':lang==='zh'?'编辑与参考资料':'Editorial guidance'}>
  {active.map(e=><article key={e.id} id={editorialAnchor(e.id)}>
   <h2>{e.title}</h2><p>{e.summary}</p>
   {e.body.split(/\n\s*\n/).filter(Boolean).map((p,i)=><p key={i}>{p}</p>)}
   {(e.sections||[]).map((section,i)=><section key={i}><h2>{section.h2}</h2><p>{section.body}</p>{(section.subsections||[]).map((sub,j)=><div key={j}><h3>{sub.h3}</h3><p>{sub.body}</p></div>)}</section>)}
   {e.internal_links?.filter((link,index,all)=>{
     const route=siteTopicPath(link.node_id);
     if(!route||route===target||route==='/services/'+target||all.findIndex(other=>other.node_id===link.node_id)!==index)return false;
     if(route==='/insights'&&!approvedEditorial(items,lang).some(a=>a.kind==='guide'||a.kind==='comparison'))return false;
     return true;
   }).slice(0,4).map(link=><DiscoveryLink key={link.node_id} href={localizedPath(lang,siteTopicPath(link.node_id)!)} title={link.anchor}/>)}
   {(!e.internal_links||e.internal_links.length===0)&&e.topic_node_id&&topicRelatedLiveNodes(e.topic_node_id).filter(node=>node.route!==target&&node.route!=='/services/'+target&&(node.route!=='/insights'||approvedEditorial(items,lang).some(a=>a.kind==='guide'||a.kind==='comparison'))).slice(0,3).map(node=><DiscoveryLink key={node.id} href={localizedPath(lang,node.route!)} title={node.primary_keyword[lang]}/>)}
   {e.risk_level==='high'&&e.approval_method==='automated'&&e.source_verification!=='independently_checked'&&<p><small>{lang==='ar'?'التفاصيل التنظيمية قيد التحقق.':lang==='zh'?'监管细节尚在核实。':'Regulatory details are being checked.'}</small></p>}
   {Array.from(new Set(e.approval_method==='automated'?(e.cited_sources||[]):(e.verified_sources||[]))).map((url,i)=><p key={url}><a href={url} target="_blank" rel="noopener noreferrer nofollow">{e.source_verification==='independently_checked'||e.approval_method==='human'?(lang==='ar'?'المصدر':lang==='zh'?'来源':'Source'):(lang==='ar'?'مرجع مرتبط':lang==='zh'?'相关参考资料':'Related reference')} {i+1}</a></p>)}
  </article>)}
 </section>;
}

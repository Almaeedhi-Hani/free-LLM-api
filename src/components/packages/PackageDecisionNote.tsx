import {DiscoveryLink} from "@/components/discovery/DiscoveryCard";
import {approvedEditorial,type EditorialItem} from "@/lib/editorial-workflow";
import type {PackageLocale} from "@/lib/package-offers";
import {editorialAnchor} from "@/lib/publication-anchors";
import {localizedPath} from "@/lib/site-language";
import {whatsAppServiceInquiry} from "@/lib/whatsapp-contacts";

const copy={
  ar:{service:"باقات التأسيس",title:"ما الذي يشمله سعر الباقة؟",fee:"الأسعار بالريال السعودي: هذه الباقة بهذا السعر.",exclude:"ما تشمله كل باقة وما تستثنيه مكتوب في نطاقها.",scope:"نراجع النشاط وصفة المستثمر والموافقات، ونحدد الباقة وسعرها والدفعات في عرض مكتوب قبل الالتزام.",cta:"استشرنا قبل اختيار الباقة"},
  en:{service:"company formation packages",title:"What is included in the package price?",fee:"Prices in SAR: one package, one price.",exclude:"What each package includes and excludes is written in its scope.",scope:"We check activity, investor status and approvals. A written quote confirms the package, its price and payments before you commit.",cta:"Ask an adviser before choosing"},
  zh:{service:"公司设立套餐",title:"套餐价格包含哪些内容？",fee:"标价以沙特里亚尔计：一个套餐一个价格。",exclude:"每款套餐包含与不包含的项目均在范围中书面列明。",scope:"我们核对业务、投资者身份和审批要求，并在委托前书面确认套餐、价格及付款安排。",cta:"选择套餐前咨询顾问"},
};
export function PackageDecisionNote({lang,items,contact}:{lang:PackageLocale;items:EditorialItem[];contact:Parameters<typeof whatsAppServiceInquiry>[0]}) {
  const c=copy[lang];
  const href=whatsAppServiceInquiry(contact,lang,c.service)||localizedPath(lang)+"#contact";
  const anchors=approvedEditorial(items,lang,"packages","/packages");
  return <section className="editorial-note section-wrap" data-short-decision="packages">
    {anchors.map(item=><span key={item.id} id={editorialAnchor(item.id)}/>)}
    <h2>{c.title}</h2>
    <p>{c.fee}</p>
    <p>{c.exclude}</p>
    <p>{c.scope}</p>
    <DiscoveryLink href={href} title={c.cta}/>
  </section>;
}

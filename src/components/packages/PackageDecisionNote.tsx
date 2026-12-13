import {DiscoveryLink} from "@/components/discovery/DiscoveryCard";
import {approvedEditorial,type EditorialItem} from "@/lib/editorial-workflow";
import type {PackageLocale} from "@/lib/package-offers";
import {editorialAnchor} from "@/lib/publication-anchors";
import {localizedPath} from "@/lib/site-language";
import {whatsAppServiceInquiry} from "@/lib/whatsapp-contacts";

const copy={
  ar:{service:"باقات التأسيس",title:"ما الذي يشمله سعر الباقة؟",fee:"الأسعار بالريال السعودي، وهي أتعاب خدماتنا المهنية فقط. الخصم يخص أتعابنا وحدها.",exclude:"الرسوم الحكومية والضرائب ورأس المال وتكاليف الأطراف الأخرى منفصلة.",scope:"نراجع النشاط وصفة المستثمر والموافقات، ونحدد النطاق والأتعاب والدفعات في عرض مكتوب قبل الالتزام.",cta:"استشرنا قبل اختيار الباقة"},
  en:{service:"company formation packages",title:"What is included in the package price?",fee:"Prices in SAR cover our professional fees only. Any discount applies only to those fees.",exclude:"Government and authority charges, taxes, capital and third-party costs are separate.",scope:"We check activity, investor status and approvals. A written quote confirms scope, fees and payments before you commit.",cta:"Ask an adviser before choosing"},
  zh:{service:"公司设立套餐",title:"套餐价格包含哪些费用？",fee:"标价以沙特里亚尔计，仅包含我们的专业服务费；折扣只适用于该服务费。",exclude:"政府及主管部门收费、税费、资本金与第三方费用另计。",scope:"我们核对业务、投资者身份和审批要求，并在委托前书面确认范围、费用及付款安排。",cta:"选择套餐前咨询顾问"},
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

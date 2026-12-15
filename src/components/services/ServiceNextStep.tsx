import ArrowUpRight from "@/components/ArrowUpRight";
import {DiscoveryLink} from "@/components/discovery/DiscoveryCard";
import {localizedPath} from "@/lib/site-language";
import {whatsAppServiceInquiry} from "@/lib/whatsapp-contacts";
import {services, type Text} from "@/lib/service-catalog";
import type {ServiceModel} from "@/lib/services/model";
const prepareForInquiry:Record<string,Text>={
  "misa-license": {
    ar:"يكفي أن تذكر النشاط المقترح، صفة المستثمر، وهل لديك شركة قائمة خارج السعودية.",
    en:"Start with your proposed activity, investor type and whether you already have a foreign company.",
    zh:"先说明拟开展的业务、投资者类型及是否已有境外公司。",
  },
  "company-formation": {
    ar:"اذكر النشاط، عدد الشركاء والمرحلة الحالية. إذا لم تحدد الشكل القانوني، اذكر ذلك في الاستفسار.",
    en:"Share the proposed activity, number of shareholders and current stage. It is fine if you have not chosen a legal structure.",
    zh:"说明拟开展的业务、股东人数及目前阶段；尚未确定公司形式也可以咨询。",
  },
  "contract-drafting": {
    ar:"اذكر نوع العقد أو مسألة الحوكمة، وهل تحتاج صياغة جديدة أم مراجعة مسودة. لا ترسل الوثائق السرية في أول رسالة.",
    en:"Tell us the contract type or governance question, and whether you need a new draft or a review. Leave confidential documents out of your first message.",
    zh:"请说明合同类型或公司治理问题，以及您需要起草新合同还是审阅现有草稿。首次联系请勿发送保密文件。",
  },
  "corporate-banking": {
    ar:"إذا كان لشركتك سجل تجاري سعودي، اذكر ما إذا كان لديها مفوّض للتوقيع. وإذا لم يكن لديها سجل سعودي، اذكر ما إذا كان لديها عقد أو مشروع في المملكة. لا ترسل أرقام الهوية أو المستندات في أول رسالة.",
    en:"If your company has a Saudi commercial registration, say whether you have an authorised signatory. If it does not, tell us whether the company has a contract or project in Saudi Arabia. Do not send IDs or documents in the first message.",
    zh:"若公司已有沙特商业登记，请说明是否已有授权签字人；若没有，请说明公司在沙特是否有合同或项目。首次联系请勿发送身份证件号码或文件。",
  },
};

export default function ServiceNextStep({lang,t,contact,slug}:Pick<ServiceModel,"lang"|"t"|"contact"|"slug">) {
  const service=services.find(entry=>entry.slug===slug);
  const brief=prepareForInquiry[slug];
  const whatsapp=whatsAppServiceInquiry(contact,lang,service?.title[lang]||"");
  const channelLabel=lang==="ar"?"اطلب استشارة عبر واتساب":lang==="zh"?"通过 WhatsApp 申请咨询":"Request a consultation on WhatsApp";
  return <>
      <div id="service-consultation" className="service-next-step">
        <div>
          <span>{lang === "ar" ? "الخطوة التالية" : lang === "zh" ? "下一步" : "NEXT STEP"}</span>
          <h2>{brief ? (lang==="ar"?"ماذا تذكر في أول استفسار؟":lang==="zh"?"首次咨询需要说明什么？":"What to include in your first inquiry") : lang === "ar" ? "حوّل الأسئلة إلى خطة واضحة." : lang === "zh" ? "将问题转化为清晰的计划。" : "Turn questions into a clear plan."}</h2>
          <p>{brief?.[lang] ?? (lang === "ar" ? "شاركنا نشاطك وجنسية المستثمر والمرحلة الحالية لتحديد نقاط التحقق قبل بدء الإجراءات." : lang === "zh" ? "提供业务活动、投资者国籍及当前阶段，明确申请前需核实的事项。" : "Share your activity, investor nationality and current stage to identify the checks needed before you proceed.")}</p>
        </div>
        <div className="investor-next-actions">{whatsapp&&<a className="action-primary" href={whatsapp} target="_blank" rel="noopener noreferrer">{service ? channelLabel : t.contact} <ArrowUpRight /></a>}
        {slug==="corporate-banking"
          ? <DiscoveryLink icon="bank" href="#service-budget" title={lang==="ar"?"ما الرسوم التي تسأل عنها البنك؟":lang==="zh"?"需要向银行确认哪些账户费用？":"What account fees should you ask about?"}/>
          : slug==="contract-drafting" ? null
          : <DiscoveryLink icon="comparison" href={localizedPath(lang, "/packages")+"?from="+encodeURIComponent(localizedPath(lang,"/services/"+slug))} title={lang==="ar"?"قارن باقات التأسيس والأسعار":lang==="zh"?"比较设立套餐与费用":"Compare formation packages and fees"}/>}
        </div>
      </div>
  </>;
}

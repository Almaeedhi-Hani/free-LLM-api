/** Shared, URL-safe WhatsApp advisor numbers. No customer information is sent. */
export type WhatsAppLanguage='ar'|'en'|'zh';
export type WhatsAppAdvisorProfile={name:string;title:string};
export type WhatsAppContact={
  whatsapp:string;
  whatsappNumbers?:Partial<Record<WhatsAppLanguage,string>>;
  /** Optional display names and job titles per speaking language. */
  whatsappAdvisors?:Partial<Record<WhatsAppLanguage,WhatsAppAdvisorProfile>>;
};
/** Used by the admin UI and server: no markup, control characters or bidi overrides. */
export function validWhatsAppAdvisorField(value:unknown,maxLength:number):boolean{
 if(typeof value!=='string')return false;
 const trimmed=value.trim();
 return trimmed.length<=maxLength&&!/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e]/i.test(trimmed);
}
/** An international number, with country code, 8-15 digits. */
export function normalizeWhatsAppNumber(input:unknown):string|null{
 if(typeof input!=='string')return null;
 const trimmed=input.trim();
 if(!trimmed||!/^[+]?[\d\s()-]+$/.test(trimmed))return null;
 const digits=trimmed.replace(/[\s()+-]/g,'');
 return /^[1-9]\d{7,14}$/.test(digits)?digits:null;
}
export function defaultWhatsAppNumber(contact:WhatsAppContact):string|null{
 const match=/^https:\/\/wa\.me\/([1-9]\d{7,14})(?:\?[^#]*)?$/.exec(contact.whatsapp?.trim()||'');
 return match?match[1]:null;
}
/** Missing language-specific numbers always fall back to the existing general number. */
export function whatsAppNumberForLanguage(contact:WhatsAppContact,language:WhatsAppLanguage):string|null{
 return normalizeWhatsAppNumber(contact.whatsappNumbers?.[language])||defaultWhatsAppNumber(contact);
}
export function whatsAppUrlForLanguage(contact:WhatsAppContact,language:WhatsAppLanguage):string|null{
 const number=whatsAppNumberForLanguage(contact,language);
 return number?'https://wa.me/'+number:null;
}


/** Adds a static service label only. Opening the link does not send a message. */
export function whatsAppServiceInquiry(
 contact:WhatsAppContact, language:WhatsAppLanguage, serviceName:string
):string|null{
 const href=whatsAppUrlForLanguage(contact,language);
 if(!href)return null;
 const title=serviceName.trim();
 if(!title||!validWhatsAppAdvisorField(title,100))return href;
 const message={
  ar:`مرحبًا، أود الاستفسار عن خدمة «${title}». ما نطاق المساعدة والأتعاب والخطوة التالية؟`,
  en:`Hello, I'd like to ask about ${title}. What is included, what are the professional fees, and how do I get started?`,
  zh:`您好，我想咨询「${title}」：服务包含哪些内容、专业服务费如何计算，以及下一步怎么开始？`,
 }[language];
 const url=new URL(href);
 url.searchParams.set('text',message);
 return url.toString();
}

/** Free-consultation inquiry with a static label only. Opening the link does not send a message. */
export function whatsAppFreeConsultation(
 contact: WhatsAppContact, language: WhatsAppLanguage
): string | null {
 const href = whatsAppUrlForLanguage(contact, language);
 if (!href) return null;
 const message = {
  ar: 'مرحبًا، أود حجز استشارة مجانية عن تأسيس شركة في السعودية. نشاطي وجنسية المستثمر والشكل القانوني المقترح هي: ',
  en: 'Hello, I would like a free consultation about setting up a company in Saudi Arabia. My activity, investor nationality and proposed legal form are: ',
  zh: '您好，我想预约一次关于在沙特设立公司的免费咨询。我的业务活动、投资者国籍及拟采用的法律形式是：',
 }[language];
 const url = new URL(href);
 url.searchParams.set('text', message);
 return url.toString();
}

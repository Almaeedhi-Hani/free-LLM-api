export type PublicCopyLocale = 'ar' | 'en' | 'zh';
const fallback = {
 ar: 'تختلف المتطلبات حسب الحالة. ابدأ بتحديد نشاطك والمرحلة التي وصلت إليها.',
 en: 'Requirements vary by case. Start with your activity and current stage.',
 zh: '具体要求因情况而异。请先确认拟开展的业务和当前办理阶段。',
} as const;
export const consultationLabel = {
 ar: 'اطلب استشارة تناسب حالتك',
 en: 'Ask an adviser about your next step',
 zh: '咨询适合您的下一步',
} as const;
export const consultationPath = {ar: '/#contact', en: '/en#contact', zh: '/zh#contact'} as const;

// A conservative text budget for narrow screens; word wrapping still respects font and language.
const limit = {ar: 140, en: 144, zh: 59} as const;
const lengths = (value: string) => Array.from(value).length;
const clean = (value: string) => value.trim().replace(/\s+/g, ' ');
const condition = /\d|[%٪]|\b(?:except|unless|only|if|not|cannot|without|varies|depends|approval|subject to|may|however|eligib)\b|(?:إلا|حسب|بحسب|باستثناء|شريطة|بشرط|عند|تختلف|لا |قد |يعتمد|الموافقات)|(?:除外|但|如果|须|视|不|审批|批准|可能|取决于)/i;
const sensitiveOldCopy = /\bSAGIA\b|الهيئة العامة للاستثمار|沙特投资总局|沙特商业注册局/i;
const fee = /(?:رسوم|التكلفة|الأتعاب|الأسعار|price|fees?|cost|capital|费用|价格|资本)/i;
const bank = /(?:حساب.{0,12}بن|مصرف|حساب.{0,12}شرك|bank|开户|银行)/i;
const entity = /(?:ت[أا]سيس|شركة|شركات|سجل تجاري|compan|incorporat|设立|公司|商业登记)/i;
const registration = /(?:misa|sagia|وزارة الاستثمار|تسجيل الاستثماري|ترخيص الاستثمار|رخصة الاستثمار|investment (?:registration|licen[cs])|投资登记|投资许可|投资部)/i;
const formation = {
 ar: 'إذا انطبق مسار التسجيل الاستثماري، سجّل لدى وزارة الاستثمار أولًا، ثم قدّم طلب التأسيس عبر المركز السعودي للأعمال. تختلف الموافقات حسب النشاط.',
 en: 'If investment registration applies, register with MISA first, then apply through the Saudi Business Center. Approvals vary by activity.',
 zh: '适用投资登记时，先向沙特投资部登记，再通过沙特商务中心申请设立公司。所需审批因业务而异。',
} as const;
const registrationAnswer = {
 ar: 'راجع مسار التسجيل الاستثماري لدى وزارة الاستثمار. المستندات والموافقات الإضافية تعتمد على النشاط وصفة المستثمر.',
 en: 'Check the Ministry of Investment’s registration route. Documents and any extra approvals depend on your activity and investor profile.',
 zh: '请查阅沙特投资部的投资登记流程。所需文件和额外审批取决于业务和投资者身份。',
} as const;
const banking = {
 ar: 'جهّز وثائق الشركة والمفوّضين والمستفيد الحقيقي. تختلف المتطلبات حسب وضع الشركة وسياسة البنك، ولا يُضمن فتح الحساب.',
 en: 'Prepare company, signatory and beneficial ownership records. Requirements depend on company status and the bank; approval is not guaranteed.',
 zh: '准备公司、授权签字人和实际受益人资料。要求取决于公司情况和银行政策，开户不保证获批。',
} as const;
const fees = {
 ar: 'الأتعاب المهنية منفصلة عن الرسوم الحكومية والضرائب ورأس المال. يعتمد الإجمالي على النشاط ونطاق العمل والمستندات المطلوبة.',
 en: 'Professional fees are separate from government fees, taxes and capital. The total depends on activity, scope and required documents.',
 zh: '专业费用与政府规费、税费和资本金分开。总额取决于业务、服务范围和所需文件。',
} as const;

/** Keep complete statements only: never chop a sentence or present a lead without its conditions. */
export function concisePublicText(value: string, lang: PublicCopyLocale): string {
 const text = clean(value);
 if (!text) return '';
 if (sensitiveOldCopy.test(text)) return fallback[lang];
 if (lengths(text) <= limit[lang]) return text;
 // Use identical splitting during server rendering and hydration, including older mobile clients.
 const sentences = text.replace(/([!?؟。！？]|\.(?=\s|$))\s*/g, '$1\n').split('\n').map(s => s.trim()).filter(Boolean);
 const first = sentences[0];
 if (!first || lengths(first) > limit[lang] || !/[.!?؟。！？]$/.test(first)) return fallback[lang];
 let kept = first;
 for (const next of sentences.slice(1)) {
  if (lengths(kept + ' ' + next) <= limit[lang]) {
   if (/[.!?؟。！？]$/.test(next)) kept += ' ' + next;
   else if (condition.test(next)) return fallback[lang];
  } else if (condition.test(next)) return fallback[lang];
  else break;
 }
 if (sentences.some(s => !kept.includes(s) && condition.test(s))) return fallback[lang];
 return kept;
}

/** Use a conservative, verified route-specific answer if the stored prose cannot be safely shortened. */
export function conciseFaqAnswer(question: string, value: string, lang: PublicCopyLocale): string {
 const text = clean(value);
 const unsafeRegistration = sensitiveOldCopy.test(text) || (registration.test(question + ' ' + text) && /(?:الحصول على|استخراج|تقديم طلب.{0,22})(?:\s+رخصة|\s+ترخيص)|\b(?:obtain|secure|apply for|must get)\b.{0,42}\b(?:misa|investment) licen[cs]|(?:办理|获得|申请).{0,9}投资许可/i.test(text));
 const concise = unsafeRegistration ? fallback[lang] : concisePublicText(value, lang);
 if (concise !== fallback[lang]) return concise;
 if (fee.test(question)) return fees[lang];
 if (bank.test(question)) return banking[lang];
 if (registration.test(question)) return registrationAnswer[lang];
 if (entity.test(question)) return formation[lang];
 return fallback[lang];
}

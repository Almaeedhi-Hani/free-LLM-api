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
const condition = /\d|[%٪]|\b(?:except|unless|only|if|not|cannot|without|varies|depends|approval|subject to|may|however|eligib)\b|(?:إلا|حسب|بحسب|باستثناء|شريطة|بشرط|عند|تختلف|لا |قد |يعتمد|الموافقات)|(?:有其专门路径|但|如果|须|视|不|审批|批准|可能|取决于)/i;
const sensitiveOldCopy = /\bSAGIA\b|الهيئة العامة للاستثمار|沙特投资总局|沙特商业注册局/i;
const registrationRenewal = /(?:تجديد|تحديث سنوي|renew|annual update|续期|续办|年度更新)/i;
const registrationRejection = /(?:رفض|مرفوض|أخطاء|أخطاء|rejection|reject|mistakes|被拒|拒绝|关键要点)/i;
const registrationDifference = /(?:الفرق|بدل|مقابل|different|difference|instead of|区别|差异|取代)/i;
const registrationWhen = /(?:متى|هل يجب|هل يحتاج|لماذا|when does|do foreign investors need|why does|何时|是否需要|为什么)/i;
const officialSite = /(?:المصدر الرسمي|موقع رسمي|تحقق.{0,22}موقع|official (?:website|source|government)|verify.{0,20}website|官方来源|政府网站)/i;
const fee = /(?:رسوم|التكلفة|الأتعاب|الأسعار|price|fees?|cost|capital|费用|价格|资本)/i;
const bank = /(?:حساب.{0,12}بن|فتح الحساب|مصرف|حساب.{0,12}شرك|bank|开户|银行)/i;
const entity = /(?:ت[أا]سيس|شركة|شركات|سجل تجاري|compan|incorporat|设立|公司|商业登记)/i;
const registration = /(?:misa|sagia|وزارة الاستثمار|تسجيل الاستثماري|ترخيص الاستثمار|رخصة الاستثمار|investment (?:registration|licen[cs])|投资登记|投资许可|投资部)/i;
const formation = {
 ar: 'إذا انطبق مسار التسجيل الاستثماري، سجّل لدى وزارة الاستثمار أولًا، ثم قدّم طلب التأسيس عبر المركز السعودي للأعمال. الموافقات حسب النشاط.',
 en: 'If investment registration applies, register with MISA first, then apply through the Saudi Business Center. Approvals vary by activity.',
 zh: '适用投资登记时，先向沙特投资部登记，再通过沙特商务中心申请设立公司。所需审批因业务而异。',
} as const;
const registrationAnswer = {
 ar: 'راجع مسار التسجيل الاستثماري لدى وزارة الاستثمار. المستندات والموافقات الإضافية تعتمد على النشاط وصفة المستثمر.',
 en: 'Check the Ministry of Investment’s registration route. Documents and any extra approvals depend on your activity and investor profile.',
 zh: '请查阅沙特投资部的投资登记流程。所需文件和额外审批取决于业务和投资者身份。',
} as const;
const banking = {
 ar: 'جهّز وثائق الشركة والمفوّضين والمستفيد الحقيقي. تختلف المتطلبات حسب وضع الشركة وسياسة البنك، وقرار فتح الحساب للبنك، ونجهّز ملفك بأقوى صورة.',
 en: 'Prepare company, signatory and beneficial ownership records. Requirements depend on company status and the bank; the bank decides, and we prepare your file at its strongest.',
 zh: '准备公司、授权签字人和实际受益人资料。要求取决于公司情况和银行政策，开户由银行决定，我们为您备齐最有力的材料。',
} as const;
const fees = {
 ar: 'اختر باقتك بسعرها المعلن: 27,000 أو 47,000 أو 77,000–87,000 ريال. يعتمد اختيار الباقة على النشاط ونطاق العمل والمستندات المطلوبة.',
 en: 'Pick your package at its published price: SAR 27,000, 47,000 or 77,000–87,000. Which package fits depends on activity, scope and required documents.',
 zh: '按公布价格选择套餐：27,000、47,000或77,000—87,000里亚尔。适合哪款取决于业务、范围和所需文件。',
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


const documentQuestion = /(?:مستند|وثائق|وثيقة|عقد التأسيس|document|paperwork|articles of association|资料|文件|章程)/i;
const timingQuestion = /(?:كم يستغرق|كم تستغرق|المدة|مدة |معالجة|how long|timeline|processing time|多久|多长时间|时长)/i;
const chooseProvider = /(?:كيف يقارن|كيف أختار|مقدّم.?الخدم|مقدمي الخدم|choose.{0,20}(?:provider|adviser)|compar.{0,35}(?:services|providers)|选择.{0,15}(?:服务|机构)|比较.{0,10}服务)/i;
const prepareQuestion = /(?:الاستعداد|قبل التقديم|قبل الت[أا]سيس|ما الذي يجب|planning|prepare|before apply|before forming|前.{0,8}(?:确认|准备)|提前)/i;
const typeQuestion = /(?:الشكل القانوني|أنواع الشركات|فرع|شركة تابعة|entity type|legal structure|subsidiary|branch|法律形式|分支|子公司|公司类型)/i;
const ownershipQuestion = /(?:تملك|ملكية|ملكيه|شريك سعودي|ownership|foreign shareholder|local partner|外资持股|所有权|外资全资|沙特合伙人)/i;
const inPerson = /(?:حضور|عن بعد|remotely|in.person|attend|presence|到场|远程|亲自)/i;
const nonResident = /(?:غير مقيم|غير مقيمة|دون سجل|بدون سجل|non.residen|without.{0,18}(?:commercial registration|saudi registration)|非居民|没有.{0,8}(?:商业登记|商登记))/i;
const residency = /(?:إقامة مميزة|الإقامة المميزة|premium residenc|高级居留)/i;
const contract = /(?:عقود|تصديق|توثيق|contract|notari|合同|公证|认证)/i;
const fund = /(?:صندوق استثماري|صناديق الاستثمار|investment fund|投资基金)/i;
const briefs = {
 formationDocs: {ar:'جهّز بيانات النشاط والشركاء والإدارة والعنوان وعقد التأسيس، وشهادة التسجيل والموافقات عند انطباقها.',en:'Prepare activity, shareholder, management and address details, constitutional documents, and applicable registration and approvals.',zh:'准备业务、股东、管理层及地址资料和公司章程，并按适用要求提供投资登记证及审批文件。'},
 formationPlan: {ar:'حدّد النشاط والشكل القانوني والملكية قبل تجهيز المستندات. تحقّق من مسار التسجيل والموافقات الخاصة بالنشاط.',en:'Choose the activity, entity and ownership before preparing paperwork. Confirm the registration route and activity-specific approvals.',zh:'先确定业务、实体形式和所有权，再准备文件，并核实投资登记流程及行业审批要求。'},
 entity: {ar:'الشركة التابعة كيان مستقل. الفرع يمارس نشاط الشركة الأم ويحتاج قرارًا مصدّقًا وموافقة المدير.',en:'A subsidiary is a separate entity. A branch operates the parent’s business and needs an authenticated resolution and manager consent.',zh:'子公司是独立实体。分支机构开展母公司的业务，须有经认证的决议及经理同意。'},
 ownership: {ar:'التملك الأجنبي الكامل متاح لأنشطة كثيرة، ولكل نشاط مساره الواضح وموافقاته الخاصة. نفحص نشاطك ونؤكد مسارك قبل أي التزام.',en:'Full foreign ownership is available for many activities, and every activity has a clear route with its specific approvals. We check your activity and confirm your route before any commitment.',zh:'许多业务可由外资全资持有，各类业务均有清晰路径与专项审批。我们先核查您的业务，在委托前确认路径。'},
 compare: {ar:'اختر باقتك بسعرها ونطاقها المكتوب بندًا بندًا، ونرافقك خطوة بخطوة حتى اكتمال ملفك.',en:'Choose your package by its price and written scope, item by item, and we guide you step by step until your file is complete.',zh:'按价格与书面范围逐项选择套餐，我们全程陪伴直至材料备齐。'},
 registrationDocs: {"ar":"ملف التسجيل يعتمد على النشاط وصفة المستثمر. المراجعة المسبقة توضّح المستندات والموافقات التي تنطبق على حالتك.","en":"Registration documents and approvals depend on your activity and investor profile. A readiness review can identify what applies.","zh":"投资登记所需材料和审批因业务与投资者身份而异。申请前的材料审查有助于明确适用要求。"},
 registrationSteps: {"ar":"مسار التسجيل لدى وزارة الاستثمار يعتمد على النشاط وصفة المستثمر. تأسيس الشركة والتراخيص إجراءات مستقلة.","en":"The MISA pathway depends on your activity and investor profile. Incorporation and sector approvals are separate.","zh":"投资部登记路径因业务和投资者身份而异。公司设立和行业审批是独立环节。"},
 registrationWhy: {ar:'التسجيل الاستثماري يسبق مزاولة الاستثمار عند انطباقه. للأوراق المالية الخاضعة لنظام السوق المالية مسارها الخاص.',en:'Investment registration comes before investing when applicable. Securities governed by the Capital Market Law follow their own clear route.',zh:'适用时须在开展投资前办理登记。受《资本市场法》管辖的证券投资有其专门路径。'},
 registrationDifference: {ar:'التسجيل الاستثماري لدى وزارة الاستثمار خطوة مستقلة عن السجل التجاري، الذي يصدر بعد إجراءات تأسيس الشركة.',en:'MISA investment registration is separate from commercial registration, which follows the incorporation process.',zh:'投资部的投资登记与商业登记不同；商业登记在完成公司设立手续后取得。'},
 registrationRenewal: {"ar":"التحديث السنوي لدى وزارة الاستثمار يخص تسجيلًا قائمًا. تبدأ مراجعة ملفك بتحديد ما تغيّر في بيانات المنشأة وما يلزم تحديثه.","en":"MISA’s annual update applies to existing registrations. A readiness review can identify which company details need updating.","zh":"投资部年度更新适用于已有登记。审查现有登记资料，有助于明确企业信息中需要更新的内容。"},
 registrationRejection: {ar:'طابق بيانات النشاط والملكية مع المستندات، وتحقّق من المطلوب لكل مسار. لاستكمال الطلب، ابدأ بملاحظة الجهة في المنصة ونكمل معك الخطوة التالية.',en:'Check that activity and ownership match the supporting documents. To complete your application, start with the authority’s note in the portal and we take the next step with you.',zh:'核对业务和所有权信息是否与支持文件一致。补齐材料时，先查看主管部门在平台中的说明，我们陪您完成下一步。'},
 officialSite: {ar:'ابدأ من موقع وزارة الاستثمار الرسمي وقارن الرابط والمستندات بالمنشور هناك، لا بملخصات الأطراف الأخرى.',en:'Start from the Ministry of Investment’s official website. Verify links and requirements there rather than relying on third-party summaries.',zh:'从沙特投资部官方网站进入，并在那里确认链接和要求，不要仅依赖第三方摘要。'},
 registrationCheck: {"ar":"تتحدد جاهزية الملف بحسب النشاط وصفة المستثمر والموافقات اللازمة. المراجعة المسبقة تبيّن ما يكمّل ملفك.","en":"A readiness review can identify what completes your documents and any approvals that depend on your activity and investor profile.","zh":"申请前审查有助于明确待补齐材料，并明确业务和投资者身份所对应的审批要求。"},
 inPerson: {ar:'يعتمد الحضور على سياسة البنك والتحقق من المفوّضين. اسأل البنك عن خيارات التحقق قبل تحديد موعدك.',en:'Whether you must attend depends on the bank’s signatory checks. Ask the bank how it verifies identities before booking.',zh:'是否需要到场取决于银行对授权签字人的核验要求。预约前向银行确认可用的核验方式。'},
 nonResident: {ar:'قد ينطبق مسار خاص على شركة غير مقيمة لديها عقد أو مشروع سعودي. راجع البنك لمتطلبات الأهلية والمستندات.',en:'A non-resident company with a Saudi contract or project may have a specific route. Confirm eligibility and documents with the bank.',zh:'持有沙特合同或项目的非居民公司可能有特定开户路径。请向银行确认资格及文件。'},
 timing: {ar:'المدة تختلف حسب الجهة والنشاط واكتمال الملف. تحقّق من المدة الرسمية لمسارك قبل الالتزام بموعد.',en:'Timing depends on the authority, activity and completeness of the application. Check the official timeframe for your route.',zh:'办理时间取决于主管部门、业务和申请材料是否齐全。请核对适用流程的官方办理时间。'},
 residency: {ar:'للإقامة المميزة منتجات متنوعة، ولكل منتج شروطه الواضحة. نراجع المنتج المناسب لك، والقرار النهائي لمركز الإقامة المميزة.',en:'Premium Residency offers several products, each with clear conditions. We review the right product for you; the Premium Residency Center makes the final decision.',zh:'高级居留有多类产品，各有清晰条件。我们为您核查合适的产品，最终决定由高级居留中心作出。'},
 contracts: {ar:'حدّد الوثيقة والأطراف والغرض منها. راجع الحاجة إلى الترجمة أو التصديق مع مختص مؤهل قبل التقديم.',en:'Identify the document, signers and purpose. Confirm translation or authentication needs with a qualified adviser before submission.',zh:'明确文件、签署人和用途。提交前请合格顾问核查是否需要翻译或认证。'},
 funds: {ar:'حدّد نوع الصندوق ومن سيديره أولًا. تختلف المتطلبات حسب الهيكل والنشاط والجهة المختصة.',en:'Start with the type of fund and who will manage it. Requirements depend on the structure, activity and relevant authority.',zh:'先确定基金类型和管理人。具体要求取决于基金结构、业务和主管部门。'},
} as const;

// Exact live legacy answers only: preserve reviewed variants and questions with different intent.
const registrationPortalLegacy: Record<PublicCopyLocale, readonly string[]> = {
  "en": [
    "Apply for investment registration through the Ministry of Investment’s online portal. The required documents depend on your registration type and activity."
  ],
  "ar": [
    "قدّم طلب التسجيل الاستثماري في منصة وزارة الاستثمار. تظهر قائمة المستندات حسب نوع التسجيل والنشاط الذي اخترته.",
    "قدّم طلب التسجيل الاستثماري إلكترونيًا عبر منصة وزارة الاستثمار. اختر النشاط، واطّلع على قائمة المستندات التي تظهر عند تقديم الطلب حسب نوع التسجيل والنشاط."
  ],
  "zh": [
    "通过沙特投资部官方渠道提交投资登记申请。所需文件随登记类别和经营活动而变化，请以申请页面列出的材料和办理信息为准。"
  ]
};
const linkedRegistrationPortalLegacy: Partial<Record<PublicCopyLocale, readonly [string, string, string]>> = {
 ar: ["ما هي الخطوات اللازمة للحصول على ترخيص استثمار من MISA في المملكة العربية السعودية؟", "قدّم الطلب عبر منصة وزارة الاستثمار وراجع قائمة المستندات التي تظهر لنوع التسجيل والنشاط الذي اخترته.", "مستندات التسجيل الاستثماري تعتمد على فئة التسجيل والنشاط. يمكن مراجعة ملفك مسبقًا لتحديد المستندات المناسبة لحالتك."],
 zh: ["获取沙特阿拉伯MISA投资许可证的步骤是什么？", "请通过沙特投资部平台提交投资登记申请，并按页面所列要求准备适用于登记类别和经营活动的材料。", "投资登记所需材料取决于登记类别及经营活动。申请前可审查您的材料是否适用。"],
};
// Confirmed public copies only; mixed intents are arranged through its own route by both this list and the guard.
const additionalLinkedRegistrationQuestions: Partial<Record<PublicCopyLocale, readonly string[]>> = {
  "ar": [
    "ما هي الخطوات الأساسية للحصول على ترخيص وزارة الاستثمار (MISA) في المملكة؟",
    "ما هي خطوات تسجيل استثمار أجنبي لدى وزارة الاستثمار السعودية (ميسا) في المملكة العربية السعودية؟",
    "ما هي الخطوات الأساسية للمستثمر الأجنبي للحصول على رخصة استثمار من وزارة الاستثمار في المملكة العربية السعودية؟",
    "ما هي خطوات التسجيل الاستثماري للمستثمر الأجنبي في السعودية؟",
    "ما هي الخطوات للحصول على رخصة MISA لشركة أجنبية في السعودية؟",
    "ما هي الوثائق والخطوات الرئيسية التي يجب إعدادها عند التسجيل في MISA بالمملكة العربية السعودية؟",
    "ما هي الخطوات الدقيقة التي يجب على المستثمر الأجنبي اتباعها للتسجيل في وزارة الاستثمار (مisa) في المملكة العربية السعودية؟",
    "ما هي الخطوات والمتطلبات للحصول على رخصة استثمار من وزارة الاستثمار في السعودية؟",
    "ما هي الخطوات الرئيسية للحصول على ترخيص استثمار من ميسا في المملكة العربية السعودية؟",
    "ما هي الوثائق والعمليات المطلوبة لتسجيل الاستثمار في MISA بالمملكة العربية السعودية؟",
    "ما هي الخطوات والمستندات الأساسية المطلوبة لتسجيل ميسا في السعودية؟",
    "ما هي خطوات تسجيل الاستثمار الأجنبي لدى وزارة الاستثمار (ميسا)؟",
    "ما هي الخطوات والوثائق المطلوبة للحصول على رخصة MISA للمستثمر الأجنبي في السعودية؟"
  ],
  "zh": [
    "在沙特进行MISA注册时，需要准备哪些关键文件和步骤？",
    "沙特MISA注册流程需要哪些关键步骤和文件？",
    "在沙特阿拉伯进行MISA注册时，外国投资者需要准备哪些关键文件和步骤？",
    "外国投资者如何办理沙特MISA注册流程？",
    "外国投资者获取 MISA 许可证的流程是什么？",
    "获取沙特阿拉伯MISA许可证的步骤是什么？",
    "获取沙特阿拉伯MISA许可证所需的步骤和文件是什么？",
    "获取MISA许可证的步骤是什么？",
    "外国投资者在沙特阿拉伯办理 MISA 许可的流程是什么？"
  ]
};
const registrationRenewalLegacy: Record<PublicCopyLocale, readonly string[]> = {
  "en": [
    "Use the Ministry of Investment’s Annual Registration Update service to review and update your registered company details.",
    "For an existing investment registration, use the Annual Registration Update service in the Ministry of Investment’s portal to update the information on file."
  ],
  "ar": [
    "لتحديث التسجيل الاستثماري، استخدم خدمة التحديث السنوي في بوابة وزارة الاستثمار وراجع بيانات منشأتك المسجلة.",
    "راجع حالة تسجيلك ومسار التحديث السنوي لدى وزارة الاستثمار. حدّث بيانات المنشأة وجهّز المستندات التي تطلبها المنصة."
  ],
  "zh": [
    "如果您持有沙特投资登记，请在沙特投资部电子服务平台办理年度更新，核对并更新企业登记资料。办理时以平台提示为准。"
  ]
};

/** Use a conservative, verified route-specific answer if the stored prose cannot be safely shortened. */
export function conciseFaqAnswer(question: string, value: string, lang: PublicCopyLocale): string {
 const text = clean(value);
 // Correct identified legacy answers without overriding newer, reviewed copy.
 const hasLegacyLead = (lead: string) => text === lead || text.startsWith(lead + ' ');
 if (lang === 'en') {
  const q = clean(question);
  if (q === 'What are the required steps for a foreign investor to register with MISA in Saudi Arabia?' &&
      hasLegacyLead('Foreign investors must first submit a business plan and proof of capital to the Ministry of Investment (MISA).')) return briefs.registrationSteps.en;
  if (q === 'What are the conditions for registering a foreign investor in Saudi Arabia?' &&
      hasLegacyLead('A foreign investor must register an investment in Saudi Arabia if they own a company or wish to open a bank account.')) return briefs.registrationWhy.en;
 }
 if (lang === 'ar') {
  const q = clean(question);
  if (q === "ما هو المسار المطلوب للمستثمر الأجنبي للحصول على رخصة MISA في السعودية؟" &&
      hasLegacyLead("يجب على المستثمرين الأجانب أولاً تقديم خطة عمل وبيانات مالية إلى وزارة الاستثمار (MISA).")) return briefs.registrationSteps.ar;
  if (q === "ما هي الخطوات المطلوبة لتسجيل مستثمر أجنبي لدى هيئة الاستثمار (ميسا) في المملكة العربية السعودية؟" &&
      hasLegacyLead("يجب على المستثمرين الأجانب أولاً تقديم خطة عمل وإثبات رأس المال إلى هيئة الاستثمار (ميسا).")) return briefs.registrationSteps.ar;
  if (q === "ما هي الخطوات والمتطلبات لتسجيل شركة للمستثمرين الأجانب بموجب ترخيص هيئة الاستثمار (MISA) في المملكة العربية السعودية؟" &&
      hasLegacyLead("يجب على المستثمرين الأجانب الراغبين في تأسيس شركة في المملكة العربية السعودية التقدم أولاً بطلب للحصول على ترخيص هيئة الاستثمار (MISA).")) return formation.ar;
  if (q === 'ما هي خطوات تسجيل MISA للمستثمر الأجنبي في السعودية؟' &&
      hasLegacyLead('لتسجيل MISA، يجب على المستثمر تقديم طلب عبر منصة وزارة الاستثمار، مع إرفاق المستندات المطلوبة مثل خطة العمل، شهادة التأسيس، وبيانات الهوية.')) return briefs.registrationSteps.ar;
  if (q === 'ما هي أهم خطوات استكمال طلبات وزارة الاستثمار وكيف يمكن تجنبها؟' &&
      hasLegacyLead('تُرفض طلبات وزارة الاستثمار غالبًا بسبب نقص الوثائق المطلوبة، عدم التوافق مع معايير الاستثمار، أو عدم استيفاء شروط الكفاءة المالية.')) return briefs.registrationRejection.ar;
  if (q === 'ما هي شروط تسجيل المستثمر الأجنبي في السعودية؟' &&
      hasLegacyLead('المستثمر الأجنبي يحتاج إلى تسجيل استثماري في السعودية إذا كان يملك شركة أو يرغب في فتح حساب بنكي.')) return briefs.registrationWhy.ar;
 }
 const unsafeRegistration = sensitiveOldCopy.test(text) || (registration.test(question + ' ' + text) && /(?:الحصول على|استخراج|تقديم طلب.{0,22})(?:\s+رخصة|\s+ترخيص)|\b(?:obtain|secure|apply for|must get)\b.{0,42}\b(?:misa|investment) licen[cs]|(?:办理|获得|申请).{0,9}投资许可/i.test(text));
 const concise = unsafeRegistration ? fallback[lang] : concisePublicText(value, lang);
 if (bank.test(question) && inPerson.test(question)) return briefs.inPerson[lang];
 const proceduralRegistration = registration.test(question) && !fee.test(question) && !bank.test(question) &&
  !timingQuestion.test(question) && !officialSite.test(question) && !registrationRejection.test(question) &&
  !registrationWhen.test(question) && !registrationDifference.test(question) &&
  !/(?:verify|verification|تحقق من (?:رقم|شهادة)|核验|验证)/i.test(question);
 const verifiedVariant = linkedRegistrationPortalLegacy[lang];
 if (verifiedVariant && additionalLinkedRegistrationQuestions[lang]?.includes(clean(question)) && text === verifiedVariant[1]) return verifiedVariant[2];
 if (proceduralRegistration) {
  const linked = linkedRegistrationPortalLegacy[lang];
  if (linked && clean(question) === linked[0] && text === linked[1]) return linked[2];
  if (registrationRenewal.test(question) && registrationRenewalLegacy[lang].includes(text)) return briefs.registrationRenewal[lang];
  if (registrationPortalLegacy[lang].includes(text)) {
   if (documentQuestion.test(question)) return briefs.registrationDocs[lang];
   if (prepareQuestion.test(question)) return briefs.registrationCheck[lang];
   return briefs.registrationSteps[lang];
  }
 }
 if (concise !== fallback[lang] && !(fee.test(question) && concise !== text)) return concise;
 if (lang === 'ar' && [
  "ما هي التكاليف المتوقعة لتأسيس شركة في السعودية؟",
  "ما هي التكاليف الفعلية لتأسيس شركة أجنبية في السعودية؟",
  "ما هي التكاليف النموذجية المرتبطة بتأسيس شركة في المملكة العربية السعودية للمستثمر الأجنبي؟",
 ].includes(clean(question))) return fees.ar;
 if (chooseProvider.test(question)) return briefs.compare[lang];
 if (fee.test(question)) return fees[lang];
 if (timingQuestion.test(question)) return briefs.timing[lang];
 if (bank.test(question)) return nonResident.test(question) ? briefs.nonResident[lang] : banking[lang];
 if (residency.test(question)) return briefs.residency[lang];
 if (fund.test(question)) return briefs.funds[lang];
 if (registration.test(question)) {
  if (officialSite.test(question)) return briefs.officialSite[lang];
  if (registrationRejection.test(question)) return briefs.registrationRejection[lang];
  if (registrationRenewal.test(question)) return briefs.registrationRenewal[lang];
  if (registrationDifference.test(question) && entity.test(question)) return briefs.registrationDifference[lang];
  if (registrationWhen.test(question)) return briefs.registrationWhy[lang];
  if (documentQuestion.test(question)) return briefs.registrationDocs[lang];
  if (prepareQuestion.test(question)) return briefs.registrationCheck[lang];
  if (/(?:خطوات|إجراءات|كيف|steps?|process|how|流程|步骤|如何)/i.test(question)) return briefs.registrationSteps[lang];
  return registrationAnswer[lang];
 }
 if (entity.test(question)) {
  if (documentQuestion.test(question)) return briefs.formationDocs[lang];
  if (ownershipQuestion.test(question)) return briefs.ownership[lang];
  if (typeQuestion.test(question)) return briefs.entity[lang];
  if (prepareQuestion.test(question)) return briefs.formationPlan[lang];
  return formation[lang];
 }
 if (contract.test(question)) return briefs.contracts[lang];
 return fallback[lang];
}

/** A short public guide section keeps its own wording; a risky/oversized block uses the closest checked topic summary. */
export function conciseInsightText(value: string, articleTitle: string, sectionTitle: string, lang: PublicCopyLocale): string {
 const compact = concisePublicText(value,lang);
 if (compact && compact !== fallback[lang]) return compact;
 // The section heading is the narrower intent, but the article title identifies the service.
 const context = sectionTitle + ' ' + articleTitle;
 return conciseFaqAnswer(context, value, lang);
}

/** Keep an identical parent/child summary once, under the more specific heading. */
export function conciseGuideSection(
 section: {h2:string;body:string;subsections?:readonly {h3:string;body:string}[]},
 articleTitle:string,
 lang:PublicCopyLocale,
){
 const intro=conciseInsightText(section.body,articleTitle,section.h2,lang);
 const subsections=(section.subsections||[]).map(sub=>({
  ...sub,body:conciseInsightText(sub.body,articleTitle,sub.h3,lang),
 }));
 return {h2:section.h2,body:subsections.some(sub=>sub.body===intro)?'':intro,subsections};
}

/** Keep the verified formation-documents summary once across the rendered guide. */
export function removeRepeatedFormationDocsSummary(
 slug: string|undefined, lang: PublicCopyLocale, lead: string,
 paragraphs: string[], sections: ReturnType<typeof conciseGuideSection>[],
){
 if(slug!=='foreign-investor-company-documents'||(lang!=='ar'&&lang!=='en'))return {paragraphs,sections};
 const summary=briefs.formationDocs[lang];
 let seen=lead===summary;
 const keep=(text:string)=>{
  if(text!==summary)return true;
  if(seen)return false;
  seen=true;
  return true;
 };
 return {
  paragraphs:paragraphs.filter(keep),
  sections:sections.flatMap(section=>{
   const body=keep(section.body)?section.body:'';
   const subsections=section.subsections.filter(sub=>keep(sub.body));
   if(!body&&!subsections.length&&(section.body||section.subsections.length))return [];
   return [{...section,body,subsections}];
  }),
 };
}

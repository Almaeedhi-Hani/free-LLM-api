import type { Text } from "./service-catalog";

// Curated sources for readers using the former authority's name.
export const arabicInvestmentAuthorityNote={
  text:"الهيئة العامة للاستثمار هي الجهة التي تحولت إلى وزارة الاستثمار. إذا كنت تبحث عن إجراء اليوم، فخدمة التسجيل للاستثمار لدى الوزارة هي نقطة البداية.",
  history:{label:"قرار تحويل الهيئة إلى وزارة",url:"https://www.uqn.gov.sa/details?p=17726"},
  registration:{label:"خدمة التسجيل للاستثمار على المنصة الوطنية",url:"https://my.gov.sa/ar/services/966343"},
} as const;
export const investmentAuthorityNoteFor=(slug:string,lang:keyof Text)=>slug==="misa-license"&&lang==="ar"?arabicInvestmentAuthorityNote:null;

export const guideLabels = {
  ar: {
    prepare: "ما الذي تجهّزه قبل البداية؟",
    insight: "تفاصيل تصنع فرقاً في قرارك",
    budget: "خطّط للتكلفة بوضوح",
    question: "سؤال مهم",
    checklist: "قائمة عمل أولية، وتُراجع المتطلبات النهائية بحسب حالتك.",
  },
  en: {
    prepare: "What should you prepare?",
    insight: "Details that inform your decision",
    budget: "Plan your costs clearly",
    question: "A practical question",
    checklist:
      "An initial planning checklist. Confirm final requirements for your case.",
  },
  zh: {
    prepare: "开始前需要准备什么？",
    insight: "有助于决策的重要细节",
    budget: "清晰规划费用",
    question: "实用问答",
    checklist: "初步准备清单。最终要求须根据您的具体情况核实。",
  },
};
export function serviceGuideLabels(slug: string, lang: keyof Text) {
  const base = guideLabels[lang];
  if (slug === "misa-license" && lang === "ar") return {
    ...base, prepare: "المستندات المطلوبة حسب صفة المستثمر",
    insight: "ماذا يحدث بعد التسجيل الاستثماري؟",
  };
  if (slug === "misa-license" && lang === "en") return {
    ...base, prepare: "Documents by investor type", insight: "What happens after registration?",
  };
  if (slug === "corporate-banking") return {
    ...base,
    prepare: { ar: "مستندات فتح حساب بنكي للشركات", en: "Corporate bank account documents", zh: "企业银行开户所需材料" }[lang],
    insight: { ar: "فتح الحساب للشركات المقيمة وغير المقيمة", en: "Account opening for resident and non-resident companies", zh: "居民公司与非居民公司开户的区别" }[lang],
  };
  if (slug === "company-formation") return {
    ...base,
    prepare: { ar: "خطوات ومستندات تأسيس شركة للمستثمر الأجنبي", en: "Company formation steps and documents for foreign investors", zh: "外国投资者设立公司的步骤与材料" }[lang],
    insight: { ar: "شركة سعودية تابعة أم فرع لشركة أجنبية؟", en: "Saudi subsidiary or foreign branch?", zh: "选择沙特子公司还是外国公司分支机构？" }[lang],
  };
  return base;
}
export const guides: Record<
  string,
  {
    prepare: Text[];
    insight: Text;
    budget: Text;
    q: Text;
    a: Text;
    references: { label: string; url: string }[];
  }
> = {
  "misa-license": {
    prepare: [
      {
        ar: "النشاط المقترح وهيكل الملكية وجنسية الملاك وصفة مقدم الطلب.",
        en: "Proposed activity, ownership chain, shareholder nationalities and applicant category.",
        zh: "拟开展的业务、股权结构、股东国籍及申请人类别。",
      },
      {
        ar: "في مسار المنشأة الأجنبية، يوضح دليل المستثمر (الإصدار 13-04 لعام 2026، قسم 3.1.1) تقديم السجل التجاري للمنشأة الأجنبية وقوائم آخر سنة مالية مصدقة من السفارة السعودية، ونسخة من سجل الشركة الأم المالكة إذا اختلفت جنسيتها عن الشركة المتقدمة، وهوية الشريك الخليجي الفرد إذا لم تكن بياناته مسجلة في أبشر. ويعفى حامل الإقامة المميزة من هذه المتطلبات الثلاثة، مع بقاء متطلبات النشاط المعني والإفصاح عن المستفيد الحقيقي وفق القسم 7.3. لا تفترض أن إثبات رأس المال أو خطة الأعمال أو عقد الشركاء مستند إلزامي في كل مسار؛ راجع قائمة المسار والنشاط في البوابة.",
        en: "For the foreign-establishment route, the 2026 Investor Guide (edition 13-04, section 3.1.1) lists the foreign commercial registration and latest fiscal-year financial statements authenticated by the Saudi embassy, a copy of the owning parent company’s registration if its nationality differs from the applicant’s, and identification of an individual GCC partner if their details are not registered in Absher. Premium Residency holders are exempt from these three items; activity-specific requirements and beneficial owner disclosure under section 7.3 still apply. Do not treat proof of capital, a business plan or shareholders’ agreement as universal documents; check the route and activity checklist in the portal.",
        zh: "对于外国企业申请途径，2026年《投资者指南》（第13-04版，第3.1.1节）列出经沙特使馆认证的境外企业商业登记及最近一个财务年度的财务报表；若母公司与申请公司国籍不同，还需附母公司登记文件；若海合会籍自然人股东的资料未在Absher登记，还需提交其身份证明。高级居留持有人免交上述三项材料，但仍须符合具体业务要求及第7.3节的实际受益人披露要求。资本证明、商业计划书或股东协议并非所有途径的统一必交材料；请以平台对应途径及业务清单为准。",
      },
      {
        ar: "راجع قائمة الوثائق الخاصة بالنشاط ومسار التسجيل في بوابة الوزارة، وطابق أسماء الملاك وبيانات الكيان مع المستندات قبل تقديم الطلب إلكترونيًا.",
        en: "Check the activity- and registration-specific document list in the Ministry portal. Match shareholder and entity details against the records before submitting the application online.",
        zh: "在投资部在线平台核对适用于所选活动和登记途径的材料清单，确认股东及实体信息与文件一致后在线提交申请。",
      },
    ],
    insight: {
      ar: "التسجيل الاستثماري هو المسار الحالي بدل الترخيص الاستثماري السابق. بعد إشعار اكتمال التسجيل الاستثماري، يمكن للمستثمر الأجنبي استكمال إصدار السجل التجاري والتراخيص اللازمة من الجهات المختصة. ويُراجع مسار الشركة الأجنبية أو حامل الإقامة المميزة أو رائد الأعمال كلٌّ بحسب شروطه. خطط كذلك لتجهيز الحساب البنكي للشركة وفق متطلبات البنك، دون افتراض أن إشعار التسجيل يضمن فتح الحساب.",
      en: "Investment registration is the current route in place of the former MISA investment licence. After notification of completed investment registration, the foreign investor can proceed with commercial registration and the necessary licences from the competent authorities. Foreign companies, Premium Residency holders and entrepreneurs must each follow the applicable route. Plan corporate bank account preparation according to the bank’s requirements; registration does not guarantee account opening.",
      zh: "先明确业务活动。收到投资登记完成通知后，外国投资者可继续办理商业登记及相关主管部门要求的许可。外国公司、高级居留持有人及创业者须分别遵循适用申请途径。另按银行要求准备企业银行开户资料；投资登记不保证开户成功。",
    },
    budget: {
      ar: "تحدد الوزارة مبلغ رسوم التسجيل أو التحديث السنوي عند الموافقة على الطلب؛ راجع إشعار المبلغ والمهلة المحددة للسداد. افصل رسوم التسجيل الحكومية عن أتعاب الاستشارة وتأسيس الكيان والترجمة والتصديق والتراخيص القطاعية. تعلن الوزارة مدة 10 أيام عمل لإشعار التسجيل في الأنشطة المتاحة من تاريخ استيفاء جميع متطلبات التسجيل، و5 أيام عمل لإبلاغ المستثمر بنتيجة التحديث السنوي من تاريخ تقديمه. تابع أي طلب لاستكمال المعلومات أو المستندات ضمن المهلة التي تحددها الوزارة. هذه المدد ليست ضمانًا لمدة تأسيس المشروع بالكامل.",
      en: "The Ministry determines the registration or annual update fee when approving the application; check the payment notice and deadline. Keep government registration charges separate from advisory fees, incorporation, translation, authentication and sector charges. For available activities, the Ministry lists 10 working days for registration notification after all registration requirements are met, and 5 working days from submission to notify the investor of the annual update outcome. Respond to requests for additional information or documents within the Ministry's specified deadline. These published service times are not a guarantee of the full business setup timeline.",
      zh: "投资部在批准申请时确定投资登记或年度更新费用；请核对缴费通知及期限。政府登记费用应与咨询服务费、公司设立、翻译、认证及行业许可费用分开核算。对于允许开展的活动，投资部公布的登记通知时限为满足全部登记要求后的10个工作日，年度更新结果通知时限为提交更新后的5个工作日。如收到补充资料或文件的要求，应在投资部指定期限内回复。上述公布的服务时限并不保证企业设立的整体完成时间。",
    },
    q: {
      ar: "هل يلزم شريك سعودي في جميع الحالات؟",
      en: "Is a Saudi partner always required?",
      zh: "是否一律需要沙特合作伙伴？",
    },
    a: {
      ar: "لا توجد إجابة واحدة لكل الأنشطة؛ بعض الأنشطة تقبل التملك الأجنبي الكامل وأخرى لها اشتراطات شراكة أو موافقات خاصة.",
      en: "There is no universal rule. Some activities permit full foreign ownership; others have partnership conditions or require specific approvals.",
      zh: "不存在适用于所有业务的统一规则。有些业务允许外资全资持有，另一些设有合作伙伴条件或特别审批要求。",
    },
    references: [
      {
        label: "MISA · Electronic application and user guides",
        url: "https://misa.gov.sa/activities/e-services/",
      },
      {
        label: "MISA · Registration terms (fee notification)",
        url: "https://eservices.misa.gov.sa/en/cms/sagia-cms-TandC-registration",
      },
      {
        label: "MISA · Investor FAQ",
        url: "https://misa.gov.sa/frequently-asked-questions/",
      },
      {
        label: "MISA · Investor Guide 2026, edition 13-04, sections 3.1.1 and 7.3 (Arabic PDF)",
        url: "https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_AR.pdf#page=6",
      },
      {
        label: "MISA · Investor Guide 2026, edition 13-04, sections 3.1.1 and 7.3 (English PDF)",
        url: "https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_EN.pdf#page=6",
      },
      {
        label: "MISA · Investment Law",
        url: "https://misa.gov.sa/activities/laws-regulations-copy/",
      },
      {
        label: "MISA · Service Level Agreement",
        url: "https://misa.gov.sa/sla/",
      },
      {
        label: "MISA · Implementing Regulations (Articles 12–13)",
        url: "https://misa.gov.sa/app/uploads/2025/06/THE-INVESTMENT-LAW-IMPLEMENTING-REGULATIONS.pdf",
      },
    ],
  },
  "company-formation": {
    prepare: [
      {
        ar: "الشكل القانوني والاسم المقترح والنشاط والعنوان وبيانات الشركاء والإدارة.",
        en: "Legal form, proposed name, activities, address, shareholders and management details.",
        zh: "法律形式、拟用名称、业务、地址、股东及管理层资料。",
      },
      {
        ar: "وثائق التأسيس والتسجيل الاستثماري والموافقات اللازمة بحسب صفة المستثمر والنشاط. لخدمة تأسيس شركة بموجب شهادة تسجيل الاستثمار، تشترط وزارة التجارة صلاحية الشهادة لمدة لا تقل عن 30 يومًا، وترخيص الجهة المنظمة عند انطباقه (مثل البنك المركزي للأنشطة الخاضعة له).",
        en: "Incorporation documents, investment registration and applicable investor or activity approvals. For this incorporation service under the certificate, the Ministry of Commerce requires at least 30 days of certificate validity and the applicable regulatory licence (for example, SAMA for activities it regulates).",
        zh: "公司设立文件、投资登记及适用的投资者或业务批准。对于该设立服务，商务部要求该证至少还有30天有效期，并在适用时取得监管许可（例如受沙特央行监管的业务）。",
      },
      {
        ar: "عبر منصة المركز السعودي للأعمال، اختر خدمة تأسيس الشركة بموجب شهادة الاستثمار، وأدخل بيانات النشاط والشركاء والإدارة وعقد التأسيس. راجع الطلب، واستكمل اعتماد الأطراف والتصديق عند الحاجة، ثم سدد فاتورة الخدمة وتابع إصدار العقد والسجل والنشر الإلكتروني.",
        en: "Use the Saudi Business Center incorporation service for foreign-invested companies. Enter activity, partner, management and constitutional-document details; review the application, obtain party approvals and any necessary authentication, then pay the issued invoice and follow issuance of the constitution, commercial registration and electronic publication.",
        zh: "通过沙特商务中心选择凭该证设立公司的服务，填写业务、股东、管理及章程资料。核对申请，完成各方确认及必要认证，再支付开具的账单，跟进章程、商业登记及电子公告。",
      },
      {
        ar: "للفرع الأجنبي مسار مختلف: تحقق من وثيقة التسجيل لدى وزارة الاستثمار، وقرار الشركاء المصدق بفتح الفرع وتحديد المدير والنشاط والموقع، وموافقة المدير الكتابية على تعيينه، وترخيص الجهة المختصة عند انطباقه. راجع متطلبات المسار لدى المركز قبل التقديم.",
        en: "For a foreign branch, use the applicable branch route: check proof of MISA registration, authenticated partners’ resolution specifying the manager, activity and location, written approval of the manager’s appointment and any applicable regulatory licence. Confirm the route’s requirements with the Center before applying.",
        zh: "外国公司分支机构应走适用的分支机构途径：核查投资部登记文件、经认证且列明经理、业务及地点的股东开设分支机构决议、经理任命书面同意及适用监管许可。提交前向中心核对该途径要求。",
      },
    ],
    insight: {
      ar: "اختيار الكيان يسبق تعبئة الطلب. الشركة ذات المسؤولية المحدودة والفرع الأجنبي والشركة المساهمة المبسطة ليست بدائل متطابقة في الإدارة والتمويل والالتزامات. وفق المادة 156 من نظام الشركات، للشركة ذات المسؤولية المحدودة ذمة مستقلة وتقتصر مسؤولية الشريك عن ديونها على حصته في رأس المال. أما الفرع فيمارس نشاط الشركة الأجنبية في المملكة وفق المواد 236–239، وله التزامات محلية تخص مستنداته وقوائمه المالية بحسب النظام. قارن هيكل الملكية وصلاحيات الإدارة والتوقيع، التمويل وتحمّل المخاطر، نطاق النشاط وخطة التوسع. يمكن تأسيس شركة تابعة محلية ذات مسؤولية محدودة يملكها مستثمر واحد أو أكثر بحسب شروط النشاط، ولها إدارة وعقد تأسيس مستقلان عن الشركة الأم؛ أما الفرع فيعتمد على قرار الشركة الأجنبية وصلاحيات مديره. برنامج المقر الإقليمي مخصص للمجموعات متعددة الجنسيات لتنسيق وإدارة أعمالها الإقليمية. وفق دليل المستثمر 13-04، يتطلب سجلين تجاريين ساريين لكيانين مختلفين والقوائم المالية المدققة لآخر سنة، ويكون كيانًا متميزًا عن كيانات المجموعة الأخرى في المملكة. لا يباشر عمليات تجارية مدرة للإيراد خارج أنشطة المقر المرخصة؛ وتشمل التزاماته بدء الأنشطة الإلزامية خلال 6 أشهر، و3 أنشطة اختيارية على الأقل وتوظيف 15 موظفًا بدوام كامل خلال سنة، منهم 3 مسؤولين تنفيذيين بالمستويات المحددة. افصل بين احتياجات إدارة المجموعة ونشاط التشغيل. وبعد السجل، تبقى متطلبات العنوان والضرائب والعمل والتأمينات والتراخيص التشغيلية بحسب النشاط. تميّز هيئة الزكاة والضريبة والجمارك بين حصص غير السعوديين في شركات الأموال المقيمة ونشاط غير المقيم عبر منشأة دائمة؛ راجع ضريبة الدخل والاستقطاع عند تحويل الأرباح والمدفوعات للخارج مع مختص، دون افتراض معاملة ضريبية أو تكلفة موحدة.",
      en: "Choose the entity before completing the application. An LLC, foreign branch and simplified joint-stock company differ in governance, financing and obligations. Under Companies Law Article 156, an LLC has separate financial liability; shareholder liability for its debts is limited to their capital contribution. A branch operates the foreign company's business in the Kingdom under Articles 236–239, with local obligations concerning its documents and financial statements under the law. Compare ownership, management and signing authority, financing, risk exposure, permitted activities and expansion plans. A locally incorporated LLC subsidiary can have one or more owners, subject to activity rules, with its own constitutional documents and management; a branch relies on the foreign company’s resolution and delegated manager authority. The regional headquarters program is for multinational groups coordinating and managing regional businesses. MISA’s 13-04 guide requires two valid registrations for different entities and the latest audited annual accounts; the RHQ is distinct from the group’s other Saudi entities. It cannot directly earn commercial revenue outside its licensed RHQ activities. Mandatory activities start within 6 months, at least 3 optional activities and 15 full-time employees within one year, including 3 executives at the specified levels. Separate regional management needs from operating activities. After registration, address, tax, employment, social insurance and operating requirements depend on the activity. ZATCA distinguishes non-Saudi interests in resident capital companies from non-residents conducting business through a permanent establishment. Review income and withholding tax on profit transfers and other cross-border payments with a qualified adviser; do not assume identical tax treatment or universal costs.",
      zh: "应先选择实体形式，再填写申请。有限责任公司、外国公司分支机构及简化股份公司在治理、融资和义务方面各不相同。根据《公司法》第156条，有限责任公司具有独立财产，股东对公司债务的责任以其出资额为限。外国公司分支机构依据第236至239条在沙特开展境外公司的业务，并依法承担当地文件及财务报表相关义务。比较所有权、管理及签字权限、融资、风险承担、获准业务及扩张计划。本地设立的有限责任公司子公司可有一名或多名股东，但须符合业务条件，并拥有独立章程和管理机构；分支机构依赖境外公司的决议和经理授权。地区总部计划面向协调及管理区域业务的跨国集团。投资部第13-04版指南要求提交两个不同实体的有效商业登记及最近年度经审计财务报表，地区总部须与集团在沙特的其他实体区分。不得直接开展许可范围外产生商业收入的业务。登记后6个月内开展必选活动，1年内开展至少3项可选活动并聘用至少15名全职员工，其中包括3名规定级别的高管。应区分区域管理需求与经营业务。注册后仍有与业务相关的地址、税务、劳动、社保及经营许可要求。沙特税务局区分居民资本公司中的非沙特股东权益与非居民通过常设机构开展的业务；利润汇出及其他跨境付款涉及的所得税和预提税应由合格顾问核查，不应假定统一税务处理或成本。",
    },
    budget: {
      ar: "تعرض خدمة تأسيس الشركة ذات المسؤولية المحدودة بوزارة التجارة 1,200 ريال للسجل و500 ريال للنشر، مع ضريبة قيمة مضافة 15%. هذه بنود خدمة محددة وليست إجمالي تأسيس شركة أجنبية. افصل في ميزانيتك رأس المال المطلوب بحسب الشكل والنشاط (وليس رسمًا حكوميًا)، ورسوم التسجيل الاستثماري أو التحديث السنوي التي تحددها الوزارة عند الموافقة على الطلب، ورسوم التأسيس والتراخيص القطاعية ذات الصلة، والترجمة والتصديق، وأتعاب الخدمات. اطلب عرضًا مفصلًا يوضح ما يشمله وما يستثنيه، واحتسب تكاليف التشغيل اللاحقة بصورة مستقلة. لا يوجد إجمالي موحد لجميع الحالات.",
      en: "The Ministry of Commerce LLC service lists SAR 1,200 for registration and SAR 500 for publication, plus 15% VAT. These are specific service items, not the total cost of a foreign-owned business. Budget separately for capital applicable to your legal form and activity (not a government fee), investment registration or annual-update fees determined by MISA upon application approval, applicable incorporation and sector-licence charges, translation and authentication, and professional fees. Request an itemized quote showing inclusions and exclusions, and budget ongoing operating expenses separately. There is no universal total for every case.",
      zh: "商务部有限责任公司设立服务列示商业注册费1,200里亚尔、公告费500里亚尔，另加15%增值税。这些只是特定服务项目，并非外资公司设立总成本。预算应分别列出适用于法律形式及业务活动的资本金（并非政府收费）、投资部在批准申请时确定的投资登记或年度更新费用、适用的设立及行业许可收费、翻译与认证费用，以及专业服务费。要求报价逐项说明所含及不含费用，并另行核算后续经营支出。不存在适用于所有情况的统一总价。",
    },
    q: {
      ar: "هل إصدار السجل يعني أن الشركة جاهزة للتشغيل؟",
      en: "Does commercial registration mean the business can operate immediately?",
      zh: "取得商业注册是否即可立即营业？",
    },
    a: {
      ar: "قد تبقى تراخيص مرتبطة بالنشاط والموقع، وتجهيزات بنكية وضريبية وعمالية.",
      en: "Activity and premises licences, banking, tax and employment steps may still be needed.",
      zh: "仍可能需要业务或场所许可，以及银行、税务和劳动手续。",
    },
    references: [
      {
        label: "Ministry of Commerce · LLC service and fees",
        url: "https://mc.gov.sa/en/eservices/Pages/ServiceDetails.aspx?sid=99",
      },
      {
        label: "Ministry of Commerce · Investment company incorporation",
        url: "https://mc.gov.sa/ar/eservices/pages/ServiceDetails.aspx?sID=20",
      },
      {
        label: "Ministry of Commerce · Incorporation and foreign branch FAQ",
        url: "https://mc.gov.sa/en/FAQ/pages/default.aspx?sid=300",
      },
      {
        label: "MISA · Registration and annual-update fee determination",
        url: "https://eservices.misa.gov.sa/en/cms/sagia-cms-TandC-registration",
      },
      {
        label: "Companies Law · Articles 156 and 236–239",
        url: "https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/a8376aea-1bc3-49d4-9027-aed900b555af/1",
      },
      {
        label: "MISA · Regional headquarters and investor services",
        url: "https://eservices.misa.gov.sa/en/investorServicesOverview",
      },
      {
        label: "MISA · Investor Guide 13-04 (RHQ requirements)",
        url: "https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_EN.pdf#page=61",
      },
      {
        label: "MISA · Investor Guide 13-04 (RHQ obligations)",
        url: "https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_EN.pdf#page=63",
      },
      {
        label: "ZATCA · Income tax scope",
        url: "https://zatca.gov.sa/en/RulesRegulations/Taxes/Pages/IncomeTaxlaw.aspx",
      },
      {
        label: "ZATCA · Withholding tax",
        url: "https://zatca.gov.sa/en/eServices/Pages/eServices-043.aspx",
      },
    ],
  },
  "corporate-banking": {
    prepare: [
      {
        ar: "للشركة المقيمة في السعودية: السجل التجاري وعقد التأسيس أو النظام الأساس وملاحقه، وهوية المدير والتحقق من أعضاء المجلس والملاك بحسب الشكل القانوني، ومستند التفويض وهويات المخولين بإدارة الحساب. وتوجد متطلبات أو استثناءات خاصة لبعض الكيانات.",
        en: "For a company resident in Saudi Arabia: commercial registration, constitutional documents and annexes, manager identification, board and owner verification as applicable to the legal form, authorisation and IDs of account operators. Some entity types have additional requirements or exceptions.",
        zh: "对于沙特居民公司：商业登记、公司设立章程及附件、负责人身份证明、按实体形式核验董事和所有人，以及账户操作授权与人员身份证明。部分实体另有要求或例外。",
      },
      {
        ar: "جهز بيانات هيكل الملكية والمستفيد الحقيقي من الأشخاص الطبيعيين، والغرض من الحساب ومصدر الأموال والتعاملات المتوقعة بحسب تقييم المخاطر. يتحقق البنك من الهوية والصلاحيات ولا يكتفي بمجرد إقرار العميل.",
        en: "Prepare the ownership chain to the natural-person beneficial owner, purpose of the account, source of funds and expected transactions according to risk. The bank verifies identity and authority rather than relying solely on a customer declaration.",
        zh: "按风险评估准备直至自然人实际受益人的股权结构、开户目的、资金来源及预期交易资料。银行须核验身份和权限，不能仅依赖客户声明。",
      },
      {
        ar: "للشركة غير المقيمة وغير المصرفية التي لديها عقد أو مشروع في السعودية: اسأل البنك عن مسار القاعدة 300.2.3، ولا تبدأ بقائمة الشركة المقيمة. يستمر الحساب عادة بمدة العقد أو المشروع وفق شروط القاعدة. راجع مع البنك الموافقات المطلوبة، ووثائق تأسيس الشركة، وتفويض الموقّعين من المقر الرئيس المصدّق من السفارة السعودية قبل إرسال مستنداتك.",
        en: "For a non-resident, non-bank company with a contract or project in Saudi Arabia, ask the bank about Rule 300.2.3 rather than starting with the resident-company checklist. The account is tied to the contract or project term under that rule. Confirm the approvals, constitutional documents and Saudi embassy-certified head-office authorisation for signatories with the bank before sharing documents.",
        zh: "在沙特拥有合同或项目的非居民、非银行公司，应先向银行咨询规则300.2.3，不宜直接套用居民公司清单。该规则下的账户与合同或项目期限有关。提交材料之前，请向银行核实所需批准文件、公司章程及经沙特使馆认证的总部签字授权。",
      },
    ],
    insight: {
      ar: "ملف مصرفي واضح يبدأ بتطابق اسم الكيان ونشاطه والملاك والمفوضين. تميز قواعد البنك المركزي بين الشركات المقيمة (300.1.3) والكيانات غير المقيمة (300.2). للشركات غير الخليجية وغير المصرفية التي لا تملك عقودًا أو مشاريع في المملكة قيود واستثناءات محددة؛ أما المسار المرتبط بعقد أو مشروع فيخضع لشروطه ومدته. لا تُعمم وثائق الشركة المقيمة على هذه المسارات.",
      en: "A clear bank file aligns the entity name, activities, owners and signatories. SAMA distinguishes resident companies (Rule 300.1.3) from non-resident entities (Rule 300.2). Non-GCC, non-bank companies without Saudi contracts or projects face specific restrictions and exceptions; contract or project accounts have their own conditions and duration. Resident-company documentation is not a universal checklist.",
      zh: "开户资料中的实体名称、业务、所有人及签字人须一致。沙特央行区分居民公司（规则300.1.3）与非居民实体（规则300.2）。在沙特无合同或项目的非海合会、非银行公司受专门限制及例外条款约束；合同或项目账户另有适用条件及期限。居民公司的材料清单不能通用于其他途径。",
    },
    budget: {
      ar: "اسأل البنك عن الحد الأدنى للرصيد ورسوم الحساب والتحويلات والقنوات الرقمية. افصل الرسوم البنكية وأي رسوم حكومية مستحقة عن أتعاب الاستشارة وتجهيز الملف. اكتمال الأوراق لا يلغي فحص الامتثال؛ القرار النهائي للبنك ولا ضمان للقبول أو مدة فتح الحساب.",
      en: "Ask the bank about minimum balances, account charges, transfers and digital services. Keep bank charges and any applicable government fees separate from advisory and document-preparation fees. Complete paperwork does not replace compliance checks; the bank makes the final decision, with no guarantee of approval or opening time.",
      zh: "向银行核实最低余额、账户、转账及数字服务费用。银行费用及任何适用的政府收费与咨询和材料准备服务费分开。材料齐全不能替代合规审查；最终由银行决定，不保证批准或开户时间。",
    },
    q: {
      ar: "هل يمكن فتح حساب لشركة أجنبية دون سجل تجاري سعودي؟",
      en: "Can a foreign company open a Saudi bank account without a Saudi commercial registration?",
      zh: "外国公司没有沙特商业登记，能否在沙特开户？",
    },
    a: {
      ar: "لا تفترض أن السجل الأجنبي يكفي. إذا كانت الشركة قائمة في السعودية، ابدأ بقائمة مستندات الشركات المقيمة. وإذا لم يكن لها كيان مسجل في المملكة لكن لديها عقد أو مشروع فيها، اسأل البنك عن المسار الخاص بالعقد ومدته. أما الشركة غير المصرفية من خارج دول مجلس التعاون، إذا كانت غير مقيمة ولا عقد أو مشروع لها في السعودية، فلا يُفتح لها حساب أعمال عادي بموجب قاعدة البنك المركزي السعودي 300.2.2؛ والاستثناءات تقتصر على أنواع محددة من الحسابات الوسيطة. تحقق من الأهلية ومتطلبات الحضور قبل إرسال أي مستندات.",
      en: "Do not assume a foreign registration is enough. For a company established in Saudi Arabia, start with the resident-company checklist. If the company has no Saudi establishment but has a contract or project in the Kingdom, ask the bank about the project route and its duration. Under Saudi Central Bank Rule 300.2.2, a non-resident, non-bank company from outside the GCC without a Saudi contract or project cannot open an ordinary business account. The exceptions are limited to specific intermediary accounts. Confirm eligibility and attendance requirements before sending documents.",
      zh: "境外登记文件不一定足够。已在沙特设立的公司，可先查看居民公司材料清单。未在沙特设立实体、但在当地有合同或项目的公司，应向银行咨询项目开户途径及期限。根据沙特中央银行规则 300.2.2，在沙特没有合同或项目的非海合会籍非居民、非银行公司不得开立普通企业账户，例外仅限特定的中介账户。提交文件前，请向银行确认资格及到场要求。",
    },
    references: [
      {
        label: "SAMA · Resident companies (300.1.3)",
        url: "https://rulebook.sama.gov.sa/en/30013-resident-companies",
      },
      {
        label: "SAMA · Non-resident entities (300.2)",
        url: "https://rulebook.sama.gov.sa/en/3002-non-resident-juristic-persons",
      },
      {
        label: "SAMA · Non-resident non-GCC companies without local projects (300.2.2)",
        url: "https://rulebook.sama.gov.sa/en/30022-non-resident-non-banking-non-gcc-companies-and-businesses-no-contracts-or-projects-saudi",
      },
      {
        label: "SAMA · Non-resident contracts and projects (300.2.3)",
        url: "https://rulebook.sama.gov.sa/en/30023-non-resident-and-non-banking-companies-and-businesses-contracts-or-projects-saudi-arabia",
      },
      {
        label: "SAMA · Risk-based due diligence and beneficial owner identification",
        url: "https://rulebook.sama.gov.sa/en/entiresection/3634",
      },
    ],
  },
  "contract-drafting": {
    prepare: [
      {
        ar: "هويات وصفات الأطراف وصلاحيات التوقيع وموضوع التعاقد.",
        en: "Party identities, legal capacity, signing authority and contract purpose.",
        zh: "当事人身份、法律资格、签署权限及合同目的。",
      },
      {
        ar: "نطاق العمل والمقابل والمدة وآلية التسليم والإنهاء والحقوق ذات الحساسية.",
        en: "Scope, consideration, duration, delivery, termination and sensitive rights.",
        zh: "工作范围、对价、期限、交付、终止及重要权利。",
      },
    ],
    insight: {
      ar: "العقد الجيد يوضح من يفعل ماذا، ومتى يُستحق المقابل، وكيف تُدار التغييرات والخلافات. وفي اتفاقيات الشركاء، تستحق صلاحيات الإدارة والقرارات الجوهرية ودخول المستثمرين والتخارج مراجعة مستقلة.",
      en: "A useful contract makes responsibilities, payment triggers, changes and dispute handling clear. Shareholder arrangements also need focused review of management powers, reserved decisions, new investment and exit.",
      zh: "有效的合同应明确责任、付款条件、变更及争议处理。股东安排还应重点审查管理权限、重大决策、新投资及退出机制。",
    },
    budget: {
      ar: "تتأثر الأتعاب بنوع العقد وتعقيده ولغاته ونطاق التفاوض. اتفق على عدد جولات المراجعة وما إذا كانت الترجمة والتوثيق ضمن العرض. تُقدّم المشورة القانونية من مختص مرخّص بعد التحقق من صفته.",
      en: "Fees depend on complexity, languages and negotiation scope. Agree on review rounds and whether translation and authentication are included. Obtain legal advice from an appropriately licensed professional whose status has been verified.",
      zh: "费用取决于复杂程度、语言及谈判范围。应约定审核轮次，以及是否包含翻译和认证。法律意见应由经核实资格的持牌专业人士提供。",
    },
    q: {
      ar: "هل يصلح نموذج عقد عام لكل مشروع؟",
      en: "Is a general template suitable for every project?",
      zh: "通用合同模板是否适合所有项目？",
    },
    a: {
      ar: "يصلح نقطة بداية، لكنه يحتاج تكييفاً مع النشاط والأطراف والالتزامات الفعلية؛ لا يعوض المراجعة القانونية.",
      en: "It can be a starting point, but must fit the activity, parties and actual obligations. It does not replace legal review.",
      zh: "可作为起点，但须结合业务、当事人及实际义务调整，不能替代法律审核。",
    },
    references: [
      {
        label: "Ministry of Justice · Licensed lawyers directory",
        url: "https://www.moj.gov.sa/ar/eServices/Pages/10abd1a2-a4c2-4951-a464-ac926eb24417.aspx",
      },
      {
        label: "Bureau of Experts · Saudi laws",
        url: "https://laws.boe.gov.sa/",
      },
    ],
  },
  "premium-residency": {
    prepare: [
      {
        ar: "تحديد المنتج المناسب وجواز السفر والوضع النظامي والمستندات الشخصية المطلوبة.",
        en: "Relevant residency product, passport, immigration status and required personal records.",
        zh: "适用居留产品、护照、合法居留状态及所需个人材料。",
      },
      {
        ar: "أدلة الاستثمار والملكية والتوظيف أو مستندات الأهلية الخاصة بالمنتج المختار.",
        en: "Investment, ownership and employment evidence, or eligibility documents for the selected product.",
        zh: "投资、股权及雇佣证明，或所选产品要求的资格材料。",
      },
    ],
    insight: {
      ar: "ميّز بين إقامة مستثمر الأعمال والإقامة محددة المدة أو الدائمة بالمقابل المالي. يذكر المركز لمسار مستثمر الأعمال استثماراً لا يقل عن 7 ملايين ريال بحسب حصة المتقدم وإثبات توظيف 10 موظفين، مع شروط المحافظة على الاستثمار والتوظيف خلال أول عامين.",
      en: "Distinguish Business Investor Residency from the paid limited or unlimited-duration products. The investor route lists at least SAR 7 million attributable to the applicant and evidence of 10 employees, with investment and employment maintenance conditions for the first two years.",
      zh: "应区分商业投资者居留与付费的限期或永久居留产品。投资者途径列明申请人份额对应投资至少700万里亚尔、提供10名员工的雇佣证明，并须在前两年维持投资及雇佣条件。",
    },
    budget: {
      ar: "يذكر المركز 4,000 ريال مقابلاً لمنتج مستثمر الأعمال؛ وهو مختلف عن حد الاستثمار، وليس سعراً لشراء الأهلية أو الموافقة.",
      en: "The Center lists SAR 4,000 for the Business Investor product. This is distinct from the investment threshold and does not buy eligibility or approval.",
      zh: "居留中心列示商业投资者产品费用为4,000里亚尔，与最低投资额不同，支付该费用不等于取得资格或批准。",
    },
    q: {
      ar: "هل مجرد امتلاك شركة يمنح الإقامة المميزة؟",
      en: "Does owning a company automatically grant Premium Residency?",
      zh: "持有公司是否自动获得高级居留？",
    },
    a: {
      ar: "لا؛ لكل منتج شروط مستقلة وقرار يصدر من المركز بعد تقييم الطلب.",
      en: "No. Each product has its own conditions and requires the Center’s decision after assessment.",
      zh: "不会。每种产品均有独立条件，须经居留中心审核决定。",
    },
    references: [
      {
        label: "Premium Residency Center · Investor product",
        url: "https://pr.gov.sa/product-details-investor-residency",
      },
      {
        label: "Premium Residency Center · Product terms",
        url: "https://pr.gov.sa/services-terms",
      },
    ],
  },
  "investment-funds": {
    prepare: [
      {
        ar: "استراتيجية الاستثمار ونوع الأصول وفئة المستثمرين وحجم الصندوق المستهدف.",
        en: "Investment strategy, asset class, investor category and target fund size.",
        zh: "投资策略、资产类别、投资者类别及目标基金规模。",
      },
      {
        ar: "تحديد مدير الصندوق والجهات المرخصة والأطراف المعنية بالحفظ والإدارة والامتثال.",
        en: "Proposed manager, licensed institutions and custody, administration and compliance arrangements.",
        zh: "拟任管理人、持牌机构以及托管、行政管理及合规安排。",
      },
    ],
    insight: {
      ar: "تبدأ الهيكلة بتحديد طبيعة الصندوق وطريقة الطرح، لا بتأسيس شركة عامة ثم جمع الأموال. تختلف المتطلبات بين الصناديق العامة والخاصة وغيرها، وتُراجع التراخيص والصلاحيات مع مؤسسة سوق مالية مرخصة للنشاط المناسب.",
      en: "Structuring begins with fund type and offering route, rather than forming an ordinary company and raising money. Public, private and other funds have different requirements. Confirm licences and permissions with an institution authorised for the relevant activity.",
      zh: "基金架构应从基金类型及发行方式开始，而非成立普通公司后直接募集资金。公募、私募及其他基金要求不同，应与获准开展相关业务的持牌机构核实许可及权限。",
    },
    budget: {
      ar: "تُفصل رسوم التأسيس والهيكلة عن الإدارة والحفظ والتشغيل والتدقيق والالتزامات التنظيمية. ولا يمثل دفع الأتعاب أو إصدار سجل تجاري موافقة على طرح الصندوق أو إدارة أموال الغير.",
      en: "Separate structuring and establishment costs from management, custody, administration, audit and regulatory expenses. Paying fees or obtaining commercial registration does not authorise a fund offering or third-party asset management.",
      zh: "应分别核算架构与设立成本，以及管理、托管、行政、审计和监管费用。支付费用或取得商业注册不代表获准发行基金或管理他人资产。",
    },
    q: {
      ar: "هل التسجيل الاستثماري يغني عن ترخيص هيئة السوق المالية؟",
      en: "Does investment registration replace CMA authorisation?",
      zh: "投资登记能否替代资本市场管理局许可？",
    },
    a: {
      ar: "لا؛ ممارسة الأنشطة المالية المنظمة تتطلب الترخيص أو الإجراء المقرر لها من الهيئة.",
      en: "No. Regulated financial activities require the applicable CMA authorisation or procedure.",
      zh: "不能。开展受监管金融业务须取得适用的资本市场管理局许可或完成规定程序。",
    },
    references: [
      {
        label: "CMA · Investment funds regulations",
        url: "https://cma.gov.sa/en/RulesRegulations/Regulations/Pages/default.aspx",
      },
      {
        label: "CMA · Regulatory FAQs",
        url: "https://cma.gov.sa/en/RulesRegulations/FAQ/Pages/FAQs.aspx",
      },
    ],
  },
};

/**
 * Original editorial decision prompts. These are planning questions, not
 * regulatory requirements or assertions about approval eligibility.
 */
export const decisionPrompts: Record<string, Text[]> = {
  "misa-license": [
    { ar: "هل نشاطك المقترح مصنف بدقة، وهل راجعت إن كان يخضع لموافقة قطاعية إضافية؟", en: "Have you classified the proposed activity accurately and checked whether sector approval is also needed?", zh: "是否准确界定拟开展的业务，并核实是否需要额外行业批准？" },
    { ar: "هل صفة المستثمر وهيكل الملكية والمستندات متسقة مع مسار التقديم المختار؟", en: "Do the investor category, ownership structure and documents match the intended application route?", zh: "投资者类别、股权结构及材料是否符合拟选申请途径？" },
    { ar: "هل ميزانيتك تفصل التسجيل عن التأسيس والتراخيص الأخرى؟", en: "Does your budget separate registration from incorporation and other licences?", zh: "预算是否区分投资登记、公司设立及其他许可费用？" }
  ],
  "company-formation": [
    { ar: "ما الشكل القانوني الأنسب لطبيعة الشركاء والإدارة وخطة النمو؟", en: "Which legal form best fits the shareholders, management and growth plan?", zh: "哪种法律形式最符合股东、管理与增长计划？" },
    { ar: "هل راجعت المتطلبات التي تستمر بعد صدور السجل التجاري؟", en: "Have you identified the obligations that continue after commercial registration?", zh: "是否明确取得商业注册后仍需履行的义务？" },
    { ar: "هل عرض التكلفة يفصل الرسوم الحكومية عن رأس المال والخدمات المهنية؟", en: "Does the quote separate government charges, capital and professional fees?", zh: "报价是否分别列出政府收费、资本金及专业服务费？" }
  ],
  "corporate-banking": [
    { ar: "هل تتطابق أسماء الملاك والمفوّضين ونشاط الشركة في جميع المستندات؟", en: "Are owners, signatories and company activities consistent across documents?", zh: "所有文件中的股东、签字人与业务信息是否一致？" },
    { ar: "هل حددت المستفيد الحقيقي ومصدر الأموال والتعاملات المتوقعة؟", en: "Have you documented beneficial ownership, source of funds and expected transactions?", zh: "是否准备实际受益人、资金来源及预期交易资料？" },
    { ar: "هل تحققت من شروط البنك للحضور والتحقق والرسوم دون افتراض قبول الطلب؟", en: "Have you checked bank-specific attendance, verification and fees without assuming approval?", zh: "是否核实银行的到场、核验及费用要求，而不预设审批结果？" }
  ],
  "contract-drafting": [
    { ar: "هل صلاحيات التوقيع والالتزامات ومواعيد الدفع محددة دون غموض؟", en: "Are signing powers, obligations and payment triggers clearly defined?", zh: "签署权限、义务及付款条件是否明确？" },
    { ar: "كيف سيتعامل العقد مع التغييرات والخلافات والإنهاء؟", en: "How will the contract address changes, disputes and termination?", zh: "合同如何处理变更、争议与终止？" },
    { ar: "هل حددت نطاق المراجعة القانونية والترجمة والتوثيق مع مختص مؤهل؟", en: "Have you agreed on legal review, translation and authentication scope with a qualified professional?", zh: "是否与合格专业人士明确法律审核、翻译与认证范围？" }
  ],
  "premium-residency": [
    { ar: "أي منتج إقامة تنطبق عليه ظروفك، وما المستندات الخاصة به؟", en: "Which residency product fits your circumstances and what evidence does it require?", zh: "哪类居留产品适合您的情况，需要哪些证明？" },
    { ar: "هل فرّقت بين المقابل المالي للمنتج ومتطلبات الاستثمار أو التوظيف؟", en: "Have you distinguished the product fee from investment or employment conditions?", zh: "是否区分产品费用与投资或雇佣条件？" },
    { ar: "ما المستندات والالتزامات المالية الخاصة بالمنتج؟", en: "What documents and financial commitments apply to the product?", zh: "该产品有哪些材料和财务要求？" }
  ],
  "investment-funds": [
    { ar: "هل حددت نوع الصندوق وطريقة الطرح وفئة المستثمرين المستهدفين؟", en: "Have you defined the fund type, offering route and target investor category?", zh: "是否明确基金类型、发行方式及目标投资者类别？" },
    { ar: "من الجهة المرخصة التي ستتولى الإدارة، وما مسؤوليات الحفظ والامتثال؟", en: "Which authorised institution will manage the fund, custody and compliance responsibilities?", zh: "哪家持牌机构负责基金管理、托管及合规？" },
    { ar: "هل فصلت تكاليف الهيكلة عن المصروفات التشغيلية والالتزامات التنظيمية؟", en: "Have you separated structuring costs from operating and regulatory expenses?", zh: "是否区分架构成本、运营费用及监管支出？" }
  ]
};

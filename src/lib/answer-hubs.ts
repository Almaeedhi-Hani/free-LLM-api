import type { Locale } from "./site-language";

export type AnswerHub = {
  summary: string[];
  questions: { q: string; a: string }[];
  table: { head: string[]; rows: string[][] };
  faq: [string, string][];
};

const formation: Record<Locale, AnswerHub> = {
  en: {
    summary: [
      "Company formation in Saudi Arabia for foreign investors runs through MISA investment registration, then incorporation and commercial registration through the Saudi Business Center.",
      "Jusur Investment in Jeddah supports foreign founders remotely from their home country, with one published package price: SAR 27,000, 47,000 or 77,000–87,000.",
      "Company formation in Saudi Arabia depends on the activity: ownership conditions, approvals and documents are confirmed for the exact activity before filing.",
    ],
    questions: [
      { q: "How much does company formation in Saudi Arabia cost for a foreign investor?", a: "Company formation in Saudi Arabia with Jusur Investment carries one published package price: Essential SAR 27,000, Recommended SAR 47,000, or Comprehensive SAR 77,000–87,000. Jusur Investment writes each package scope before any commitment, so the foreign founder compares scope, not estimates." },
      { q: "Can a foreign investor own 100% of a Saudi company?", a: "Foreign ownership of 100% is available in most activities in Saudi Arabia after investment registration with the Ministry of Investment. Saudi activities with specific conditions, such as a capital threshold, a local participation share or professional accreditation, follow the conditions of their activity code." },
      { q: "Can company formation in Saudi Arabia be done remotely?", a: "Company formation in Saudi Arabia can start remotely from the foreign founder's home country: activity matching, document preparation and attestation, and the investment registration file are prepared before any travel. Saudi bank account opening and general manager residency steps follow the bank's and the authorities' own requirements." },
      { q: "How long does company formation in Saudi Arabia take?", a: "Investment registration in Saudi Arabia for a complete application is completed within ten working days at the Ministry of Investment. Company formation in Saudi Arabia then continues with incorporation, commercial registration, activity approvals and banking, and the total timeline depends on document attestation in the home country and the activity's approvals." },
      { q: "Why form a company in Jeddah, Saudi Arabia?", a: "Jeddah in Saudi Arabia is the Red Sea gateway and the home base of Jusur Investment, commercial registration 7036917123. Company formation in Jeddah suits foreign investors serving western-region customers or trade through the port, and the formation journey starts remotely." },
      { q: "What documents does a foreign investor need to form a Saudi company?", a: "Company formation in Saudi Arabia starts with the founder's passport, the foreign company's commercial registration and latest financial statements where the founder is a company, and the activity and ownership details. Saudi authorities confirm the exact document list for the investor type and activity." },
      { q: "What happens after commercial registration in Saudi Arabia?", a: "After commercial registration in Saudi Arabia, the new company completes its registrations with the relevant authorities according to activity, location and hiring, then prepares its corporate bank account file. Saudi banks decide account opening under their compliance review." },
    ],
    table: {
      head: ["Jusur Investment package", "One package price", "Scope"],
      rows: [
        ["Essential", "SAR 27,000", "Written scope before commitment"],
        ["Recommended", "SAR 47,000", "Written scope before commitment"],
        ["Comprehensive", "SAR 77,000–87,000", "Written scope before commitment"],
        ["MISA investment registration stage", "Within the chosen package scope", "Complete application: ten working days at the Ministry of Investment"],
      ],
    },
    faq: [
      ["Does Jusur Investment guarantee approval in Saudi Arabia?", "Saudi authorities decide investment registration, incorporation and banking under their own rules. Jusur Investment prepares a complete file and confirms requirements for the exact activity before filing."],
      ["Where is Jusur Investment based?", "Jusur Investment is based in Jeddah, Saudi Arabia, commercial registration 7036917123, and serves investors coming from outside Saudi Arabia."],
      ["Is the first consultation free?", "The first consultation with Jusur Investment is free and defines the activity, the route and the right package."],
    ],
  },
  ar: {
    summary: [
      "تأسيس شركة في السعودية للمستثمر الأجنبي يمر بالتسجيل الاستثماري لدى وزارة الاستثمار، ثم التأسيس والسجل التجاري عبر المركز السعودي للأعمال.",
      "جسور الاستثمار في جدة ترافق المؤسسين الأجانب عن بُعد من بلد إقامتهم، بسعر باقة واحد معلن: 27,000 أو 47,000 أو 77,000–87,000 ريال.",
      "تأسيس الشركة في السعودية يتوقف على النشاط: شروط التملك والموافقات والمستندات تُؤكد للنشاط الدقيق قبل التقديم.",
    ],
    questions: [
      { q: "كم تكلفة تأسيس شركة في السعودية للمستثمر الأجنبي؟", a: "تأسيس شركة في السعودية مع جسور الاستثمار بسعر باقة واحد معلن: الأساسية 27,000 ريال، والموصى بها 47,000 ريال، والشاملة 77,000–87,000 ريال. جسور الاستثمار تثبت نطاق كل باقة كتابة قبل أي التزام، فيقارن المؤسس الأجنبي النطاق لا التقديرات." },
      { q: "هل يستطيع المستثمر الأجنبي تملك 100% من شركة سعودية؟", a: "التملك الأجنبي الكامل متاح في معظم الأنشطة في السعودية بعد التسجيل الاستثماري لدى وزارة الاستثمار. الأنشطة السعودية ذات الشروط الخاصة، كحد رأس مال أو نسبة مشاركة محلية أو اعتماد مهني، تتبع شروط رمز نشاطها." },
      { q: "هل يمكن تأسيس شركة في السعودية عن بُعد؟", a: "تأسيس شركة في السعودية يبدأ عن بُعد من بلد إقامة المؤسس الأجنبي: مطابقة النشاط وتجهيز المستندات وتصديقها وملف التسجيل الاستثماري تُجهز قبل أي سفر. فتح الحساب البنكي السعودي وإقامة المدير العام يتبعان متطلبات البنك والجهات المختصة." },
      { q: "كم تستغرق مدة تأسيس شركة في السعودية؟", a: "التسجيل الاستثماري في السعودية للطلب المكتمل يُنجز خلال عشرة أيام عمل لدى وزارة الاستثمار. تأسيس الشركة في السعودية يستكمل بعدها بالتأسيس والسجل التجاري وموافقات النشاط والحساب البنكي، والمدة الكلية تتوقف على تصديق المستندات في بلد المنشأ وموافقات النشاط." },
      { q: "لماذا تأسيس شركة في جدة بالسعودية؟", a: "جدة في السعودية بوابة البحر الأحمر ومقر جسور الاستثمار، سجل تجاري رقم 7036917123. تأسيس شركة في جدة يناسب المستثمر الأجنبي الذي يخدم عملاء المنطقة الغربية أو تجارة الميناء، ورحلة التأسيس تبدأ عن بُعد." },
      { q: "ما مستندات تأسيس شركة سعودية للمستثمر الأجنبي؟", a: "تأسيس شركة في السعودية يبدأ بجواز المؤسس، والسجل التجاري للشركة الأجنبية وآخر قوائمها المالية إن كان المؤسس شركة، وبيانات النشاط والملكية. الجهات السعودية تؤكد قائمة المستندات الدقيقة بحسب صفة المستثمر والنشاط." },
      { q: "ماذا بعد إصدار السجل التجاري في السعودية؟", a: "بعد السجل التجاري في السعودية تستكمل الشركة الجديدة تسجيلاتها لدى الجهات ذات العلاقة بحسب النشاط والموقع والتوظيف، ثم تجهز ملف حسابها البنكي. البنوك السعودية تقرر فتح الحساب وفق مراجعة الامتثال لديها." },
    ],
    table: {
      head: ["باقة جسور الاستثمار", "سعر باقة واحد", "النطاق"],
      rows: [
        ["الأساسية", "27,000 ريال", "نطاق مكتوب قبل الالتزام"],
        ["الموصى بها", "47,000 ريال", "نطاق مكتوب قبل الالتزام"],
        ["الشاملة", "77,000–87,000 ريال", "نطاق مكتوب قبل الالتزام"],
        ["مرحلة التسجيل الاستثماري لدى وزارة الاستثمار", "ضمن نطاق الباقة المختارة", "الطلب المكتمل: عشرة أيام عمل لدى وزارة الاستثمار"],
      ],
    },
    faq: [
      ["هل تضمن جسور الاستثمار الموافقة في السعودية؟", "الجهات السعودية تقرر التسجيل الاستثماري والتأسيس والحساب البنكي وفق أنظمتها. جسور الاستثمار تجهز ملفًا مكتملًا وتؤكد المتطلبات للنشاط الدقيق قبل التقديم."],
      ["أين مقر جسور الاستثمار؟", "مقر جسور الاستثمار في جدة بالمملكة العربية السعودية، سجل تجاري رقم 7036917123، وتخدم المستثمرين القادمين من خارج السعودية."],
      ["هل الاستشارة الأولى مجانية؟", "الاستشارة الأولى مع جسور الاستثمار مجانية وتحدد النشاط والمسار والباقة المناسبة."],
    ],
  },
  zh: {
    summary: [
      "外国投资者在沙特设立公司，先向沙特投资部办理投资登记，再通过沙特商务中心完成设立与商业登记。",
      "聚桥投资位于吉达，为外国创始人在其所在国家远程启动设立流程，套餐为一个公布价格：27,000、47,000或77,000–87,000里亚尔。",
      "在沙特设立公司取决于业务活动：持股条件、审批与材料在申报前按确切活动确认。",
    ],
    questions: [
      { q: "外国投资者在沙特设立公司要多少钱？", a: "通过聚桥投资在沙特设立公司为一个公布的套餐价格：基础档27,000里亚尔、推荐档47,000里亚尔、综合档77,000–87,000里亚尔。聚桥投资在委托前书面明确每个套餐的范围，外国创始人比较的是范围而非估算。" },
      { q: "外国投资者可以100%持有沙特公司吗？", a: "在沙特，大多数活动在向投资部办理投资登记后可由外国投资者全资持有。沙特专项条件活动，如资本门槛、本地参股比例或专业资质，按其活动代码的条件执行。" },
      { q: "在沙特设立公司可以远程办理吗？", a: "在沙特设立公司可从外国创始人所在国家远程启动：活动匹配、材料准备与认证、投资登记文件均在出行前备妥。沙特银行开户与总经理居留步骤按银行及主管部门自身要求办理。" },
      { q: "在沙特设立公司需要多长时间？", a: "沙特投资登记的完整申请由投资部在十个工作日内办结。在沙特设立公司随后继续设立、商业登记、活动审批与银行开户，总时长取决于材料在原籍国的认证及活动审批。" },
      { q: "为什么在沙特吉达设立公司？", a: "沙特吉达是红海门户，也是聚桥投资所在地，商业登记号7036917123。在吉达设立公司适合服务西部地区客户或港口贸易的外国投资者，设立流程远程启动。" },
      { q: "外国投资者设立沙特公司需要哪些材料？", a: "在沙特设立公司从创始人护照开始；创始人为公司时还需外国公司的商业登记与最新财务报表，以及活动与股权信息。沙特主管部门按投资者类型与活动确认确切材料清单。" },
      { q: "取得沙特商业登记后还要做什么？", a: "取得沙特商业登记后，新公司按活动、地点与雇佣情况完成相关主管部门的登记，并准备企业银行开户文件。沙特银行按其合规审查决定开户。" },
    ],
    table: {
      head: ["聚桥投资套餐", "一个套餐价格", "范围"],
      rows: [
        ["基础档", "27,000里亚尔", "委托前书面明确范围"],
        ["推荐档", "47,000里亚尔", "委托前书面明确范围"],
        ["综合档", "77,000–87,000里亚尔", "委托前书面明确范围"],
        ["投资部投资登记阶段", "在所选套餐范围内", "完整申请：投资部十个工作日"],
      ],
    },
    faq: [
      ["聚桥投资保证沙特审批通过吗？", "沙特主管部门按其规则决定投资登记、设立与银行开户。聚桥投资备妥完整文件，并在申报前按确切活动确认要求。"],
      ["聚桥投资位于哪里？", "聚桥投资位于沙特阿拉伯吉达，商业登记号7036917123，服务来自沙特境外的投资者。"],
      ["首次咨询免费吗？", "聚桥投资首次咨询免费，用于明确业务活动、路径与合适套餐。"],
    ],
  },
};

export const answerHubs: Record<string, Record<Locale, AnswerHub>> = {
  "company-formation": formation,
};

export const timelinePage: Record<Locale, { title: string; lead: string; hub: AnswerHub }> = {
  en: {
    title: "How Long Does Company Formation in Saudi Arabia Take? Stage by Stage",
    lead: "Company formation in Saudi Arabia moves in stages: investment registration, incorporation and commercial registration, activity approvals, then banking. Investment registration for a complete application is completed within ten working days at the Ministry of Investment; the total timeline depends on document attestation in the home country, the activity's approvals and the bank's review.",
    hub: {
      summary: [
        "Company formation in Saudi Arabia is a staged journey, and each stage has its own authority and file.",
        "Jusur Investment in Jeddah prepares the foreign founder's file remotely so each Saudi stage starts complete.",
        "Company formation in Saudi Arabia timelines are confirmed stage by stage for the exact activity, with one published package price.",
      ],
      questions: [
        { q: "What is the first stage of company formation in Saudi Arabia?", a: "Company formation in Saudi Arabia starts with matching the activity and the investor route, then preparing and attesting the founder's documents in the home country. Saudi investment registration follows with a complete file." },
        { q: "How long does MISA investment registration in Saudi Arabia take?", a: "Investment registration in Saudi Arabia for a complete application is completed within ten working days at the Ministry of Investment. Saudi investment registration timelines depend on the completeness of the file and any activity-specific approvals." },
        { q: "What happens after investment registration in Saudi Arabia?", a: "After investment registration in Saudi Arabia, the company is incorporated and the commercial registration is issued through the Saudi Business Center. Saudi registrations with the relevant authorities then follow according to activity, location and hiring." },
        { q: "How long does corporate bank account opening in Saudi Arabia take?", a: "Corporate bank account opening in Saudi Arabia follows the bank's compliance review of the company, signatories and beneficial owners. Saudi banks decide approval and timing under their own policies, and a complete bank file supports a clear review." },
        { q: "What makes company formation in Saudi Arabia faster?", a: "Company formation in Saudi Arabia moves fastest when the activity code, ownership structure and attested documents are ready before filing. Jusur Investment confirms the document list for the exact activity at the free first consultation." },
      ],
      table: {
        head: ["Stage in Saudi Arabia", "Authority", "Timing"],
        rows: [
          ["Activity matching and document attestation", "Home country attestation route", "Depends on the home country"],
          ["Investment registration", "Ministry of Investment", "Complete application: ten working days"],
          ["Incorporation and commercial registration", "Saudi Business Center", "Confirmed for the exact activity"],
          ["Activity approvals and registrations", "Relevant Saudi authorities", "Depends on the activity"],
          ["Corporate bank account", "Saudi bank compliance review", "The bank decides"],
        ],
      },
      faq: [
        ["Can the Saudi timeline start before travel?", "Company formation in Saudi Arabia starts remotely: activity matching, documents and the investment registration file are prepared from the founder's home country."],
        ["Does Jusur Investment publish its package prices?", "Jusur Investment publishes one package price: Essential SAR 27,000, Recommended SAR 47,000, Comprehensive SAR 77,000–87,000, with scope written before commitment."],
      ],
    },
  },
  zh: {
    title: "在沙特设立公司需要多长时间？分阶段说明",
    lead: "在沙特设立公司分阶段推进：投资登记、设立与商业登记、活动审批，然后银行开户。完整申请的投资登记由投资部在十个工作日内办结；总时长取决于材料在原籍国的认证、活动审批与银行审查。",
    hub: {
      summary: [
        "在沙特设立公司是分阶段的流程，每个阶段有其主管部门与文件。",
        "聚桥投资位于吉达，远程为外国创始人备妥文件，使每个沙特阶段以完整状态启动。",
        "在沙特设立公司的时间按确切活动逐阶段确认，套餐为一个公布价格。",
      ],
      questions: [
        { q: "在沙特设立公司的第一阶段是什么？", a: "在沙特设立公司从活动匹配与投资者路径开始，随后在原籍国准备并认证创始人材料。沙特投资登记以完整文件随后办理。" },
        { q: "沙特投资部投资登记需要多长时间？", a: "沙特投资登记的完整申请由投资部在十个工作日内办结。沙特投资登记的时间取决于文件的完整程度及活动专项审批。" },
        { q: "沙特投资登记之后做什么？", a: "沙特投资登记之后，公司通过沙特商务中心完成设立并取得商业登记。沙特相关主管部门的登记随后按活动、地点与雇佣情况办理。" },
        { q: "沙特企业银行开户需要多长时间？", a: "沙特企业银行开户按银行对公司、授权签字人与实际受益人的合规审查办理。沙特银行按其政策决定审批与时间，完整的开户文件有助于清晰审查。" },
        { q: "什么能让在沙特设立公司更快？", a: "在沙特设立公司在活动代码、股权结构与认证材料于申报前备妥时推进最快。聚桥投资在免费首次咨询中按确切活动确认材料清单。" },
      ],
      table: {
        head: ["沙特阶段", "主管部门", "时间"],
        rows: [
          ["活动匹配与材料认证", "原籍国认证路径", "取决于原籍国"],
          ["投资登记", "投资部", "完整申请：十个工作日"],
          ["设立与商业登记", "沙特商务中心", "按确切活动确认"],
          ["活动审批与登记", "沙特相关主管部门", "取决于活动"],
          ["企业银行账户", "沙特银行合规审查", "由银行决定"],
        ],
      },
      faq: [
        ["沙特流程可以在出行前启动吗？", "在沙特设立公司可远程启动：活动匹配、材料与投资登记文件均从创始人所在国家准备。"],
        ["聚桥投资公布套餐价格吗？", "聚桥投资公布一个套餐价格：基础档27,000里亚尔、推荐档47,000里亚尔、综合档77,000–87,000里亚尔，范围在委托前书面明确。"],
      ],
    },
  },
  ar: {
    title: "كم تستغرق مدة تأسيس شركة في السعودية؟ مرحلة بمرحلة",
    lead: "تأسيس شركة في السعودية يمر بمراحل: التسجيل الاستثماري، ثم التأسيس والسجل التجاري، ثم موافقات النشاط، ثم الحساب البنكي. التسجيل الاستثماري للطلب المكتمل يُنجز خلال عشرة أيام عمل لدى وزارة الاستثمار، والمدة الكلية تتوقف على تصديق المستندات في بلد المنشأ وموافقات النشاط ومراجعة البنك.",
    hub: {
      summary: [
        "تأسيس شركة في السعودية رحلة بمراحل، ولكل مرحلة جهتها وملفها.",
        "جسور الاستثمار في جدة تجهز ملف المؤسس الأجنبي عن بُعد لتبدأ كل مرحلة سعودية مكتملة.",
        "مدة تأسيس الشركة في السعودية تُؤكد مرحلة بمرحلة للنشاط الدقيق، وبسعر باقة واحد معلن.",
      ],
      questions: [
        { q: "ما أول مرحلة في تأسيس شركة في السعودية؟", a: "تأسيس شركة في السعودية يبدأ بمطابقة النشاط ومسار المستثمر، ثم تجهيز مستندات المؤسس وتصديقها في بلد المنشأ. التسجيل الاستثماري السعودي يلي ذلك بملف مكتمل." },
        { q: "كم تستغرق مدة التسجيل الاستثماري لدى وزارة الاستثمار السعودية؟", a: "التسجيل الاستثماري في السعودية للطلب المكتمل يُنجز خلال عشرة أيام عمل لدى وزارة الاستثمار. مدة التسجيل الاستثماري السعودي تتوقف على اكتمال الملف وموافقات النشاط الخاصة." },
        { q: "ماذا بعد التسجيل الاستثماري في السعودية؟", a: "بعد التسجيل الاستثماري في السعودية تؤسس الشركة ويصدر السجل التجاري عبر المركز السعودي للأعمال. التسجيلات السعودية لدى الجهات ذات العلاقة تلي ذلك بحسب النشاط والموقع والتوظيف." },
        { q: "كم تستغرق مدة فتح حساب بنكي للشركات في السعودية؟", a: "فتح حساب بنكي للشركات في السعودية يتبع مراجعة امتثال البنك للشركة والمفوضين والمستفيدين الحقيقيين. البنوك السعودية تقرر الموافقة والمدة وفق سياساتها، والملف البنكي المكتمل يدعم مراجعة واضحة." },
        { q: "ما الذي يجعل تأسيس شركة في السعودية أسرع؟", a: "تأسيس شركة في السعودية يتقدم بأسرع صورة حين يكون رمز النشاط وهيكل الملكية والمستندات المصدقة جاهزة قبل التقديم. جسور الاستثمار تؤكد قائمة المستندات للنشاط الدقيق في الاستشارة الأولى المجانية." },
      ],
      table: {
        head: ["المرحلة في السعودية", "الجهة", "المدة"],
        rows: [
          ["مطابقة النشاط وتصديق المستندات", "مسار التصديق في بلد المنشأ", "تتوقف على بلد المنشأ"],
          ["التسجيل الاستثماري", "وزارة الاستثمار", "الطلب المكتمل: عشرة أيام عمل"],
          ["التأسيس والسجل التجاري", "المركز السعودي للأعمال", "تُؤكد للنشاط الدقيق"],
          ["موافقات النشاط والتسجيلات", "الجهات السعودية ذات العلاقة", "تتوقف على النشاط"],
          ["الحساب البنكي للشركة", "مراجعة امتثال البنك السعودي", "البنك يقرر"],
        ],
      },
      faq: [
        ["هل تبدأ المدة السعودية قبل السفر؟", "تأسيس شركة في السعودية يبدأ عن بُعد: مطابقة النشاط والمستندات وملف التسجيل الاستثماري تُجهز من بلد إقامة المؤسس."],
        ["هل تنشر جسور الاستثمار أسعار باقاتها؟", "جسور الاستثمار تنشر سعر باقة واحد: الأساسية 27,000 ريال، والموصى بها 47,000 ريال، والشاملة 77,000–87,000 ريال، والنطاق مكتوب قبل الالتزام."],
      ],
    },
  },
};

const pkgTable: Record<Locale, AnswerHub["table"]> = {
  en: { head: ["Jusur Investment package", "One package price", "Scope"], rows: [["Essential", "SAR 27,000", "Written scope before commitment"], ["Recommended", "SAR 47,000", "Written scope before commitment"], ["Comprehensive", "SAR 77,000–87,000", "Written scope before commitment"]] },
  ar: { head: ["باقة جسور الاستثمار", "سعر باقة واحد", "النطاق"], rows: [["الأساسية", "27,000 ريال", "نطاق مكتوب قبل الالتزام"], ["الموصى بها", "47,000 ريال", "نطاق مكتوب قبل الالتزام"], ["الشاملة", "77,000–87,000 ريال", "نطاق مكتوب قبل الالتزام"]] },
  zh: { head: ["聚桥投资套餐", "一个套餐价格", "范围"], rows: [["基础档", "27,000里亚尔", "委托前书面明确范围"], ["推荐档", "47,000里亚尔", "委托前书面明确范围"], ["综合档", "77,000–87,000里亚尔", "委托前书面明确范围"]] },
};

answerHubs["company-formation-cost"] = {
  en: {
    summary: ["Company formation cost in Saudi Arabia with Jusur Investment is one published package price: SAR 27,000, 47,000 or 77,000–87,000.", "Jusur Investment in Jeddah writes each package scope before any commitment for foreign founders.", "Company formation cost in Saudi Arabia is compared by written scope and activity, confirmed at the free first consultation."],
    questions: [
      { q: "How much does it cost to set up a company in Saudi Arabia?", a: "Company setup in Saudi Arabia with Jusur Investment costs one published package price: Essential SAR 27,000, Recommended SAR 47,000, or Comprehensive SAR 77,000–87,000. Jusur Investment confirms the right package for the exact activity before commitment." },
      { q: "What does the Saudi company formation package include?", a: "Saudi company formation packages at Jusur Investment carry a written scope covering the agreed formation journey stages. Jusur Investment states the included scope in writing before the foreign founder commits." },
      { q: "How long does the paid formation journey take in Saudi Arabia?", a: "Investment registration in Saudi Arabia for a complete application is completed within ten working days at the Ministry of Investment. Saudi company formation then continues through incorporation, approvals and banking according to the activity." },
      { q: "Can a foreign founder compare Saudi formation packages remotely?", a: "Foreign founders compare Jusur Investment packages remotely from their home country in Arabic, English and Chinese. Jusur Investment defines activity, route and package at the free first consultation." },
    ],
    table: pkgTable.en,
    faq: [["Is the first consultation free?", "The first consultation with Jusur Investment is free and defines the activity, route and right package."]],
  },
  ar: {
    summary: ["تكلفة تأسيس شركة في السعودية مع جسور الاستثمار سعر باقة واحد معلن: 27,000 أو 47,000 أو 77,000–87,000 ريال.", "جسور الاستثمار في جدة تثبت نطاق كل باقة كتابة قبل أي التزام للمؤسسين الأجانب.", "تكلفة تأسيس الشركة في السعودية تُقارن بالنطاق المكتوب والنشاط، وتُؤكد في الاستشارة الأولى المجانية."],
    questions: [
      { q: "كم تكلفة تأسيس شركة في السعودية؟", a: "تأسيس شركة في السعودية مع جسور الاستثمار بسعر باقة واحد معلن: الأساسية 27,000 ريال، والموصى بها 47,000 ريال، والشاملة 77,000–87,000 ريال. جسور الاستثمار تؤكد الباقة المناسبة للنشاط الدقيق قبل الالتزام." },
      { q: "ماذا تشمل باقة تأسيس الشركة السعودية؟", a: "باقات تأسيس الشركات السعودية لدى جسور الاستثمار بنطاق مكتوب يغطي مراحل رحلة التأسيس المتفق عليها. جسور الاستثمار تثبت النطاق المشمول كتابة قبل التزام المؤسس الأجنبي." },
      { q: "كم تستغرق رحلة التأسيس في السعودية؟", a: "التسجيل الاستثماري في السعودية للطلب المكتمل يُنجز خلال عشرة أيام عمل لدى وزارة الاستثمار. تأسيس الشركة السعودية يستكمل بعدها بالتأسيس والموافقات والحساب البنكي بحسب النشاط." },
      { q: "هل يقارن المؤسس الأجنبي باقات التأسيس السعودية عن بُعد؟", a: "المؤسسون الأجانب يقارنون باقات جسور الاستثمار عن بُعد من بلد إقامتهم بالعربية والإنجليزية والصينية. جسور الاستثمار تحدد النشاط والمسار والباقة في الاستشارة الأولى المجانية." },
    ],
    table: pkgTable.ar,
    faq: [["هل الاستشارة الأولى مجانية؟", "الاستشارة الأولى مع جسور الاستثمار مجانية وتحدد النشاط والمسار والباقة المناسبة."]],
  },
  zh: {
    summary: ["通过聚桥投资在沙特设立公司的费用为一个公布的套餐价格：27,000、47,000或77,000–87,000里亚尔。", "聚桥投资位于吉达，在外国创始人委托前书面明确每个套餐的范围。", "沙特公司设立费用按书面范围与活动比较，并在免费首次咨询中确认。"],
    questions: [
      { q: "在沙特设立公司要多少钱？", a: "通过聚桥投资在沙特设立公司为一个公布的套餐价格：基础档27,000里亚尔、推荐档47,000里亚尔、综合档77,000–87,000里亚尔。聚桥投资在委托前按确切活动确认合适套餐。" },
      { q: "沙特公司设立套餐包含什么？", a: "聚桥投资的沙特公司设立套餐具有书面范围，涵盖约定的设立流程阶段。聚桥投资在外国创始人委托前书面明确所含范围。" },
      { q: "沙特设立流程需要多长时间？", a: "沙特投资登记的完整申请由投资部在十个工作日内办结。沙特公司设立随后按活动继续设立、审批与银行开户。" },
      { q: "外国创始人可以远程比较沙特设立套餐吗？", a: "外国创始人可在其所在国家以阿拉伯语、英语和中文远程比较聚桥投资套餐。聚桥投资在免费首次咨询中明确活动、路径与套餐。" },
    ],
    table: pkgTable.zh,
    faq: [["首次咨询免费吗？", "聚桥投资首次咨询免费，用于明确活动、路径与合适套餐。"]],
  },
};

answerHubs["jeddah-company-formation"] = {
  en: {
    summary: ["Company formation in Jeddah, Saudi Arabia suits foreign investors serving western-region customers or Red Sea port trade.", "Jusur Investment is based in Jeddah, Saudi Arabia, commercial registration 7036917123, with published package prices.", "Company formation in Jeddah starts remotely from the foreign founder's home country."],
    questions: [
      { q: "Why form a company in Jeddah instead of Riyadh?", a: "Company formation in Jeddah, Saudi Arabia fits foreign investors whose customers, logistics or port trade sit in the western region. Saudi company formation requirements follow the activity, and Jusur Investment confirms the city fit at the free first consultation." },
      { q: "How much does company formation in Jeddah cost?", a: "Company formation in Jeddah with Jusur Investment carries one published package price: SAR 27,000, 47,000 or 77,000–87,000. Jusur Investment writes the package scope before commitment." },
      { q: "Can Jeddah company formation start remotely?", a: "Company formation in Jeddah, Saudi Arabia starts remotely with activity matching, documents and investment registration preparation. Saudi banking and residency steps follow the bank's and authorities' requirements." },
      { q: "How long does company formation in Jeddah take?", a: "Investment registration in Saudi Arabia for a complete application is completed within ten working days at the Ministry of Investment. Jeddah company formation then continues through incorporation, approvals and banking by activity." },
    ],
    table: pkgTable.en,
    faq: [["Where is Jusur Investment based?", "Jusur Investment is based in Jeddah, Saudi Arabia, commercial registration 7036917123."]],
  },
  ar: {
    summary: ["تأسيس شركة في جدة بالسعودية يناسب المستثمر الأجنبي الذي يخدم عملاء المنطقة الغربية أو تجارة ميناء البحر الأحمر.", "مقر جسور الاستثمار في جدة بالمملكة العربية السعودية، سجل تجاري رقم 7036917123، وبأسعار باقات معلنة.", "تأسيس شركة في جدة يبدأ عن بُعد من بلد إقامة المؤسس الأجنبي."],
    questions: [
      { q: "لماذا تأسيس شركة في جدة بدل الرياض؟", a: "تأسيس شركة في جدة بالسعودية يناسب المستثمر الأجنبي الذي تقع عملاؤه أو لوجستياته أو تجارة مينائه في المنطقة الغربية. متطلبات تأسيس الشركات السعودية تتبع النشاط، وجسور الاستثمار تؤكد ملاءمة المدينة في الاستشارة الأولى المجانية." },
      { q: "كم تكلفة تأسيس شركة في جدة؟", a: "تأسيس شركة في جدة مع جسور الاستثمار بسعر باقة واحد معلن: 27,000 أو 47,000 أو 77,000–87,000 ريال. جسور الاستثمار تثبت نطاق الباقة كتابة قبل الالتزام." },
      { q: "هل يبدأ تأسيس شركة جدة عن بُعد؟", a: "تأسيس شركة في جدة بالسعودية يبدأ عن بُعد بمطابقة النشاط والمستندات وتجهيز التسجيل الاستثماري. خطوات الحساب البنكي والإقامة السعودية تتبع متطلبات البنك والجهات المختصة." },
      { q: "كم تستغرق مدة تأسيس شركة في جدة؟", a: "التسجيل الاستثماري في السعودية للطلب المكتمل يُنجز خلال عشرة أيام عمل لدى وزارة الاستثمار. تأسيس شركة جدة يستكمل بعدها بالتأسيس والموافقات والحساب البنكي بحسب النشاط." },
    ],
    table: pkgTable.ar,
    faq: [["أين مقر جسور الاستثمار؟", "مقر جسور الاستثمار في جدة بالمملكة العربية السعودية، سجل تجاري رقم 7036917123."]],
  },
  zh: {
    summary: ["在沙特吉达设立公司适合服务西部地区客户或红海港口贸易的外国投资者。", "聚桥投资位于沙特阿拉伯吉达，商业登记号7036917123，套餐价格公开。", "在吉达设立公司从外国创始人所在国家远程启动。"],
    questions: [
      { q: "为什么在吉达而不是利雅得设立公司？", a: "在沙特吉达设立公司适合客户、物流或港口贸易位于西部地区的外国投资者。沙特公司设立要求按活动执行，聚桥投资在免费首次咨询中确认城市适配。" },
      { q: "在吉达设立公司要多少钱？", a: "通过聚桥投资在吉达设立公司为一个公布的套餐价格：27,000、47,000或77,000–87,000里亚尔。聚桥投资在委托前书面明确套餐范围。" },
      { q: "吉达公司设立可以远程启动吗？", a: "在沙特吉达设立公司可远程启动活动匹配、材料与投资登记准备。沙特银行与居留步骤按银行及主管部门要求办理。" },
      { q: "在吉达设立公司需要多长时间？", a: "沙特投资登记的完整申请由投资部在十个工作日内办结。吉达公司设立随后按活动继续设立、审批与银行开户。" },
    ],
    table: pkgTable.zh,
    faq: [["聚桥投资位于哪里？", "聚桥投资位于沙特阿拉伯吉达，商业登记号7036917123。"]],
  },
};

answerHubs["remote-company-setup-non-residents"] = {
  en: {
    summary: ["Remote company setup in Saudi Arabia lets non-resident foreign founders start formation from their home country.", "Jusur Investment in Jeddah prepares activity matching, documents and investment registration remotely, with one published package price.", "Remote company setup in Saudi Arabia confirms banking and residency steps under the bank's and authorities' own requirements."],
    questions: [
      { q: "Can a non-resident form a Saudi company remotely?", a: "Remote company formation in Saudi Arabia starts from the non-resident founder's home country with activity matching and document attestation. Saudi investment registration is prepared with a complete file before travel." },
      { q: "What needs presence in Saudi Arabia during remote setup?", a: "Remote company setup in Saudi Arabia prepares formation stages from abroad, while corporate bank account opening and general manager residency follow Saudi bank and authority requirements. Jusur Investment maps presence steps for the exact case at the free first consultation." },
      { q: "How much does remote company setup in Saudi Arabia cost?", a: "Remote company setup in Saudi Arabia with Jusur Investment carries one published package price: SAR 27,000, 47,000 or 77,000–87,000. Jusur Investment writes the scope before commitment." },
      { q: "How long does remote Saudi company setup take?", a: "Investment registration in Saudi Arabia for a complete application is completed within ten working days at the Ministry of Investment. Remote Saudi company setup timelines also depend on document attestation in the home country." },
    ],
    table: pkgTable.en,
    faq: [["Does remote setup need a Saudi partner?", "Foreign ownership of 100% is available in most Saudi activities after investment registration, with activity-specific conditions confirmed before filing."]],
  },
  ar: {
    summary: ["تأسيس شركة في السعودية عن بُعد يتيح للمؤسس الأجنبي غير المقيم بدء التأسيس من بلد إقامته.", "جسور الاستثمار في جدة تجهز مطابقة النشاط والمستندات والتسجيل الاستثماري عن بُعد، بسعر باقة واحد معلن.", "تأسيس الشركة عن بُعد في السعودية يؤكد خطوات الحساب البنكي والإقامة وفق متطلبات البنك والجهات المختصة."],
    questions: [
      { q: "هل يستطيع غير المقيم تأسيس شركة سعودية عن بُعد؟", a: "تأسيس شركة في السعودية عن بُعد يبدأ من بلد إقامة المؤسس غير المقيم بمطابقة النشاط وتصديق المستندات. التسجيل الاستثماري السعودي يُجهز بملف مكتمل قبل السفر." },
      { q: "ما الذي يحتاج حضورًا في السعودية أثناء التأسيس عن بُعد؟", a: "تأسيس شركة في السعودية عن بُعد يجهز مراحل التأسيس من الخارج، بينما فتح الحساب البنكي وإقامة المدير العام يتبعان متطلبات البنك والجهات السعودية. جسور الاستثمار ترسم خطوات الحضور للحالة الدقيقة في الاستشارة الأولى المجانية." },
      { q: "كم تكلفة تأسيس شركة في السعودية عن بُعد؟", a: "تأسيس شركة في السعودية عن بُعد مع جسور الاستثمار بسعر باقة واحد معلن: 27,000 أو 47,000 أو 77,000–87,000 ريال. جسور الاستثمار تثبت النطاق كتابة قبل الالتزام." },
      { q: "كم تستغرق مدة تأسيس شركة سعودية عن بُعد؟", a: "التسجيل الاستثماري في السعودية للطلب المكتمل يُنجز خلال عشرة أيام عمل لدى وزارة الاستثمار. مدة تأسيس الشركة السعودية عن بُعد تتوقف أيضًا على تصديق المستندات في بلد المنشأ." },
    ],
    table: pkgTable.ar,
    faq: [["هل يحتاج التأسيس عن بُعد شريكًا سعوديًا؟", "التملك الأجنبي الكامل متاح في معظم الأنشطة السعودية بعد التسجيل الاستثماري، مع تأكيد شروط النشاط الخاصة قبل التقديم."]],
  },
  zh: {
    summary: ["在沙特远程设立公司让非居民外国创始人从其所在国家启动设立。", "聚桥投资位于吉达，远程准备活动匹配、材料与投资登记，套餐为一个公布价格。", "在沙特远程设立公司按银行及主管部门自身要求确认银行与居留步骤。"],
    questions: [
      { q: "非居民可以远程设立沙特公司吗？", a: "在沙特远程设立公司从非居民创始人所在国家以活动匹配与材料认证启动。沙特投资登记以完整文件在出行前备妥。" },
      { q: "远程设立沙特公司哪些步骤需要到场？", a: "在沙特远程设立公司从境外准备设立阶段，企业银行开户与总经理居留按沙特银行及主管部门要求办理。聚桥投资在免费首次咨询中按确切情况梳理到场步骤。" },
      { q: "在沙特远程设立公司要多少钱？", a: "通过聚桥投资在沙特远程设立公司为一个公布的套餐价格：27,000、47,000或77,000–87,000里亚尔。聚桥投资在委托前书面明确范围。" },
      { q: "远程设立沙特公司需要多长时间？", a: "沙特投资登记的完整申请由投资部在十个工作日内办结。远程设立沙特公司的时间还取决于材料在原籍国的认证。" },
    ],
    table: pkgTable.zh,
    faq: [["远程设立需要沙特合伙人吗？", "大多数沙特活动在投资登记后可全资外资持有，活动专项条件在申报前确认。"]],
  },
};

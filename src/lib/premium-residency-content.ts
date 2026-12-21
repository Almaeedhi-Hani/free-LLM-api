// Curated visitor-facing content. Source snapshots reviewed 2026-12-01; official portal requires JS for direct browsing.
// Product-specific links are kept alongside the claims. No AI editorial drafts are used.
type Localized = { ar: string; en: string; zh: string };
type ResidencyProduct = { id: string; name: Localized; fee: number | null; period: Localized; annual?: boolean; eligibility: Localized; source: string; publicService?: string };
export const products: ResidencyProduct[] = [
  {
    "id": "unlimited",
    "name": {
      "ar": "الإقامة غير محددة المدة",
      "en": "Unlimited-duration residency",
      "zh": "无限期居留"
    },
    "fee": 800000,
    "period": {
      "ar": "دائمة",
      "en": "Permanent",
      "zh": "永久"
    },
    "eligibility": {
      "ar": "إثبات القدرة المالية واستيفاء الشروط العامة.",
      "en": "Evidence of financial means and the general eligibility conditions.",
      "zh": "证明财务能力并满足通用资格条件。"
    },
    "source": "https://pr.gov.sa/product-details-limited-unlimited"
  },
  {
    "id": "limited",
    "name": {
      "ar": "الإقامة محددة المدة",
      "en": "Limited-duration residency",
      "zh": "有限期居留"
    },
    "fee": 100000,
    "period": {
      "ar": "من سنة إلى 5 سنوات، قابلة للتجديد",
      "en": "1–5 years, renewable",
      "zh": "1至5年，可续期"
    },
    "annual": true,
    "eligibility": {
      "ar": "إثبات الملاءة المالية؛ المقابل المالي يُحسب لكل سنة.",
      "en": "Demonstrate financial means; the product fee applies per year.",
      "zh": "证明财务能力；产品费用按年计算。"
    },
    "source": "https://pr.gov.sa/product-details-limited-unlimited"
  },
  {
    "id": "investor",
    "name": {
      "ar": "إقامة مستثمر أعمال",
      "en": "Business investor residency",
      "zh": "商业投资者居留"
    },
    "fee": null,
    "period": {
      "ar": "دائمة مع شروط أول عامين",
      "en": "Permanent, with conditions during the first two years",
      "zh": "永久居留，前两年须满足附加条件"
    },
    "eligibility": {
      "ar": "استثمار مؤهل لا يقل عن 7 ملايين ريال لحصة المتقدم، مع إثبات الملكية والتسجيل الاستثماري (أو الترخيص السابق الساري) واستيفاء شرط التوظيف لعشرة موظفين والمحافظة على الاستثمار والتوظيف وفق ضوابط المركز.",
      "en": "Qualifying investment of at least SAR 7 million attributable to the applicant, ownership and investment registration evidence (or a valid former licence), and compliance with the ten-employee and investment/employment maintenance conditions.",
      "zh": "申请人所占合资格投资不少于700万沙特里亚尔，提供股权及投资登记证明（或仍有效的原许可证），并按中心规定满足10名员工及持续投资和雇佣条件。"
    },
    "source": "https://pr.gov.sa/product-details-investor-residency",
    "publicService": "https://my.gov.sa/en/services/2868969"
  },
  {
    "id": "entrepreneur",
    "name": {
      "ar": "إقامة رائد أعمال",
      "en": "Entrepreneur residency",
      "zh": "创业者居留"
    },
    "fee": null,
    "period": {
      "ar": "5 سنوات للفئة الأولى؛ دائمة مشروطة للفئة الثانية",
      "en": "5 years for category 1; conditional permanent residency for category 2",
      "zh": "第一类5年；第二类附条件永久居留"
    },
    "eligibility": {
      "ar": "الفئة الأولى: تمويل استثماري معتمد يبدأ من 400 ألف ريال وحصة لا تقل عن 20%. الفئة الثانية: 15 مليون ريال وحصة لا تقل عن 10%، مع 10 وظائف في السنة الأولى و10 إضافية في الثانية. يشترط المسار الرخصة الريادية وتوصية المستثمر.",
      "en": "Category 1: approved funding from SAR 400,000 and at least 20% ownership. Category 2: SAR 15 million and at least 10% ownership, with ten jobs in year one and ten additional jobs in year two. An entrepreneurial licence and investor recommendation are required.",
      "zh": "第一类：获认可的融资不少于40万里亚尔，持股至少20%。第二类：融资1500万里亚尔，持股至少10%，第一年新增10个岗位，第二年再新增10个。须具备创业许可及投资方推荐。"
    },
    "source": "https://pr.gov.sa/product-details-entrepreneur-residency",
    "publicService": "https://my.gov.sa/en/services/2849676"
  },
  {
    "id": "property",
    "name": {
      "ar": "إقامة مالك عقار",
      "en": "Real estate owner residency",
      "zh": "房产业主居留"
    },
    "fee": null,
    "period": {
      "ar": "مرتبطة باستمرار شروط الملكية أو الانتفاع",
      "en": "Tied to continued property eligibility",
      "zh": "取决于持续满足产权或使用权条件"
    },
    "eligibility": {
      "ar": "عقار سكني قائم مملوك أو بحق انتفاع بقيمة 4 ملايين ريال على الأقل دون رهن، أو وحدة سكنية على الخارطة بالقيمة نفسها من مطور معتمد، مع سداد مليون ريال أو 10% أيهما أعلى، ودون تمويل عقاري أو رهن. ويشترط استمرار الأهلية العقارية.",
      "en": "Qualifying existing residential property ownership or usufruct worth at least SAR 4 million without a mortgage, or an off-plan residential unit of that value from an approved developer, with at least SAR 1 million or 10% paid, whichever is higher, and no mortgage financing or pledge. Continued property eligibility is required.",
      "zh": "符合条件的现房住宅所有权或用益权价值至少400万里亚尔且无抵押；或向获认可开发商购买同等价值的期房住宅，已支付至少100万里亚尔或房价10%（取较高者），无按揭融资或抵押。居留须持续满足房产条件。"
    },
    "source": "https://pr.gov.sa/product-details-real-estate-residency"
  },
  {
    "id": "exceptional",
    "name": {
      "ar": "إقامة الكفاءة الاستثنائية",
      "en": "Exceptional competence residency",
      "zh": "杰出人才居留"
    },
    "fee": null,
    "period": {
      "ar": "5 سنوات قابلة للتجديد؛ مسار للدائمة بشروط",
      "en": "5 years, renewable; conditional path to permanent residency",
      "zh": "5年，可续期；满足条件可申请永久居留"
    },
    "eligibility": {
      "ar": "تستهدف الباحثين والكفاءات الصحية والعلمية والتنفيذيين. تختلف معايير عقد العمل والأجر والخبرة والمؤهلات والتوصية بحسب المسار.",
      "en": "For researchers, healthcare and science specialists, and executives. Employment, salary, experience, qualifications and recommendation criteria differ by track.",
      "zh": "面向研究人员、医疗和科研专业人士及高管。劳动合同、薪酬、经验、学历及推荐条件因类别而异。"
    },
    "source": "https://pr.gov.sa/product-details-apply-special-talent"
  },
  {
    "id": "gifted",
    "name": {
      "ar": "إقامة الموهبة",
      "en": "Gifted residency",
      "zh": "文体专才居留"
    },
    "fee": null,
    "period": {
      "ar": "5 سنوات قابلة للتجديد؛ مسار للدائمة بشروط",
      "en": "5 years, renewable; conditional path to permanent residency",
      "zh": "5年，可续期；满足条件可申请永久居留"
    },
    "eligibility": {
      "ar": "موهبة أو إنجاز مؤهل في الثقافة أو الرياضة، مع إثبات القدرة المالية وتوصية الجهة المختصة وفق مسار الأهلية.",
      "en": "Qualifying talent or achievement in culture or sport, financial capacity and the relevant authority’s recommendation under the applicable track.",
      "zh": "具备符合条件的文化或体育才能或成就、财务能力及相应主管机构推荐。"
    },
    "source": "https://pr.gov.sa/product-details-gifted-residency"
  }
];
export const benefits = [
  {
    "ar": "الإقامة مع أفراد الأسرة المؤهلين وفق الضوابط.",
    "en": "Residence with eligible family members under the rules.",
    "zh": "符合条件的家庭成员可共同居留。"
  },
  {
    "ar": "الدخول والخروج دون تأشيرة لحامل الإقامة وأفراد الأسرة المشمولين.",
    "en": "Visa-free exit and re-entry for the holder and covered family members.",
    "zh": "持有人及符合条件的家庭成员出入境无需签证。"
  },
  {
    "ar": "العمل في القطاع الخاص مع مراعاة المهن المقصورة على السعوديين.",
    "en": "Private-sector employment, subject to occupations reserved for Saudis.",
    "zh": "可在私营部门工作，但须遵守仅限沙特公民从事的职业规定。"
  },
  {
    "ar": "ممارسة الأعمال وتملك العقار أو الانتفاع به ضمن الأنظمة والقيود المطبقة.",
    "en": "Business and property rights subject to applicable laws and restrictions.",
    "zh": "依照相关法律及限制开展商业活动、持有或使用房产。"
  },
  {
    "ar": "الإعفاء من المقابل المالي المقرر على الوافدين والمرافقين وفق النظام.",
    "en": "Exemption from the prescribed expatriate and dependent levies under the rules.",
    "zh": "按规定免缴相关外籍人员及随行家属费用。"
  }
];
export const documents = [
  {
    "ar": "جوازات للمتقدم وأفراد الأسرة المشمولين صالحة لمدة 180 يومًا على الأقل عند التقديم وفق الضوابط، وإثبات الملاءة المالية مثل كشف حساب حديث.",
    "en": "Applicant and covered family passports valid for at least 180 days at submission under the detailed terms, and financial evidence such as a recent bank statement.",
    "zh": "按详细规定，申请人及随行家属护照在提交时至少剩余180天有效期，并提供近期银行对账单等财务证明。"
  },
  {
    "ar": "الشروط العامة: 21 سنة على الأقل، وسجل جنائي خالٍ من السوابق، وإقامة نظامية لمن يتقدم من داخل المملكة.",
    "en": "General conditions: age 21 or older, a clean criminal record and lawful residency if applying from Saudi Arabia.",
    "zh": "通用条件：年满21岁、无犯罪记录；在沙特境内申请须有合法居留。"
  },
  {
    "ar": "تقرير طبي يثبت الخلو من الأمراض المعدية، صادر خلال 6 أشهر. لكل منتج شروط إضافية.",
    "en": "A medical report from the past six months confirming no communicable diseases. Each product has additional conditions.",
    "zh": "提供近6个月出具的无传染病医疗报告。各产品还有附加条件。"
  },
  {
    "ar": "مستندات خاصة بالمنتج: إثبات الاستثمار أو الملكية أو التمويل أو العمل أو الموهبة بحسب الحالة.",
    "en": "Product-specific evidence: investment, property, funding, employment or talent records as applicable.",
    "zh": "产品专属材料：按情况提供投资、房产、融资、就业或才能证明。"
  },
  {
    "ar": "استكمال التأمين الطبي المطلوب عند الموافقة؛ راجع صلاحية الوثائق والصيغ المقبولة قبل التقديم.",
    "en": "Complete required health insurance upon approval; check document validity and accepted formats before applying.",
    "zh": "获批后办理规定的医疗保险；申请前核实文件有效期及格式。"
  }
];
export const steps = [
  {
    "ar": "اختيار المنتج المناسب للأهلية.",
    "en": "Select the product that matches eligibility.",
    "zh": "选择符合资格条件的产品。"
  },
  {
    "ar": "يمكن لمستشارنا مراجعة وضعك، ومقارنة فئات الإقامة المناسبة، وتحديد الوثائق الناقصة قبل تقديم الطلب للمركز. تظل رسوم المعالجة المطبقة مستحقة.",
    "en": "An adviser can review your circumstances, compare relevant residency categories, and identify missing documents before you apply to the Center. Any applicable processing fee still applies.",
    "zh": "在向高级居留中心提交申请前，我们的顾问可审查您的情况、比较相关居留类别，并指出还需准备的材料。如有适用的申请处理费，仍须缴纳。"
  },
  {
    "ar": "متابعة الطلب والإجابة عن طلبات الاستيضاح أو المستندات الإضافية.",
    "en": "Track the application and respond to clarification or additional-document requests.",
    "zh": "跟踪申请进度并回复补充说明或材料要求。"
  },
  {
    "ar": "بعد الموافقة، استكمال المقابل المالي والتأمين والمتطلبات النهائية لإصدار الإقامة.",
    "en": "After approval, complete product payment, insurance and remaining issuance requirements.",
    "zh": "获批后缴纳产品费用、办理保险及完成签发要求。"
  }
];
export const faqs = [
  {
    "q": {
      "ar": "هل تأسيس شركة يمنحني الإقامة المميزة تلقائيًا؟",
      "en": "Does company formation automatically grant Premium Residency?",
      "zh": "设立公司是否自动获得高级居留？"
    },
    "a": {
      "ar": "لا. لكل منتج شروطه المستقلة، والقرار يعود لمركز الإقامة المميزة.",
      "en": "No. Each product has separate eligibility criteria, and the Center makes the decision.",
      "zh": "不会。各产品有独立资格条件，最终由高级居留中心决定。"
    }
  },
  {
    "q": {
      "ar": "هل المقابل المالي الحكومي يشمل الاستثمار أو شراء العقار؟",
      "en": "Does the government product fee include investment or property costs?",
      "zh": "政府居留产品费用是否包含投资或购房成本？"
    },
    "a": {
      "ar": "لا. المقابل المالي الحكومي منفصل عن رأس المال وقيمة العقار وأتعاب الاستشارة ورسوم المعالجة والتأمين.",
      "en": "No. Government product fees do not include investment capital, property value, advisory fees, processing fees or insurance.",
      "zh": "不包含。政府居留产品费用不包括投资本金、房产价值、咨询费、申请处理费或保险。"
    }
  },
  {
    "q": {
      "ar": "هل يمكن التقديم من خارج السعودية؟",
      "en": "Can I apply from outside Saudi Arabia?",
      "zh": "可以在沙特境外申请吗？"
    },
    "a": {
      "ar": "نعم، من خلال المنصة الرسمية وفق شروط المنتج؛ ويُطلب إثبات الإقامة النظامية عند التقديم من داخل المملكة.",
      "en": "Yes, via the official portal subject to the product criteria; applicants within Saudi Arabia must demonstrate lawful residency.",
      "zh": "可以通过官方平台按产品条件申请；在沙特境内申请须证明合法居留。"
    }
  },
  {
    "q": {
      "ar": "هل تشمل الإقامة أفراد الأسرة؟",
      "en": "Can family members be covered?",
      "zh": "家属能否获得居留？"
    },
    "a": {
      "ar": "يمكن شمول أفراد الأسرة المؤهلين وفق تعريف الأسرة والضوابط الرسمية، بما فيها شروط الإعالة والعمر والعمل للوالدين.",
      "en": "Eligible family members may be covered under the official family definition and conditions, including dependency, age and parental employment restrictions.",
      "zh": "符合官方家庭定义及条件的家属可以纳入，包括受抚养、年龄及父母就业限制。"
    }
  },
  {
    "q": {
      "ar": "هل الإقامة المميزة تمنح الجنسية السعودية؟",
      "en": "Does Premium Residency grant Saudi citizenship?",
      "zh": "高级居留是否授予沙特国籍？"
    },
    "a": {
      "ar": "لا، الإقامة والجنسية وضعان قانونيان مختلفان، ولا تعني الإقامة الحصول على الجنسية تلقائيًا.",
      "en": "No. Residency and citizenship are distinct legal statuses; residence does not automatically confer citizenship.",
      "zh": "不会。居留与国籍是不同的法律身份，获得居留不意味着自动获得国籍。"
    }
  },
  {
    "q": {
      "ar": "هل تضمنون قبول طلبي؟",
      "en": "Do you guarantee approval?",
      "zh": "是否保证申请获批？"
    },
    "a": {
      "ar": "لا. يمكن مناقشة احتياجك ونطاق الدعم قبل التعاقد؛ الموافقة من اختصاص المركز.",
      "en": "No. We can discuss your needs and the scope of support before engagement; approval rests with the Center.",
      "zh": "不保证。可在签约前讨论您的需求及支持范围，审批由中心负责。"
    }
  }
];
export const labels = {
  "title": {
    "ar": "الإقامة المميزة في السعودية",
    "en": "Premium Residency in Saudi Arabia",
    "zh": "沙特高级居留"
  },
  "lead": {
    "ar": "اكتشف مسار الإقامة المميزة المناسب لأهدافك الاستثمارية والمهنية. قارن الأنواع السبعة وشروطها ورسومها، وتواصل معنا لمناقشة جاهزية طلبك.",
    "en": "Explore seven Saudi Premium Residency routes, compare eligibility and fees, and discuss your application readiness with our advisory team.",
    "zh": "比较七种沙特高级居留路径、申请条件及费用，并联系我们讨论适合您的路径及申请准备。"
  },
  "seoTitle": {
    "ar": "الإقامة المميزة في السعودية | الشروط وخدمات التقديم",
    "en": "Saudi Premium Residency | Eligibility & Application Support",
    "zh": "沙特高级居留申请服务｜申请条件与咨询"
  },
  "products": {
    "ar": "أنواع الإقامة المميزة",
    "en": "Premium Residency products",
    "zh": "高级居留产品"
  },
  "comparison": {
    "ar": "مقارنة الرسوم ومدد الإقامة",
    "en": "Fees and duration comparison",
    "zh": "费用与期限对比"
  },
  "fee": {
    "ar": "المقابل المالي الحكومي للإقامة",
    "en": "Government residency product fee",
    "zh": "政府居留产品费用"
  },
  "feeNotDisplayed": {
    "ar": "غير معروض",
    "en": "Not displayed",
    "zh": "未展示"
  },
  "duration": {
    "ar": "مدة الإقامة",
    "en": "Duration",
    "zh": "居留期限"
  },
  "eligibility": {
    "ar": "أبرز شروط الأهلية",
    "en": "Key eligibility criteria",
    "zh": "主要资格条件"
  },
  "annual": {
    "ar": "لكل سنة",
    "en": "per year",
    "zh": "每年"
  },
  "sar": {
    "ar": "ريال سعودي",
    "en": "SAR",
    "zh": "沙特里亚尔"
  },
  "source": {
    "ar": "تفاصيل المنتج الرسمية",
    "en": "Official product details",
    "zh": "官方产品详情"
  },
  "feeNote": {
    "ar": "هذه المبالغ هي المقابل المالي الحكومي لمنتجات الإقامة المميزة، ويُسدد للمركز بعد الموافقة على الطلب. المقابل المالي الحكومي ليس تكلفة الحصول على الإقامة كاملة، ولا يشمل الاستثمار أو العقار أو رسوم معالجة الطلب أو التأمين الطبي أو أتعاب خدماتنا المهنية. تختلف شروط الأهلية حسب المنتج، وقد تتغير الرسوم والشروط.",
    "en": "These are government residency product fees payable to the Center after approval. Government fees are not the total cost of obtaining residency. Investment, property, application processing, medical insurance and our professional fees are separate. Eligibility varies by product and conditions and fees may change.",
    "zh": "以上为申请获批后向中心缴纳的政府居留产品费用。政府费用并非获得居留的全部成本，不包含投资、房产、申请处理费、医疗保险及我们的专业服务费。各产品资格条件不同，条件及费用可能调整。"
  },
  "benefits": {
    "ar": "مزايا الإقامة المميزة",
    "en": "Premium Residency benefits",
    "zh": "高级居留权益"
  },
  "documents": {
    "ar": "الشروط العامة والمستندات",
    "en": "General requirements and documents",
    "zh": "通用条件及申请材料"
  },
  "steps": {
    "ar": "خطوات التقديم",
    "en": "Application steps",
    "zh": "申请流程"
  },
  "support": {
    "ar": "كيف نساعدك؟",
    "en": "How can we help?",
    "zh": "我们如何协助您？"
  },
  "supportBody": {
    "ar": "تواصل معنا لمناقشة المنتج الأنسب لحالتك، ومراجعة جاهزية المستندات وتحديد نطاق الدعم الاستشاري الممكن قبل الاتفاق. تُحدد أتعاب أي خدمة مهنية بصورة منفصلة، ولا نمثل مركز الإقامة المميزة ولا نضمن الموافقة.",
    "en": "Contact us to discuss the appropriate product, document readiness and possible advisory support before agreeing on an engagement. Any professional fee is separate. We are not the Premium Residency Center and do not guarantee approval.",
    "zh": "联系我们讨论适合您的产品、材料准备情况及可提供的咨询支持，签约前确认服务范围。专业服务费另计。我们并非高级居留中心，也不保证审批通过。"
  },
  "cta": {
    "ar": "استفسر عن أهليتك",
    "en": "Discuss your eligibility",
    "zh": "咨询您的资格"
  },
  "faq": {
    "ar": "الأسئلة الشائعة",
    "en": "Frequently asked questions",
    "zh": "常见问题"
  },
  "refs": {
    "ar": "المصادر الحكومية الرسمية",
    "en": "Official government sources",
    "zh": "政府官方来源"
  },
  "notice": {
    "ar": "تختلف الأهلية بحسب المنتج وحالة المتقدم، ويصدر القرار النهائي عن مركز الإقامة المميزة.",
    "en": "Eligibility depends on the product and the applicant’s circumstances. The Premium Residency Center makes the final decision.",
    "zh": "资格取决于居留产品及申请人的具体情况，最终决定由高级居留中心作出。"
  }
};
export const sources = [
  {
    "title": {
      "ar": "نظام الإقامة المميزة",
      "en": "Premium Residency Law",
      "zh": "高级居留法"
    },
    "url": "https://pr.gov.sa/premium-residency-law"
  },
  {
    "title": {
      "ar": "اللائحة التنفيذية",
      "en": "Implementing regulations",
      "zh": "实施条例"
    },
    "url": "https://pr.gov.sa/premium-residency-regulations"
  },
  {
    "title": {
      "ar": "الشروط والضوابط التفصيلية",
      "en": "Detailed eligibility terms",
      "zh": "详细资格条件"
    },
    "url": "https://pr.gov.sa/services-terms"
  },
  {
    "title": {
      "ar": "المزايا العامة",
      "en": "General benefits",
      "zh": "通用权益"
    },
    "url": "https://pr.gov.sa/benefits"
  },
  {
    "title": {
      "ar": "الأسئلة الشائعة الرسمية",
      "en": "Official FAQs",
      "zh": "官方常见问题"
    },
    "url": "https://pr.gov.sa/faq"
  }
];

/** Editorial preparation guidance from the Center's indexed product pages.
 * Reviewed 2026-12-01; not a live eligibility determination. Keep fees as approved.
 */
export const residencyContentReviewedAt='2026-12-01';
export const readinessLabels={
 ar:{details:'تفاصيل الأهلية والوثائق',prepare:'ماذا تجهّز؟',check:'انتبه قبل التقديم'},
 en:{details:'Eligibility and document checklist',prepare:'What to prepare',check:'Before applying'},
 zh:{details:'资格条件及材料清单',prepare:'申请准备',check:'申请前注意事项'}
} as const;
type Readiness={criteria:Localized[];prepare:Localized[];check:Localized};
export const productReadiness:Record<string,Readiness>={
 unlimited:{
  criteria:[{ar:'مسار للاستقرار الدائم لمن يستطيع تحمل المقابل المالي البالغ 800,000 ريال، إلى جانب استيفاء الشروط العامة.',en:'A permanent residence route for applicants able to meet the SAR 800,000 product payment and general requirements.',zh:'适用于能够承担800,000里亚尔产品费用并符合通用条件的长期居留申请人。'}],
  prepare:[{ar:'جهّز إثبات القدرة المالية، ومستندات الهوية والأسرة والتقرير الصحي بحسب متطلبات المركز.',en:'Prepare financial evidence, identity and family records, and the medical report required by the Center.',zh:'准备财务能力证明、身份与家庭关系材料，以及中心要求的健康报告。'}],
  check:{ar:'لا تخلط بين المقابل المالي للإقامة ورأس المال المطلوب لتأسيس نشاط تجاري. الإقامة الدائمة لا تعني الحصول على الجنسية.',en:'Distinguish the residency payment from capital needed for a business. Permanent residency is not citizenship.',zh:'居留费用不同于设立企业所需资本。永久居留不等于取得国籍。'}
 },
 limited:{
  criteria:[{ar:'المقابل المالي 100,000 ريال لكل سنة؛ ويمكن اختيار مدة من سنة إلى 5 سنوات وفق المنتج.',en:'The product payment is SAR 100,000 per year, with a term of 1 to 5 years under the product rules.',zh:'每年产品费用为100,000里亚尔，按产品规定可选择1至5年期限。'}],
  prepare:[{ar:'أعد خطة للقدرة المالية طوال المدة المختارة، وتحقق من صلاحية الوثائق ومواعيد التجديد.',en:'Plan financial capacity for the chosen term and check document validity and renewal dates.',zh:'规划所选期限内的财务能力，并核对材料有效期及续期时间。'}],
  check:{ar:'التجديد ليس تلقائيًا؛ يجب تقديم الطلب قبل انتهاء الإقامة واستيفاء متطلبات المركز.',en:'Renewal is not automatic; apply before expiry and satisfy the Center’s requirements.',zh:'续期并非自动完成；须在到期前申请并满足中心要求。'}
 },
 investor:{
  criteria:[
   {ar:'الحد الأدنى للاستثمار 7,000,000 ريال محسوبًا على حصة المتقدم نفسه، وليس إجمالي رأس مال الشركة.',en:'The SAR 7,000,000 minimum is attributable to the applicant’s own stake, not simply the company’s total capital.',zh:'最低投资额7,000,000里亚尔按申请人自身所占份额计算，而非仅按公司总资本计算。'},
   {ar:'يلزم إثبات توظيف 10 موظفين ضمن حصة المتقدم، واستمرار الحد الأدنى للاستثمار والتوظيف خلال أول عامين.',en:'Evidence of 10 employees attributable to the applicant’s share is required, with investment and employment minima maintained for the first two years.',zh:'须证明申请人份额对应10名员工，并在前两年维持最低投资额和雇佣人数。'}
  ],
  prepare:[
   {ar:'ملف الشركة: وثيقة الاستثمار السارية المطلوبة من وزارة الاستثمار، السجل التجاري وعقد التأسيس وما يثبت الحصة.',en:'Company file: current investment documentation required by MISA, commercial registration, incorporation documents and ownership evidence.',zh:'企业材料：投资部要求的有效投资文件、商业登记、设立文件及股权证明。'},
   {ar:'ملف رأس المال: قوائم مالية مدققة أو شهادة ضخ رأس المال أو بديل يقبله المركز، مع شهادة التأمينات الاجتماعية لإثبات التوظيف.',en:'Capital file: audited financial statements, a capital-injection certificate or an accepted alternative, plus social insurance employment evidence.',zh:'资本材料：审计财务报表、注资证明或中心认可的替代文件，以及社会保险雇佣证明。'}
  ],
  check:{ar:'راجع تطابق قيمة الحصة والملكية ورأس المال المدفوع قبل تقديم الطلب؛ الإقامة الدائمة في هذا المسار مرتبطة باستيفاء شروطها.',en:'Reconcile share value, ownership and paid-in capital before filing; permanent residence under this route remains subject to its conditions.',zh:'申请前核对股权价值、所有权及实缴资本；该路径的永久居留仍须符合相应条件。'}
 },
 entrepreneur:{
  criteria:[
   {ar:'الفئة الأولى: تمويل مؤهل يبدأ من 400,000 ريال وحصة 20% على الأقل. مدة الإقامة 5 سنوات، والتجديد لمرة واحدة مشروط باستمرار الأهلية والإقامة 30 شهرًا خلال 5 سنوات.',en:'Category 1: qualifying funding of at least SAR 400,000 and ownership of at least 20%. The 5-year term may be renewed once subject to continued eligibility and 30 months of residence within 5 years.',zh:'第一类：合资格融资至少400,000里亚尔，持股至少20%。期限5年，持续符合条件且5年内居留30个月时可续期一次。'},
   {ar:'الفئة الثانية: تمويل مؤهل بقيمة 15,000,000 ريال على الأقل وحصة 10% على الأقل. الإقامة الدائمة مشروطة بإضافة 10 وظائف في العام الأول و10 أخرى في الثاني.',en:'Category 2: qualifying funding of at least SAR 15,000,000 and at least 10% ownership. Permanent residence is conditional on creating 10 jobs in year one and 10 more in year two.',zh:'第二类：合资格融资至少15,000,000里亚尔，持股至少10%。永久居留附带第一年新增10个岗位、第二年再新增10个岗位的条件。'}
  ],
  prepare:[{ar:'جهّز وثيقة الرخصة الريادية المطلوبة، وإثبات الجولة الاستثمارية من جهة يعتمدها المركز، وخطاب توصيتها ومستندات الحصة. للفئة الثانية أعد خطة توظيف قابلة للإثبات.',en:'Prepare the required entrepreneurial licence, proof of funding from a Center-approved investor, its recommendation and ownership records. For category 2, prepare a documented hiring plan.',zh:'准备所需创业许可、中心认可投资方的融资证明、推荐函及股权材料。第二类还应准备可核实的招聘计划。'}],
  check:{ar:'تمويل المشروع من مال المؤسس وحده لا يثبت استيفاء شرط الجولة من جهة معتمدة. تحقق من اعتماد المستثمر قبل الاعتماد على التمويل.',en:'Founder-funded capital alone does not demonstrate a qualifying round from an approved investor. Confirm the investor’s approval status.',zh:'仅创始人自筹资金不能证明已完成认可投资方的合资格融资。应先确认投资方的认可状态。'}
 },
 property:{
  criteria:[
   {ar:'العقار القائم: ملكية أو حق انتفاع سكني مؤهل بقيمة لا تقل عن 4,000,000 ريال، دون رهن؛ الأرض المجردة لا تحقق شرط العقار القائم.',en:'Existing property: qualifying residential ownership or usufruct worth at least SAR 4,000,000, without a mortgage. Bare land does not meet the existing-property criterion.',zh:'现房：合资格住宅所有权或用益权价值至少4,000,000里亚尔且无抵押。裸地不满足现房条件。'},
   {ar:'البيع على الخارطة: وحدة سكنية واحدة بقيمة 4,000,000 ريال على الأقل من مطور معتمد، وسداد الأكبر من 1,000,000 ريال أو 10%، دون تمويل عقاري أو رهن.',en:'Off-plan: one residential unit worth at least SAR 4,000,000 from an approved developer, with the greater of SAR 1,000,000 or 10% paid, without mortgage financing or pledge.',zh:'期房：从获认可开发商购买一套至少4,000,000里亚尔的住宅，已付款达到1,000,000里亚尔或10%中的较高者，不得使用按揭融资或抵押。'}
  ],
  prepare:[{ar:'راجع صك الملكية أو وثيقة الانتفاع والتقييم العقاري وحالة الرهن؛ وللبيع على الخارطة جهّز العقد وإيصالات السداد وتحقق من اعتماد المطور.',en:'Review title or usufruct records, property valuation and encumbrance status. For off-plan purchases, prepare the agreement and payment evidence and verify developer approval.',zh:'核对产权或用益权文件、房产估值及抵押状态；期房需准备购房合同和付款凭证，并核实开发商认可资质。'}],
  check:{ar:'الإقامة مرتبطة باستمرار الشروط العقارية، ويخضع البيع أو إنهاء الانتفاع لضوابط الاستبدال والمهل.',en:'Residence is tied to continued property eligibility; sale or ending usufruct is subject to replacement rules and deadlines.',zh:'居留取决于持续满足房产条件；出售或终止用益权受置换规则及期限限制。'}
 },
 exceptional:{
  criteria:[
   {ar:'الباحثون: أجر شهري إجمالي 14,000 ريال على الأقل، بكالوريوس فأعلى، خبرة تتجاوز 3 سنوات، عقد في جهة وتخصص مؤهلين، اجتياز النقاط وتوصية جهة العمل و3 أبحاث ذات صلة.',en:'Researchers: gross monthly pay of at least SAR 14,000, bachelor’s degree or higher, more than 3 years of experience, eligible employment and specialty, points threshold, employer recommendation and 3 relevant research papers.',zh:'研究人员：月总薪酬至少14,000里亚尔，本科或以上学历，超过3年相关经验，符合条件的雇主和专业，达到积分门槛，提供雇主推荐及3篇相关研究成果。'},
   {ar:'الكفاءات الصحية والعلمية: أجر شهري إجمالي 35,000 ريال على الأقل، بكالوريوس فأعلى، خبرة تتجاوز 3 سنوات، عقد مؤهل ونقاط وتوصية.',en:'Healthcare and science specialists: gross monthly pay of at least SAR 35,000, bachelor’s degree or higher, more than 3 years of experience, eligible employment, points and recommendation.',zh:'医疗和科研专业人士：月总薪酬至少35,000里亚尔，本科或以上学历，超过3年相关经验，符合条件的劳动合同、积分及推荐。'},
   {ar:'التنفيذيون: منصب قيادي من المستوى الأول أو الثاني لدى جهة مؤهلة، بأجر شهري إجمالي 80,000 ريال على الأقل وتوصية جهة العمل.',en:'Executives: first- or second-level leadership role with an eligible employer, gross monthly pay of at least SAR 80,000 and employer recommendation.',zh:'高管：符合条件机构的一、二级领导岗位，月总薪酬至少80,000里亚尔，并提供雇主推荐。'}
  ],
  prepare:[{ar:'رتّب ملف عقد العمل والأجر والمؤهلات والخبرة والتوصية، وأضف الأبحاث ذات الصلة عند اختيار مسار الباحثين.',en:'Organize employment, salary, qualification, experience and recommendation records; add relevant research for the researcher track.',zh:'整理劳动合同、薪酬、学历、经验证明和推荐材料；研究人员路径另准备相关研究成果。'}],
  check:{ar:'الراتب وحده لا يكفي. تشمل الأهلية الجهات والتخصصات ومعايير النقاط؛ الانتقال للدائمة مشروط باستمرار الأهلية والإقامة 30 شهرًا خلال 5 سنوات.',en:'Salary alone is insufficient. Eligibility includes employer, specialty and points criteria; permanent residency requires continued eligibility and 30 months of residence within 5 years.',zh:'仅薪酬达标并不充分。资格包括雇主、专业及积分要求；转永久居留须持续符合条件且5年内居留30个月。'}
 },
 gifted:{
  criteria:[
   {ar:'المسار الأول يقوم على جائزة استثنائية محددة أو الترشح لها، والثاني على استيفاء معايير الثقافة أو الرياضة المعتمدة. كلاهما يتطلب الملاءة المالية والتوصية المختصة.',en:'Track one concerns a specified exceptional award or nomination; track two concerns approved cultural or sporting criteria. Both require financial capacity and the relevant recommendation.',zh:'第一路径依据指定杰出奖项或提名；第二路径依据认可的文化或体育标准。两者均需财务能力及主管机构推荐。'}
  ],
  prepare:[{ar:'أنشئ ملف إنجازات موثقًا يضم الجوائز أو الترشيحات أو الأعمال والإنجازات ذات الصلة، وأدلة القدرة المالية. ينسق المركز مع الجهة المختصة بشأن التوصية.',en:'Assemble documented achievements, awards or nominations, relevant work and financial evidence. The Center coordinates the recommendation with the relevant authority.',zh:'整理有据可查的成就、奖项或提名、相关作品及财务能力证明。中心与相关主管机构协调推荐事宜。'}],
  check:{ar:'التجديد والانتقال للإقامة الدائمة يتطلبان استمرار الأهلية والإقامة 30 شهرًا خلال 5 سنوات؛ وتشترط الدائمة توصية الجهة المختصة.',en:'Renewal and permanent residence require continued eligibility and 30 months of residence within 5 years; permanent residence also requires the relevant authority’s recommendation.',zh:'续期及转永久居留须持续符合条件且5年内居留30个月；永久居留还须获得相关主管机构推荐。'}
 }
};

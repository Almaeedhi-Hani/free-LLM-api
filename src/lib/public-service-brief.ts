import type { Text } from "./service-catalog";

type Brief = {prepare: Text[]; insight: Text[]; budget: Text[]; answer?: Text};

export const publicServiceBrief: Record<string, Brief> = {
  "misa-license": {
    prepare: [
      {ar:"حدّد النشاط وصفة المستثمر، وجهّز بيانات الشركة والملاك.",en:"Identify the business activity and investor type. Prepare entity and ownership details.",zh:"先确定业务和投资者类型，备齐企业及股东资料。"},
      {ar:"للمنشأة الأجنبية: جهّز السجل التجاري وقوائم آخر سنة مالية، مصدّقة من السفارة السعودية.",en:"Foreign entities: prepare your commercial registration and latest annual financial statements, authenticated by the Saudi embassy.",zh:"境外企业应准备经沙特使馆认证的商业登记及最近年度财务报表。"},
      {ar:"قد يلزم سجل الشركة الأم أو هوية الشريك الخليجي. يعفى حامل الإقامة المميزة من هذه المستندات الثلاثة، لا من متطلبات النشاط والإفصاح.",en:"A parent company registration or GCC partner ID may also apply. Premium Residency exempts these three document requirements, not activity and disclosure rules.",zh:"如适用，另附母公司登记或海合会股东证件。高级居留免除上述三项材料，但不免除行业与披露要求。"},
    ],
    insight:[
      {ar:"بعد إشعار اكتمال التسجيل الاستثماري، تابع السجل التجاري وتراخيص النشاط. تختلف الشروط لحامل الإقامة المميزة ورائد الأعمال.",en:"After completed investment registration, proceed with commercial registration and relevant licences. Premium Residency holders and entrepreneurs have separate routes.",zh:"收到投资登记完成通知后办理商业登记及行业许可。高级居留持有人与创业者适用不同途径。"},
      {ar:"ابدأ تجهيز الحساب البنكي للشركة حسب متطلبات البنك؛ التسجيل لا يضمن فتح الحساب.",en:"Start corporate bank account preparation with your bank. Registration does not guarantee account opening.",zh:"另按银行要求准备企业银行开户资料；投资登记不保证开户。"},
    ],
    budget:[
      {ar:"تحدد الوزارة رسوم التسجيل عند الموافقة. افصلها عن تكلفة تأسيس الكيان والترجمة والتراخيص.",en:"MISA determines registration fees upon approval. Budget separately for incorporation, translation and sector licences.",zh:"投资部在批准时确定登记费用。公司设立、翻译及行业许可费用应另计。"},
      {ar:"للأنشطة المتاحة: 10 أيام عمل بعد اكتمال المتطلبات لإشعار التسجيل، و5 أيام لنتيجة التحديث السنوي من تقديمه. هذه ليست مدة التأسيس.",en:"For eligible activities: 10 working days after requirements are complete, and five from annual update submission. These are not overall setup timelines.",zh:"可开放业务：材料齐备后10个工作日通知登记结果，提交年度更新后5个工作日通知结果，并非整体办理时限。"},
    ],
  },
  "corporate-banking": {
    prepare:[
      {ar:"للشركة المقيمة: السجل التجاري، وثائق التأسيس، وهويات المدير والمفوّضين وإثبات التفويض.",en:"Resident company: prepare commercial registration, constitutional documents, and identification and authority for managers and signatories.",zh:"居民公司：准备商业登记、章程、负责人和签字人的身份证明及授权。"},
      {ar:"جهّز بيانات الملاك والمستفيد الحقيقي، والغرض من الحساب ومصدر الأموال.",en:"Provide the ownership chain, beneficial owner, account purpose and source of funds.",zh:"准备股权结构、实际受益人、开户用途及资金来源。"},
      {ar:"لغير المقيمة بعقد أو مشروع سعودي: اسأل البنك عن قاعدة 300.2.3 ووثائق الشركة وتصديق تفويض الموقّعين.",en:"Non-resident with a Saudi contract or project: ask about Rule 300.2.3, corporate records and authenticated signing authority.",zh:"非居民公司如有沙特合同或项目：向银行核实规则300.2.3、公司文件及签字认证授权。"},
    ],
    insight:[{ar:"حدّد أولًا هل الشركة مقيمة أم تتقدم ضمن عقد أو مشروع سعودي. تختلف الوثائق والمدة بين المسارين.",en:"First check whether your company is resident or applying under a Saudi contract or project. Documents and timelines differ.",zh:"先确认是居民公司还是凭沙特合同或项目申请。各途径的材料和期限不同。"}],
    budget:[{ar:"اسأل عن الرصيد الأدنى ورسوم الحساب والتحويل. افصل رسوم البنك عن أتعاب التجهيز؛ القرار النهائي للبنك.",en:"Ask about minimum balances and account and transfer fees. Separate bank charges from preparation fees. The bank decides approval.",zh:"核实最低余额、账户与转账费用。银行收费与材料准备服务费分开；由银行决定审批。"}],
    answer:{ar:"قد يتاح مسار لشركة لديها عقد أو مشروع سعودي. دون ذلك، لا حساب أعمال عادي لشركة غير مقيمة وغير مصرفية من خارج الخليج (300.2.2)؛ الاستثناء لحسابات وسيطة محددة.",en:"Ask about the Saudi contract or project route. Without one, non-resident non-GCC non-banks cannot open ordinary business accounts; Rule 300.2.2 allows limited intermediary accounts.",zh:"有沙特合同或项目时可询问专项途径。否则，非海合会非居民非银行公司不得开普通商业账户；规则300.2.2仅允许特定中介账户。"},
  },
  "contract-drafting": {
    prepare:[
      {ar:"حدّد الأطراف وصلاحيات التوقيع وموضوع العقد.",en:"Identify the parties, signing authority and contract purpose.",zh:"明确当事人、签署权限和合同事项。"},
      {ar:"اتفق على نطاق العمل والمقابل والمدة والتسليم والإنهاء.",en:"Agree on scope, payment, timeline, delivery and termination.",zh:"约定范围、付款、期限、交付及终止。"},
    ],
    insight:[{ar:"وضّح المسؤوليات والدفع والخلافات. وفي اتفاقيات الشركاء راجع صلاحيات الإدارة والقرارات الجوهرية والتخارج.",en:"Clarify responsibilities, payment and disputes. In shareholder agreements, check management powers, key decisions and exit.",zh:"写清责任、付款与争议处理。股东协议还应核实管理权、重大决策和退出机制。"}],
    budget:[{ar:"تعتمد الأتعاب على نطاق العمل. اطلب توضيح جولات المراجعة والترجمة والتوثيق. المشورة القانونية من مختص مرخّص.",en:"Fees depend on scope. Ask what review, translation and authentication are included. Use a licensed professional for legal advice.",zh:"费用取决于范围。核实是否含审核、翻译和认证。法律意见由持牌人士提供。"}],
  },
  "investment-funds": {
    prepare:[
      {ar:"حدّد استراتيجية الاستثمار والأصول وفئة المستثمرين والحجم المستهدف.",en:"Set the investment strategy, assets, investor class and target size.",zh:"确定投资策略、资产类别、投资者类型和目标规模。"},
      {ar:"حدّد المدير والجهات المرخّصة وأدوار الحفظ والإدارة والامتثال.",en:"Identify the manager, licensed parties, custody, administration and compliance roles.",zh:"明确管理人、持牌机构、托管、行政管理和合规分工。"},
    ],
    insight:[{ar:"ابدأ بنوع الصندوق وطريقة الطرح. راجع المتطلبات مع مؤسسة مرخّصة للنشاط، قبل جمع أي أموال.",en:"Start with the fund type and offering route. Check the requirements with an institution authorised for the activity before raising funds.",zh:"先确定基金类型及发行方式，募资前由获准开展该业务的机构核实要求。"}],
    budget:[{ar:"افصل تكلفة الهيكلة عن رسوم الإدارة والحفظ والتدقيق. دفع الرسوم أو إصدار السجل لا يجيز الطرح.",en:"Separate structuring, management, custody and audit costs. Fees or commercial registration do not authorise an offering.",zh:"分别核算架构、管理、托管与审计费用；支付费用或取得商业登记不代表获准发行。"}],
  },
};

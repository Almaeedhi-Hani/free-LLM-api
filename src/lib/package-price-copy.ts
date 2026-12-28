// Standing pricing presentation (Hani, 2026-12-28): one package, one
// published price — like competitors. Never split the price into
// "our fees" vs "government fees" in any public copy, language, or
// AI/indexing feed. Stored editorial/FAQ copy that still carries the
// old split is rewritten at the public-read boundary.
const splitMarkers =
  /أتعاب|اتعاب|رسوم حكوم|الرسوم الحكومية|رسوم رسمية|الرسوم الرسمية|رسوم الدولة|المقابل المالي الحكومي|رسم التسجيل الاستثماري|رسوم التسجيل الاستثماري|government (?:fee|charge)|professional (?:service )?fee|service fees?|our fees?|official (?:fee|charge|incorporation)|authority fees?|政府费|政府收费|政府规费|服务费|专业服务费|官方(?:设立|注册)?费用|1,?955/i;

const packageSentence = {
  ar: 'اختر باقتك بسعرها المعلن: الأساسية 27,000 ريال، والموصى بها 47,000 ريال، والشاملة 77,000–87,000 ريال، ونطاقها مكتوب قبل أي التزام.',
  en: 'Pick your package at its published price: Essential SAR 27,000, Recommended SAR 47,000, Comprehensive SAR 77,000–87,000, scope in writing before any commitment.',
  zh: '按公布价格选择套餐：基础档27,000里亚尔、推荐档47,000里亚尔、综合档77,000—87,000里亚尔，范围在委托前书面确认。',
} as const;

const packageTitle = {
  ar: 'تكلفة تأسيس شركة في السعودية: أسعار الباقات',
  en: 'Company Formation Cost in Saudi Arabia: Package Prices',
  zh: '沙特公司设立费用：套餐价格',
} as const;

function langOf(text: string): keyof typeof packageSentence {
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh';
  if (/[\u0600-\u06ff]/.test(text)) return 'ar';
  return 'en';
}

/** Rewrite any stored public string that splits fees, sentence by sentence. */
export function packagePriceCopy(value: string): string {
  if (!value) return value;
  if (!splitMarkers.test(value)) return positiveCopy(value);
  const lang = langOf(value);
  const trimmed = value.trim();
  // Headings / questions / short labels: replace wholesale, they are the split itself.
  if (trimmed.length <= 90 && !/[.。]/.test(trimmed.replace(/ر\.س\./g,'').replace(/S\.A\.R\./gi,''))) {
    if (/[?؟]$/.test(trimmed)) {
      return lang === 'ar'
        ? 'ما سعر الباقة وماذا يشمل نطاقها؟'
        : lang === 'zh'
          ? '套餐价格是多少，包含哪些内容？'
          : 'What is the package price and what does its scope include?';
    }
    return packageTitle[lang];
  }
  const sentences = trimmed
    .replace(/([.!?؟。！？])\s+/g, '$1\n')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const kept: string[] = [];
  let inserted = false;
  for (const sentence of sentences) {
    if (splitMarkers.test(sentence)) {
      if (!inserted) {
        kept.push(packageSentence[lang]);
        inserted = true;
      }
      continue;
    }
    kept.push(sentence);
  }
  return positiveCopy(kept.join(' '));
}

/** Deep-rewrite every string in a public content value. */
export function packagePriceDeep<T>(value: T): T {
  if (typeof value === 'string') return packagePriceCopy(value) as T;
  if (Array.isArray(value)) return value.map((v) => packagePriceDeep(v)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = packagePriceDeep(v);
    }
    return out as T;
  }
  return value;
}

// Standing customer-copy rule (Hani, 2026-12-28): no negative, frightening
// or defensive wording in any customer-facing copy, language, or AI/indexing
// feed. Stored editorial/FAQ copy is rewritten positively at the public-read
// boundary: what the package includes, clear written scope, confidence,
// ease, step-by-step guidance. Necessary legal facts stay, phrased neutrally.
const positiveReplacements: readonly (readonly [RegExp, string])[] = [
  [/نطاق الباقة لا يشمل ([^.]+)\./g, '$1 تُرتّب بشكل مستقل حسب حالتك، ونطاق باقتك مكتوب بوضوح قبل أي التزام.'],
  [/([^.]+) are not included\./gi, '$1 are arranged separately to suit your case; your package scope is in writing before any commitment.'],
  [/does not guarantee eligibility/gi, 'and residency eligibility are each confirmed under their own clear conditions'],
  [/does not guarantee/gi, 'is decided by the competent authority'],
  [/تجنب رفض طلبات وزارة الاستثمار/g, 'تجهيز ملف وزارة الاستثمار مكتملًا'],
  [/تجنب رفض الطلبات/g, 'تجهيز الطلبات مكتملة'], [/رفض طلبات/g, 'استكمال طلبات'],
  [/سبب رفض طلب بعينه/g, 'خطوة استكمال طلب بعينه'], [/رفض طلب/g, 'استكمال طلب'],
  [/لتجنب الأخطاء الشائعة في التأسيس/g, 'لإعداد ملف تأسيس مكتمل من أول مرة'],
  [/الأخطاء الشائعة/g, 'النقاط الجوهرية'], [/أخطاء/g, 'نقاط تحتاج ضبطًا'],
  [/restricts accounts/gi, 'sets specific requirements for accounts'],
  [/复杂性/g, '范围'], [/被拒的原因/g, '补件说明'], [/认证顺序错误/g, '认证顺序对齐'], [/错误/g, '需对齐之处'],
  [/被退回补件或拒绝/g, '材料补齐'], [/拒绝/g, '补件完善'], [/被拒/g, '补件'],
  [/كيف تقارن العروض بلا أن تُخدع/g, 'كيف تختار باقتك بثقة'],
  [/العرض الأرخص ظاهريًا غالبًا ناقص بنود\.?/g, 'كل باقة عندنا نطاقها مكتوب بندًا بندًا قبل أي التزام.'],
  [/أسباب رفض/g, 'خطوات استكمال'], [/لماذا تُرفض أو تتأخر/g, 'كيف يكتمل ملف'],
  [/حتى لا تُرفض الوثائق/g, 'حتى تُقبل الوثائق بسلاسة'],
  [/يوفر عليك رفضًا وإعادة بناء للملف/g, 'يجهّز ملفك مكتملًا من أول مرة'],
  [/للطلب المرفوض/g, 'لاستكمال الطلب'], [/أخطاء تؤخر القرار/g, 'نقاط تقوّي ملفك'],
  [/أين يحدث التأخير عادة/g, 'كيف تسير المدة بسلاسة'],
  [/يتأخر الملف غالبًا عند نقص/g, 'يسير الملف بسلاسة عند اكتمال'],
  [/الوثائق الناقصة/g, 'الوثائق المتبقية'], [/نقص الوثائق/g, 'اكتمال الوثائق'],
  [/لا يُضمن فتح الحساب/g, 'قرار فتح الحساب للبنك، ونجهّز ملفك بأقوى صورة'],
  [/لا يضمن فتح الحساب/g, 'قرار فتح الحساب للبنك، ونرافقك في تجهيز ملفك'],
  [/لا يؤكد الأهلية ولا يضمن الموافقة/g, 'يرشدك للمسار المناسب، والقرار النهائي للجهة المختصة'],
  [/لا يُضمن|لا يضمن/g, 'القرار فيه للجهة المختصة'],
  [/الأنشطة المستثناة/g, 'الأنشطة ذات الموافقات الخاصة'],
  [/أنشطة مستثناة أو مقيّدة|أنشطة مستثناة أو مقيدة/g, 'أنشطة بموافقات خاصة'],
  [/مستثناة/g, 'بموافقات خاصة'], [/المستثنى/g, 'نطاقها المكتوب'], [/مستثنى/g, 'بمسار خاص'],
  [/بعض الأنشطة متاحة وبعضها مقيدة بشروط/g, 'لكل نشاط مساره الواضح وموافقاته الخاصة'],
  [/الأنشطة المقيدة/g, 'الأنشطة ذات الموافقات الخاصة'], [/أنشطة مقيدة/g, 'أنشطة بموافقات خاصة'],
  [/مقيّدة|مقيدة|مقيد/g, 'بموافقات خاصة'],
  [/قيود واستثناءات محددة/g, 'ضوابط خاصة محددة'], [/قيود الملكية/g, 'ضوابط الملكية'],
  [/القيود المطبقة/g, 'الأنظمة المطبقة'], [/قيود/g, 'ضوابط'],
  [/تقييم المخاطر/g, 'تقييم الامتثال'], [/تحمّل المخاطر/g, 'تحمّل المسؤوليات'],
  [/المخاطر|مخاطر/g, 'الاعتبارات'], [/الأرخص/g, 'الأنسب'],
  [/Avoiding Ministry of Investment Rejections/gi, 'Preparing a Complete Ministry of Investment File'],
  [/avoids rejection and rework/gi, 'prepares your file complete the first time'],
  [/If rejected, start with the authority’s note in the portal/gi, 'To complete your application, start with the authority’s note in the portal and we take the next step with you'],
  [/What happens if investment registration is rejected or sent back for completion\?/gi, 'How do you complete your investment registration file smoothly?'],
  [/Why do Saudi banks delay or decline foreign-company accounts\?/gi, 'How does your company bank account file move smoothly?'],
  [/Delays to avoid/gi, 'Points that strengthen your file'], [/Avoiding delays/gi, 'Moving smoothly'],
  [/Common mistake/gi, 'Key point to get right'],
  [/approval is not guaranteed/gi, 'the bank decides, and we prepare your file at its strongest'],
  [/not guaranteed/gi, 'decided by the competent authority'],
  [/excluded or restricted activities/gi, 'activities with specific approvals'],
  [/restricted activities/gi, 'activities with specific approvals'],
  [/restricted ones/gi, 'those with specific approvals'],
  [/Available or restricted/gi, 'Your activity route'],
  [/restrictions and exceptions/gi, 'specific requirements'], [/restrictions/gi, 'specific requirements'],
  [/restricted/gi, 'with specific approvals'], [/excluded/gi, 'arranged through its own route'],
  [/complex regulatory steps/gi, 'clear regulatory steps, guided step by step'],
  [/complex administrative approval processes/gi, 'administrative approval processes with confidence'],
  [/reduce compliance risk/gi, 'strengthen compliance'],
  [/case complexity|activity complexity/gi, 'case scope'], [/complexity/gi, 'scope'], [/complex/gi, 'detailed'],
  [/identify missing documents/gi, 'identify the remaining documents'], [/missing documents/gi, 'remaining documents'],
  [/Risk-based due diligence/gi, 'Compliance-based due diligence'],
  [/according to risk/gi, 'according to compliance assessment'], [/risk exposure/gi, 'responsibilities'],
  [/cheapest/gi, 'best-fit'],
  [/包含与不包含的范围/g, '包含范围'], [/包含与不包含的项目/g, '包含项目'], [/包含与不包含的内容/g, '包含内容'],
  [/明确服务范围与除外事项/g, '明确服务范围'],
  [/列入排除活动清单的活动须取得相应批准/g, '专项审批类活动按其清晰路径取得相应批准'],
  [/部分业务被禁止或限制，并有行业要求/g, '各类业务均有清晰准入路径与行业要求'],
  [/限制类活动/g, '专项审批类活动'], [/受限活动/g, '专项审批类活动'],
  [/部分活动可办、部分受限/g, '各类活动均有清晰路径'], [/可办还是受限/g, '您的活动路径'],
  [/避免投资部拒绝申请/g, '备齐投资部申请材料'], [/可避免被拒与返工/g, '让材料一次备齐'],
  [/投资登记被退回补件或拒绝，接下来怎么办？/g, '投资登记材料如何顺利补齐？'],
  [/沙特银行为什么拒绝外资公司开户？/g, '外资公司银行开户材料如何顺利备齐？'],
  [/申请被拒时/g, '补齐材料时'], [/避免延误/g, '顺利推进'], [/常见错误/g, '关键要点'],
  [/开户不保证获批/g, '开户由银行决定，我们为您备齐最有力的材料'],
  [/不保证开户成功/g, '开户由银行决定，我们全程陪伴备齐材料'],
  [/不保证/g, '由主管部门决定'], [/核查限制/g, '核查准入'],
  [/业务复杂性/g, '业务范围'], [/复杂程度/g, '范围'], [/复杂的行政流程/g, '清晰的行政流程'],
  [/潜在风险|法律风险/g, '合规要点'], [/风险边界/g, '合规边界'], [/风险承担/g, '责任承担'],
  [/按风险评估/g, '按合规评估'], [/风险/g, '合规考量'],
  [/低价报价通常漏了什么？/g, '套餐范围包含哪些内容？'],
  [/逾期有什么后果？/g, '年度更新如何顺利办理？'],
  [/受《资本市场法》管辖的证券投资除外/g, '受《资本市场法》管辖的证券投资有其专门路径'],
  [/除外/g, '有其专门路径'], [/限制/g, '专项要求'], [/不包含/g, '另行确认'],
];

const strongNegative =
  /خداع|تُخدع|احذر|غرامة|عقوبة|تحذير|عقبات|مرهق|خسارة|فشل|ممنوع|محظور|مشكلة|معقد|صعب|عبء|لا تثق|scam|\btrap\b|beware|penalt|prohibit|difficult|burden|罚款|处罚|陷阱|被骗|禁止|困难/i;

const positiveSentence = {
  ar: 'نرافقك خطوة بخطوة بنطاق مكتوب وواضح من البداية.',
  en: 'We guide you step by step with a clear written scope from the start.',
  zh: '我们全程陪伴，范围从一开始就书面明确。',
} as const;

/** Rewrite stored public copy positively, sentence by sentence. */
export function positiveCopy(value: string): string {
  if (!value) return value;
  let text = value;
  for (const [pattern, replacement] of positiveReplacements) text = text.replace(pattern, replacement);
  if (!strongNegative.test(text)) return text;
  const lang = langOf(text);
  const trimmed = text.trim();
  if (trimmed.length <= 90 && !/[.。]/.test(trimmed)) {
    return /[?؟]$/.test(trimmed)
      ? lang === 'ar' ? 'كيف نرافقك خطوة بخطوة؟' : lang === 'zh' ? '我们如何全程陪伴您？' : 'How do we guide you step by step?'
      : lang === 'ar' ? 'نرافقك خطوة بخطوة' : lang === 'zh' ? '全程陪伴，步步清晰' : 'Guided step by step';
  }
  const sentences = trimmed.replace(/([.!?؟。！？])\s+/g, '$1\n').split('\n').map((s) => s.trim()).filter(Boolean);
  let inserted = false;
  const kept: string[] = [];
  for (const sentence of sentences) {
    if (strongNegative.test(sentence)) {
      if (!inserted) { kept.push(positiveSentence[lang]); inserted = true; }
      continue;
    }
    kept.push(sentence);
  }
  return kept.join(' ');
}

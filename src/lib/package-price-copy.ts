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
  if (!value || !splitMarkers.test(value)) return value;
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
  return kept.join(' ');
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

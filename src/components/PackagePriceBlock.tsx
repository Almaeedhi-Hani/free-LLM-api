import { localizedPath, type Locale } from "@/lib/site-language";

const copy: Record<string, { text: string; link: string }> = {
  ar: { text: "باقات جسور الاستثمار بسعر باقة واحد معلن: الأساسية 27,000 ريال، والموصى بها 47,000 ريال، والشاملة 77,000–87,000 ريال، ونطاق كل باقة مكتوب قبل أي التزام.", link: "قارن الباقات" },
  en: { text: "Jusur Investment packages carry one published package price: Essential SAR 27,000, Recommended SAR 47,000, Comprehensive SAR 77,000–87,000, with each package scope written before any commitment.", link: "Compare packages" },
  zh: { text: "聚桥投资套餐为一个公布的套餐价格：基础档27,000里亚尔、推荐档47,000里亚尔、综合档77,000–87,000里亚尔，每个套餐的范围在委托前书面明确。", link: "比较套餐" },
  ur: { text: "جسور انویسٹمنٹ کے پیکجز کی ایک شائع شدہ پیکج قیمت ہے: بنیادی 27,000 ریال، تجویز کردہ 47,000 ریال، جامع 77,000–87,000 ریال، اور ہر پیکج کا دائرہ کسی بھی عہد سے پہلے تحریری طور پر واضح ہے۔", link: "پیکجز کا موازنہ کریں" },
  hi: { text: "जुसूर इन्वेस्टमेंट के पैकेज की एक प्रकाशित पैकेज कीमत है: आवश्यक 27,000 रियाल, अनुशंसित 47,000 रियाल, व्यापक 77,000–87,000 रियाल, और हर पैकेज का दायरा किसी भी प्रतिबद्धता से पहले लिखित में स्पष्ट है।", link: "पैकेज तुलना करें" },
  bn: { text: "জুসুর ইনভেস্টমেন্ট প্যাকেজের একটি প্রকাশিত প্যাকেজ মূল্য রয়েছে: এসেনশিয়াল 27,000 রিয়াল, প্রস্তাবিত 47,000 রিয়াল, কম্প্রিহেনসিভ 77,000–87,000 রিয়াল, এবং প্রতিটি প্যাকেজের পরিধি যেকোনো প্রতিশ্রুতির আগে লিখিতভাবে স্পষ্ট।", link: "প্যাকেজ তুলনা করুন" },
};

export default function PackagePriceBlock({ lang }: { lang: string }) {
  const c = copy[lang] ?? copy.en;
  const href = ["ar", "en", "zh"].includes(lang) ? localizedPath(lang as Locale, "/packages") : `/${lang}/packages`;
  return (
    <section aria-label={c.link} style={{ border: "1px solid rgba(184,134,11,.45)", borderRadius: 16, padding: "16px 20px", margin: "20px 0", lineHeight: 1.8 }}>
      <p style={{ margin: 0 }}>{c.text} <a href={href}>{c.link}</a></p>
    </section>
  );
}

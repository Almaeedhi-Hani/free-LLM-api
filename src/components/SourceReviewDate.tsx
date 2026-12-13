import { Suspense } from "react";
import { formatReviewDate, reviewPublicSources } from "@/lib/public-source-review";
import type { Locale } from "@/lib/site-language";

const wording = {
  ar: {label: "مراجعة المصادر: ", scope: "فحص آلي لعينة من المراجع الرسمية، وليس مراجعة تحريرية لكل المحتوى."},
  en: {label: "Sources reviewed: ", scope: "Automated check of selected official references, not a full editorial review."},
  zh: {label: "来源审核：", scope: "自动检查部分官方来源，不代表对全部内容进行编辑审核。"},
};
async function ReviewDate({lang, scope}: {lang: Locale; scope: string}) {
  const date = await reviewPublicSources(scope);
  return <small title={wording[lang].scope}>{wording[lang].label}<time dateTime={date}>{formatReviewDate(date, lang)}</time></small>;
}
export default function SourceReviewDate(props: {lang: Locale; scope: string}) {
  return <Suspense fallback={null}><ReviewDate {...props}/></Suspense>;
}

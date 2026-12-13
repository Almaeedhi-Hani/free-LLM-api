import ArrowUpRight from "@/components/ArrowUpRight";
import type { HomeModel } from "@/lib/home/model";

export default function EditorialPromise({lang, t}: Pick<HomeModel, "lang" | "t">) {
  return (
    <>
      <section className="editorial-promise" aria-labelledby="promise-title">
        <div className="section-wrap editorial-promise-inner">
          <div>
            <p className="eyebrow">{lang === "ar" ? "قبل اتخاذ القرار" : lang === "zh" ? "决策之前" : "BEFORE YOU DECIDE"}</p>
            <h2 id="promise-title">{lang === "ar" ? "المعلومة الجيدة لا تبيعك وعدًا.\nبل تمنحك وضوحًا." : lang === "zh" ? "可靠的信息不承诺结果。\n它带来清晰判断。" : "Good guidance makes no promises.\nIt gives you clarity."}</h2>
          </div>
          <div className="editorial-promise-copy">
            <p>{lang === "ar" ? "التملك الكامل والمدة يختلفان حسب النشاط والطلب. نفصل المعلومات الموثّقة عما تقرره الجهة المختصة لحالتك." : lang === "zh" ? "持股政策和审批时间因情况而异。我们区分可核实信息和主管部门的个案决定。" : "Ownership rules and timelines vary. We separate verified guidance from decisions the regulator makes on your case."}</p>
            <a href="#sources">{t.sources} <span aria-hidden="true"><ArrowUpRight /></span></a>
          </div>
        </div>
      </section>
    </>
  );
}

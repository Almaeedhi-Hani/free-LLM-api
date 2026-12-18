import ArrowUpRight from "@/components/ArrowUpRight";
import type {ResidencyModel} from "@/lib/residency/model";
import {faqs,sources} from "@/lib/premium-residency-content";
import styles from "../PremiumResidencyPage.module.css";

export default function ResidencyReferences({lang,l}:Pick<ResidencyModel,"lang"|"l">) {
  const consult=lang==="ar"?"ناقش حالة طلبك مع مستشار":lang==="zh"?"与顾问讨论您的申请":"Discuss your case with an adviser";
  const nationalPlatform = {
    ar: {url: "https://my.gov.sa/ar/agencies/18047", label: "خدمات مركز الإقامة المميزة على المنصة الوطنية"},
    en: {url: "https://my.gov.sa/en/agencies/18047", label: "Premium Residency Center services on the National Platform"},
    zh: {url: "https://my.gov.sa/en/agencies/18047", label: "沙特国家平台：高级居留中心服务（英文）"},
  }[lang];
  return <>
    <section id="faq" className={styles.section}><h2>{l.faq[lang]}</h2><div className={styles.faq}>{faqs.map((f,i)=><details key={i}><summary>{f.q[lang]}</summary><p>{f.a[lang]}</p></details>)}</div><p><a href="#support">{consult} <ArrowUpRight/></a></p></section>
    <section id="sources" className={styles.section}><h2>{l.refs[lang]}</h2><p className={styles.note}>{l.notice[lang]}</p><ul className={styles.references}><li><a href={nationalPlatform.url} target="_blank" rel="noopener noreferrer">{nationalPlatform.label} <ArrowUpRight/></a></li>{sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title[lang]} <ArrowUpRight/></a></li>)}</ul></section>
  </>;
}

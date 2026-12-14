import ArrowUpRight from "@/components/ArrowUpRight";
import type {ResidencyModel} from "@/lib/residency/model";
import {products,productReadiness,readinessLabels} from "@/lib/premium-residency-content";
import {residencyDetailParts,residencyEligibilityLines,residencyFeeSummary} from "@/lib/residency/short-copy";
import styles from "../PremiumResidencyPage.module.css";

export default function ResidencyProducts({lang,l,copy,fee,whatsapp,routeContact}:Pick<ResidencyModel,"lang"|"l"|"copy"|"fee"|"whatsapp"|"routeContact">) {
  return <>
    <section id="products" className={styles.section}>
      <h2>{l.products[lang]}</h2>
      <p>{copy.intro}</p>
      <div className={styles.note} data-short-residency-fees>{residencyFeeSummary[lang].map(line=><p key={line}>{line}</p>)}</div>
      <div className={styles.products}>{products.map((p,i)=><article key={p.id} data-residency-product={p.id} className={styles.product}>
        <span className="eyebrow">{String(i+1).padStart(2,"0")}</span>
        <h3>{p.name[lang]}</h3>{p.fee!==null&&<><span className={styles.duration}>{l.fee[lang]}</span><strong className={styles.fee}>{fee(p)}</strong></>}
        <p className={styles.duration}>{p.period[lang]}</p>{residencyEligibilityLines(p,lang).map(line=><p key={line} data-short-residency-condition>{line}</p>)}
        {productReadiness[p.id]&&<details className={styles.productDetails}>
          <summary>{readinessLabels[lang].details}<span aria-hidden="true" className={styles.detailsPlus}/></summary>
          <div className={styles.readinessBody}>
            <h4>{l.eligibility[lang]}</h4><ul className={styles.list}>{productReadiness[p.id].criteria.flatMap(row=>residencyDetailParts(row[lang],lang)).map((part,j)=><li key={j}>{part}</li>)}</ul>
            <h4>{readinessLabels[lang].prepare}</h4><ul className={styles.list}>{productReadiness[p.id].prepare.flatMap(row=>residencyDetailParts(row[lang],lang)).map((part,j)=><li key={j}>{part}</li>)}</ul>
            <h4>{readinessLabels[lang].check}</h4>{residencyDetailParts(productReadiness[p.id].check[lang],lang).map((part,j)=><p key={j}>{part}</p>)}
          </div>
        </details>}
        {whatsapp&&<div className={styles.actions}><a className="action-primary" href={routeContact(p.name[lang])!} target="_blank" rel="noopener noreferrer">{copy.consult} <ArrowUpRight/></a></div>}
        {p.publicService&&<p><a href={p.publicService} data-residency-official-service={p.id} target="_blank" rel="noopener noreferrer">{lang==="ar"?"الخدمة على المنصة الوطنية":lang==="zh"?"沙特国家门户服务说明":"Service on the National Platform"} <ArrowUpRight/></a></p>}
        <a href={p.source} target="_blank" rel="noopener noreferrer">{l.source[lang]} <ArrowUpRight/></a>
      </article>)}</div>
    </section>
  </>;
}

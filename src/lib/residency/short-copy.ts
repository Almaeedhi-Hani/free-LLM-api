import type {products} from "../premium-residency-content";

type Locale="ar"|"en"|"zh";
type Product=(typeof products)[number];
type LocalizedLines=Record<Locale,readonly string[]>;

const eligibility:Record<string,LocalizedLines>={
  investor:{
    ar:["استثمار مؤهل لا يقل عن 7 ملايين ريال لحصة المتقدم، مع إثبات الملكية والترخيص.","استوفِ شروط 10 موظفين، واستمرار الاستثمار والتوظيف."],
    en:["The applicant's qualifying share is at least SAR 7 million. Provide ownership and investment registration evidence (or a valid former licence).","Meet the ten-employee requirement and maintain investment and employment."],
    zh:["申请人所占合资格投资至少700万里亚尔，并提交股权及投资登记证明（或仍有效的原许可证）。","须满足10名员工要求，并持续符合投资和雇佣条件。"],
  },
  entrepreneur:{
    ar:["الفئة الأولى: تمويل معتمد من 400 ألف ريال وحصة 20% على الأقل.","الفئة الثانية: تمويل 15 مليون ريال، وحصة 10% على الأقل، و10 وظائف في كل سنة من أول سنتين.","يلزم الترخيص الريادي وتوصية المستثمر."],
    en:["Category 1: at least SAR 400,000 in approved funding and 20% ownership.","Category 2: SAR 15 million and at least 10% ownership. Create ten jobs in year one and ten more in year two.","Both require an entrepreneurial licence and investor recommendation."],
    zh:["第一类：认可融资至少40万里亚尔，持股至少20%。","第二类：融资1500万里亚尔，持股至少10%；前两年各新增10个岗位。","须具备创业许可和投资方推荐。"],
  },
  property:{
    ar:["عقار سكني قائم بقيمة 4 ملايين ريال على الأقل: ملكية أو انتفاع دون رهن.","أو وحدة على الخارطة بالقيمة نفسها من مطوّر معتمد. ادفع مليون ريال أو 10%، أيهما أعلى، دون تمويل عقاري أو رهن.","تستمر الإقامة ما دامت شروط العقار مستوفاة."],
    en:["Existing home: ownership or usufruct worth at least SAR 4 million, with no mortgage.","Or an off-plan home of that value from an approved developer.","Pay SAR 1 million or 10%, whichever is higher, without mortgage financing or a pledge.","Continued property eligibility is required."],
    zh:["现房住宅价值至少400万里亚尔，有所有权或用益权且无抵押。","或购买同价位的认可开发商期房；已支付至少100万里亚尔或10%（取较高者），无按揭融资或抵押。","须持续符合房产资格条件。"],
  },
  exceptional:{
    ar:["للباحثين والكفاءات الصحية والعلمية والتنفيذيين.","تختلف شروط عقد العمل والأجر والخبرة والمؤهلات والتوصية بحسب المسار."],
    en:["For researchers, healthcare and science specialists, and executives.","Check employment, pay, experience, qualifications and recommendation criteria for your track."],
    zh:["面向研究人员、医疗和科研专业人士及高管。","劳动合同、薪酬、经验、资质和推荐条件因类别而异。"],
  },
  gifted:{
    ar:["موهبة أو إنجاز مؤهل في الثقافة أو الرياضة.","يلزم إثبات القدرة المالية وتوصية الجهة المختصة وفق المسار."],
    en:["Qualifying talent or achievement in culture or sport.","Show financial capacity and the relevant authority’s recommendation for your track."],
    zh:["具备符合条件的文化或体育才能或成就。","须证明财务能力，并提供相应主管机构的推荐。"],
  },
};
export function residencyEligibilityLines(product:Product,lang:Locale):readonly string[] {
  return eligibility[product.id]?.[lang]??[product.eligibility[lang]];
}

export const residencyFeeSummary:LocalizedLines={
  ar:["المقابل الحكومي يُدفع للمركز بعد الموافقة، وليس التكلفة الكاملة.","الاستثمار والعقار والمعالجة والتأمين الطبي وأتعابنا منفصلة. وقد تتغير الشروط والرسوم."],
  en:["Pay the government product fee to the Center after approval. It is not the total cost.","Investment, property, processing, insurance and our professional fees are separate. Terms and fees can change."],
  zh:["获批后向中心支付政府产品费，这不是全部费用。","投资、房产、处理、医疗保险及专业服务费另计。条件和费用可能调整。"],
};
export const residencySupportSummary:LocalizedLines={
  ar:["ناقش المسار المناسب وجاهزية مستنداتك مع مستشار، واعرف نطاق الدعم قبل الاتفاق.","أتعاب الاستشارة منفصلة. لسنا المركز ولا نضمن الموافقة."],
  en:["Ask an adviser about your route, documents and the support available before you commit.","Professional fees are separate. We are not the Center and cannot guarantee approval."],
  zh:["签约前与顾问讨论适合的路径、文件准备和可提供的支持。","专业服务另收费。我们不是高级居留中心，也不保证获批。"],
};

/** Keep mandated conditions intact, but present detailed checklist clauses in small groups. */
export function residencyDetailParts(value:string,lang:Locale):string[] {
  const max=lang==="zh"?37:lang==="ar"?89:94;
  const parts:string[]=[];
  let rest=value.trim();
  while(rest.length>max){
    let sentence=0,clause=0,word=0;
    for(let i=1;i<=max;i++){
      const c=rest[i-1];
      const usable=i>=Math.floor(max*.49);
      if(!usable) continue;
      if(/[.!?。！？]/.test(c)&&!(c==="."&&/\d/.test(rest[i-2]??"")&&/\d/.test(rest[i]??""))) sentence=i;
      if(/[,;:،؛，、；：]/.test(c)&&!(/\d/.test(rest[i-2]??"")&&/\d/.test(rest[i]??""))) clause=i;
      if(/\s/.test(c)) word=i;
    }
    let cut=sentence||clause||word||(lang==="zh"?max:rest.indexOf(" ",max));
    // Keep an amount such as 4,000,000 or 10% together at an unspaced CJK boundary.
    if(lang==="zh"&&!sentence&&!clause&&!word){
      while(cut>0&&/[0-9,.%]/.test(rest[cut-1])&&/[0-9,.%]/.test(rest[cut]))cut--;
    }
    if(cut<=0)break;
    parts.push(rest.slice(0,cut).trim());
    rest=rest.slice(cut).trim();
  }
  if(rest)parts.push(rest);
  return parts;
}

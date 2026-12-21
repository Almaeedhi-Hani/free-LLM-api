import {faqsForLocale,type GeoDraftLocale} from './geo-draft-quality';
import {faqAnchor} from './publication-anchors';
import {conciseFaqAnswer} from './concise-public-text';

export type FaqTopic='formation'|'registration'|'banking'|'contracts'|'residency'|'funds'|'fees'|'general';
export type FaqEntry={id:string;q:string;a:string;topic:FaqTopic};
export const faqTopics: FaqTopic[]=['formation','registration','banking','contracts','residency','funds','fees','general'];
export const faqLabels={
 ar:{title:'أسئلة المستثمر الأجنبي في السعودية: إجابات قصيرة',intro:'هل تحتاج شريكًا سعوديًا؟ كم تكلف البداية؟ ما المستندات؟ إجابات مختصرة بمصادر رسمية وروابط لصفحات الشرح الكاملة.',search:'ابحث عن موضوع أو سؤال...',all:'الكل',more:'عرض المزيد',viewAll:'عرض جميع الأسئلة الشائعة',count:'سؤال',none:'لم نجد نتائج مطابقة. جرّب كلمة أخرى أو تصنيفًا مختلفًا.',clear:'مسح البحث',related:'أسئلة مرتبطة',categories:{formation:'تأسيس الشركات',registration:'التسجيل الاستثماري',banking:'الحسابات البنكية',contracts:'العقود والوثائق',residency:'الإقامة المميزة',funds:'صناديق الاستثمار',fees:'الرسوم والباقات',general:'استفسارات عامة'}},
 en:{title:'Setting Up in Saudi Arabia: Foreign Investor FAQ',intro:'Do you need a Saudi partner? What does setup cost? Which documents? Short, sourced answers with links to the full guides.',search:'Search a topic or question...',all:'All',more:'Show more',viewAll:'View all FAQs',count:'questions',none:'No matching results. Try a different keyword or topic.',clear:'Clear search',related:'Related questions',categories:{formation:'Company formation',registration:'Investment registration',banking:'Corporate banking',contracts:'Contracts and documents',residency:'Premium Residency',funds:'Investment funds',fees:'Fees and packages',general:'General'}},
 zh:{title:'沙特注册公司常见问题：简短回答注明来源',intro:'没有沙特合伙人可以吗？费用多少？需要什么材料？简短回答并链接到完整指南。',search:'搜索主题或问题…',all:'全部',more:'显示更多',viewAll:'查看全部常见问题',count:'个问题',none:'没有匹配结果，请尝试其他关键词或类别。',clear:'清除搜索',related:'相关问题',categories:{formation:'公司设立',registration:'投资登记',banking:'企业银行账户',contracts:'合同与文件',residency:'高级居留',funds:'投资基金',fees:'费用与套餐',general:'一般问题'}}
} as const;
const rules: Array<[FaqTopic,RegExp]>=[
 ['residency',/الإقام[هة] المميز[هة]|اقام[هة] مميز[هة]|premium residency|premium residence|高级居留|优质居留/i],
 ['banking',/بنكي|بنكية|مصرف|حساب.{0,12}بن|bank|银行|开户/i],
 ['funds',/صندوق|صناديق|investment fund|基金/i],
 ['fees',/رسوم|تكلف|باق[هة]|باقات|أتعاب|اتعاب|سعر|أسعار|fee|cost|pric|package|费用|价格|套餐|收费/i],
 ['contracts',/عقد|عقود|توثيق|تصديق|مستند|وثائق|وثيقة|contract|document|notari|合同|文件|公证|认证/i],
 ['registration',/misa|وزارة الاستثمار|التسجيل الاستثماري|الترخيص الاستثماري|investment (registration|licen[cs])|投资登记|投资许可|投资部/i],
 ['formation',/تأسيس|تاسيس|شرك[هة]|سجل تجاري|شركات|incorporat|company formation|company structure|commercial registration|公司|企业设立|商业登记/i]
];
export function normalizeFaq(text:string){
 return text.normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[ة]/g,'ه').replace(new RegExp('[^\\p{L}\\p{N}]+','gu'),' ').trim();
}
// Known explicit formation questions take precedence over legacy answer text.
const explicitFormationQuestions = new Set(["How can foreign investors set up a company in Saudi Arabia?","What are the basic steps to establish a foreign company in Saudi Arabia?","What are the main steps foreign investors need to take to set up a company in Saudi Arabia?"].map(normalizeFaq));
function topic(q:string,a:string):FaqTopic{
 if(explicitFormationQuestions.has(normalizeFaq(q)))return 'formation';
 return rules.find(([,r])=>r.test(q))?.[0]||rules.find(([,r])=>r.test(a))?.[0]||'general';
}
export function buildFaqEntries(faqs:readonly {q:string;a:string;lang?:GeoDraftLocale}[],lang:GeoDraftLocale,featured?:{q:string;a:string}):FaqEntry[]{
 const rows=faqsForLocale(faqs,lang),all=featured?[featured,...rows]:rows;
 const seen=new Set<string>(),used=new Map<string,number>(),out:FaqEntry[]=[];
 for(const f of all){
  const key=normalizeFaq(f.q)+'\u0000'+normalizeFaq(f.a);
  if(seen.has(key))continue;seen.add(key);
  const base=faqAnchor(f.q),n=(used.get(base)||0)+1;used.set(base,n);
  // Keep identity, ordering and topics based on the original record; send only the public answer.
  out.push({id:n===1?base:base+'-variant-'+n,q:f.q,a:conciseFaqAnswer(f.q,f.a,lang),topic:topic(f.q,f.a)});
 }
 return out;
}
export function featuredFaqs(entries:readonly FaqEntry[],limit=6):FaqEntry[]{
 const selected:FaqEntry[]=[],seen=new Set<FaqTopic>();
 for(const e of entries){if(selected.length>=limit)break;if(!seen.has(e.topic)){selected.push(e);seen.add(e.topic)}}
 for(const e of entries){if(selected.length>=limit)break;if(!selected.includes(e))selected.push(e)}
 return selected;
}
export function filterFaqs(entries:readonly FaqEntry[],query:string,category:FaqTopic|'all'){
 const q=normalizeFaq(query);
 const pool=entries.filter(e=>category==='all'||e.topic===category);
 if(!q)return pool;
 const words=q.split(' ').filter(Boolean);
 return pool.map((e,i)=>{
  const title=normalizeFaq(e.q),answer=normalizeFaq(e.a);
  const alias=normalizeFaq(Object.values(faqLabels).map(l=>l.categories[e.topic]).join(' '));
  const combined=title+' '+answer+' '+alias;
  const matches=words.filter(w=>combined.includes(w)).length;
  const score=matches===words.length?((title.includes(q)?20:0)+(alias.includes(q)?7:0)+words.filter(w=>title.includes(w)).length*4+matches):0;
  return {e,i,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.e);
}

/** A page supplies its service/topic rather than inventing new FAQ content. */
const serviceTopics:Record<string,FaqTopic>={'company-formation':'formation','misa-license':'registration','corporate-banking':'banking','contract-drafting':'contracts','premium-residency':'residency','investment-funds':'funds','packages':'fees'};
export function faqTopicForContext(service?:string,hint?:string):FaqTopic|'all'{
 const inferred=hint?topic(hint.replace(/-/g,' '),''):'general';
 return inferred!=='general'?inferred:service&&serviceTopics[service]?serviceTopics[service]:'all';
}

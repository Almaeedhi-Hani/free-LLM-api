import GuidePage,{guideMeta} from "@/components/GuidePage";
import {cities} from "@/lib/guide-content";
import {getLocale,type Locale} from "@/lib/site-language";
import {notFound} from "next/navigation";
export function generateStaticParams(){return Object.keys(cities).map(city=>({city}));}
const T:Record<Locale,(n:string)=>string>={ar:n=>`تأسيس شركة في ${n} للمستثمر الأجنبي`,en:n=>`Setting Up a Company in ${n} for Foreign Investors`,zh:n=>`在${n}设立公司：外国投资者指南`};
export const generateMetadata=async({params}:{params:Promise<{city:string}>})=>{const {city}=await params;const l=await getLocale();const c=cities[city]?.[l];if(!c)return{};return guideMeta(l,`/cities/${city}`,T[l](c.name),c.angle);};
export default async function Page({params}:{params:Promise<{city:string}>}){
 const {city}=await params;const l=await getLocale();const c=cities[city]?.[l];if(!c)notFound();
 const S={
 ar:[{h:`لماذا ${c.name}؟`,p:[`${c.name} هي ${c.angle}`,`القطاعات الأبرز لفرص القادم من الخارج: ${c.sectors}. اختيار المدينة يتبع عملاءك وسلاسل إمدادك، لا العكس.`]},
 {h:"الخطوات من الخارج",p:["فحص النشاط والأهلية عن بُعد، تجهيز ملف التسجيل الاستثماري لدى وزارة الاستثمار، عقد التأسيس والسجل التجاري، ثم الغرفة والتراخيص القطاعية والحساب البنكي. مقرّنا جدة ونتابع ملفك أينما كان مقر شركتك داخل المملكة."]},
 {h:"التكلفة",p:["باقاتنا من 27,000 إلى 87,000 ريال: الأساسية 27,000، والموصى بها 47,000، والشاملة 77,000–87,000 ريال. اختر باقتك بسعرها، والتفصيل والحاسبة في صفحة التكلفة."]},
 {h:"أسئلة شائعة",p:["هل أحتاج شريكًا سعوديًا؟ يعتمد على النشاط. هل أبدأ من الخارج؟ نعم، التجهيز والتقديم عن بُعد، وبعض الخطوات اللاحقة حسب الحالة. هذه معلومات عامة لا استشارة قانونية، والرسوم تراجع على ملفك بمختص."]}],
 en:[{h:`Why ${c.name}?`,p:[`${c.name} is ${c.angle}`,`Standout sectors for an incoming investor: ${c.sectors}. Choose the city by your customers and supply chain, not the other way round.`]},
 {h:"Steps from abroad",p:["Remote activity and eligibility check, Ministry of Investment registration file, articles and commercial registration, then chamber, sector licences and corporate banking. We are based in Jeddah and run your file wherever in the Kingdom your company sits."]},
 {h:"Cost",p:["Our packages run SAR 27,000–87,000 (≈ USD 7,200–23,200, approximate): Essential SAR 27,000, Recommended SAR 47,000, Comprehensive SAR 77,000–87,000. Pick your package at its price; detail and calculator on the cost page."]},
 {h:"FAQ",p:["Saudi partner needed? Depends on activity. Start from abroad? Yes, preparation and submission are remote; later steps vary by case. General information, not legal advice; fees are specialist-reviewed on your file."]}],
 zh:[{h:`为什么选择${c.name}？`,p:[`${c.name}是${c.angle}`,`对外国投资者较突出的领域：${c.sectors}。选城市应看客户与供应链，而不是反过来。`]},
 {h:"从国外启动的步骤",p:["远程核查活动与准入，准备投资部登记档案、章程与商业登记，随后商会、行业许可与企业银行账户。我们位于吉达，无论公司设在王国何处均可跟进您的档案。"]},
 {h:"费用",p:["我们的套餐27,000—87,000里亚尔：基础档27,000、推荐档47,000、综合档77,000—87,000里亚尔。按价格选择套餐，详情与计算器见费用页。"]},
 {h:"常见问题",p:["需要沙特合伙人吗？取决于活动。能远程启动吗？可以，后续步骤视个案而定。本文为一般信息，非法律意见，费用须专业复核。"]}]}[l];
 return <GuidePage lang={l} title={T[l](c.name)} lead={c.angle} sections={S}/>;
}

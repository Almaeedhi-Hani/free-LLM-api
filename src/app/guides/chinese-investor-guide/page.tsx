import GuidePage,{guideMeta} from "@/components/GuidePage";
import {chineseGuide} from "@/lib/guide-content";
import {answerHubs} from "@/lib/answer-hubs";
import {getLocale} from "@/lib/site-language";
export const generateMetadata=async()=>{const l=await getLocale();return guideMeta(l,"/guides/chinese-investor-guide",chineseGuide[l].title,chineseGuide[l].lead);};
export default async function Page(){const l=await getLocale();const p=chineseGuide[l];return <GuidePage lang={l} title={p.title} lead={p.lead} sections={p.sections} hub={answerHubs["chinese-investor-guide"][l]}/>;}

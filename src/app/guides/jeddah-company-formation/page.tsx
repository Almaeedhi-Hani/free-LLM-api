import GuidePage,{guideMeta} from "@/components/GuidePage";
import {jeddahPage} from "@/lib/guide-content";
import {answerHubs} from "@/lib/answer-hubs";
import {getLocale} from "@/lib/site-language";
export const generateMetadata=async()=>{const l=await getLocale();return guideMeta(l,"/guides/jeddah-company-formation",jeddahPage[l].title,jeddahPage[l].lead);};
export default async function Page(){const l=await getLocale();const p=jeddahPage[l];return <GuidePage lang={l} title={p.title} lead={p.lead} sections={p.sections} hub={answerHubs["jeddah-company-formation"][l]}/>;}

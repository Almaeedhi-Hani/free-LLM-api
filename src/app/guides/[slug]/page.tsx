import {notFound} from "next/navigation";
import GuidePage,{guideMeta} from "@/components/GuidePage";
import {keywordGuides} from "@/lib/keyword-guides";
import {answerHubs} from "@/lib/answer-hubs";
import {getLocale} from "@/lib/site-language";
export const generateMetadata=async({params}:{params:Promise<{slug:string}>})=>{const {slug}=await params;const l=await getLocale();const p=keywordGuides[slug]?.[l];if(!p)return {};return guideMeta(l,"/guides/"+slug,p.title,p.lead);};
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const l=await getLocale();const p=keywordGuides[slug]?.[l];if(!p)notFound();return <GuidePage lang={l} title={p.title} lead={p.lead} sections={p.sections} hub={answerHubs[slug]?.[l]}/>;}

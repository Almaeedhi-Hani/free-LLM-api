import GuidePage,{guideMeta} from "@/components/GuidePage";
import {costPage} from "@/lib/guide-content";
import {getLocale} from "@/lib/site-language";
export const generateMetadata=async()=>{const l=await getLocale();return guideMeta(l,"/guides/company-formation-cost",costPage[l].title,costPage[l].lead);};
export default async function Page(){const l=await getLocale();const p=costPage[l];return <GuidePage lang={l} title={p.title} lead={p.lead} sections={p.sections} calc/>;}

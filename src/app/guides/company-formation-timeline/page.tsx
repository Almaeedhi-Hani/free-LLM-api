import GuidePage, { guideMeta } from "@/components/GuidePage";
import { timelinePage } from "@/lib/answer-hubs";
import { getLocale } from "@/lib/site-language";
export const generateMetadata = async () => { const l = await getLocale(); return guideMeta(l, "/guides/company-formation-timeline", timelinePage[l].title, timelinePage[l].lead); };
export default async function Page() { const l = await getLocale(); const p = timelinePage[l]; return <GuidePage lang={l} title={p.title} lead={p.lead} sections={[]} hub={p.hub} />; }

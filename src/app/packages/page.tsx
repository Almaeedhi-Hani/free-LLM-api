import { getLocale } from "@/lib/site-language";
import { packageMetadata } from "@/lib/site-seo";
import PackagesLanding from "@/components/PackagesLanding";
export const dynamic = "force-dynamic";
export const generateMetadata = async () => packageMetadata(await getLocale());
export default async function PackagesPage({searchParams}:{searchParams:Promise<{offer?:string|string[]}>}) { return <PackagesLanding lang={await getLocale()} initialOffer={(await searchParams).offer}/>; }

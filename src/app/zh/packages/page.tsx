import PackagesLanding from "@/components/PackagesLanding";
import { packageMetadata } from "@/lib/site-seo";
export const dynamic = "force-dynamic";
export const generateMetadata = () => packageMetadata("zh");
export default async function ChinesePackages({searchParams}:{searchParams:Promise<{offer?:string|string[]}>}) { return <PackagesLanding lang="zh" initialOffer={(await searchParams).offer}/>; }

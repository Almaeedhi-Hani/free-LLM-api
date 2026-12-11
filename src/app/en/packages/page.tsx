import PackagesLanding from "@/components/PackagesLanding";
import { packageMetadata } from "@/lib/site-seo";
export const dynamic = "force-dynamic";
export const generateMetadata = () => packageMetadata("en");
export default async function EnglishPackages({searchParams}:{searchParams:Promise<{offer?:string|string[]}>}) { return <PackagesLanding lang="en" initialOffer={(await searchParams).offer}/>; }

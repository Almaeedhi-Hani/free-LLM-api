import GapLanguagePage, { gapMetadata } from "@/components/GapLanguagePage";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }) {
  return gapMetadata("bn", (await params).slug);
}
export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  return <GapLanguagePage lang="bn" slug={(await params).slug} />;
}

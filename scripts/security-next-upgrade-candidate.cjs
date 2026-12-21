'use strict';
// Isolated candidate migration. Run only in a disposable checkout; no
// production credentials, deployment, repository writes or force audit fix.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
function edit(path,fn){const before=read(path),after=fn(before);assert.notEqual(after,before,path+' migration anchor');fs.writeFileSync(path,after);}
function replace(s,a,b){assert(s.includes(a),'missing migration anchor: '+a);return s.replace(a,b);}
edit('src/lib/site-language.ts',s=>replace(replace(s,'export function getLocale(): Locale','export async function getLocale(): Promise<Locale>'),'headers().get','(await headers()).get'));
edit('src/lib/site-seo.ts',s=>replace(replace(s,'export function pageMetadata(slug?: string): Metadata','export async function pageMetadata(slug?: string): Promise<Metadata>'),'getLocale()','await getLocale()'));
for(const p of ['src/app/layout.tsx','src/lib/home/model.ts','src/lib/services/model.ts','src/app/insights/page.tsx']){
 edit(p,s=>s.replace(/\bgetLocale\(\)/g,'await getLocale()'));
}
edit('src/app/faq/page.tsx',s=>replace(s,'export function generateMetadata():Metadata','export async function generateMetadata():Promise<Metadata>').replace(/\bgetLocale\(\)/g,'await getLocale()'));
edit('src/app/packages/page.tsx',s=>replace(replace(s,'generateMetadata = () =>','generateMetadata = async () =>'),'export default function PackagesPage','export default async function PackagesPage').replace(/\bgetLocale\(\)/g,'await getLocale()'));
edit('src/app/insights/[slug]/page.tsx',s=>s.replace(/params:\{slug:string\}/g,'params:Promise<{slug:string}>').replace(/\bgetLocale\(\)/g,'await getLocale()').replace(/params\.slug/g,'slug').replace('Promise<Metadata>{','Promise<Metadata>{\n const {slug}=await params;').replace('params:Promise<{slug:string}>}){','params:Promise<{slug:string}>}){\n const {slug}=await params;'));
// Await the dynamic route params before any lookup; preserve 404 and HEAD.
edit('src/app/llms/[...parts]/route.ts',s=>replace(replace(s,'export const GET=(req:Request,{params}:{params:{parts:string[]}})=>{','export const GET=async(req:Request,{params}:{params:Promise<{parts:string[]}>})=>{'),' const sel=parseKnowledgePath(params.parts);',' const {parts}=await params;\n const sel=parseKnowledgePath(parts);').replace('params.parts.join','parts.join'));
// Residency model feeds all localized child components; resolve the locale at its source.
edit('src/lib/residency/model.ts',s=>replace(s,'const lang=getLocale();','const lang=await getLocale();'));
edit('src/app/services/premium-residency/page.tsx',s=>replace(replace(s,'export function generateMetadata(){','export async function generateMetadata(){'),'const lang=getLocale(), base=pageMetadata','const lang=await getLocale(), base=await pageMetadata'));
// Preserve immediate cache expiry semantics in the protected webhook.
edit('src/app/api/revalidate/route.ts',s=>replace(replace(s,'if (secret !== process.env.REVALIDATION_SECRET)','if (!process.env.REVALIDATION_SECRET || secret !== process.env.REVALIDATION_SECRET)'),'revalidateTag(tag);','revalidateTag(tag, { expire: 0 });'));
edit('next.config.js',s=>replace(s,'  swcMinify: true,\n',''));
edit('package.json',s=>{const p=JSON.parse(s);assert(p.scripts.build.endsWith('next build'));p.scripts.build=p.scripts.build.replace(/next build$/,'next build --webpack');p.scripts.dev='next dev --webpack';p.engines={...p.engines,node:'>=20.9.0'};return JSON.stringify(p,null,2)+'\n';});
console.log('SECURITY_MIGRATION_SOURCE_PREPARED');

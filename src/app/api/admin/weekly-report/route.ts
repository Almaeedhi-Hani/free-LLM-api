import {NextRequest,NextResponse} from 'next/server';
import {timingSafeEqual} from 'node:crypto';
import {getContent} from '@/lib/content-store';
import {getSupabaseCredentials} from '@/lib/storage-mode';
const core=require('../../../../../scripts/weekly-report-core.cjs') as {
 validWeek:(v:unknown)=>boolean;
 generateReport:(v:any)=>Promise<any>;
 readWeek:(reader:(suffix:string,options?:RequestInit)=>Promise<any>,key:string)=>Promise<any>;
 persistWeek:(v:any)=>Promise<any>;
};
export const dynamic='force-dynamic';
function authorized(req:NextRequest){
 const key=process.env.ADMIN_SECRET||process.env.REVALIDATION_SECRET;
 if(!key)return false;
 const a=Buffer.from(key);
 return [req.headers.get('x-admin-secret'),req.headers.get('x-vercel-revalidation-secret')].some(v=>{
  const b=Buffer.from(v||'');return a.length===b.length&&timingSafeEqual(a,b);
 });
}
async function read(suffix:string,options:RequestInit={}){
 const c=getSupabaseCredentials();if(!c)throw Error('Persistent storage unavailable');
 const response=await fetch(c.url+'/rest/v1/'+suffix,{...options,headers:{apikey:c.key,Authorization:'Bearer '+c.key,'Content-Type':'application/json',...options.headers},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('weekly_storage_http_'+response.status);
 return response.status===204?null:response.json();
}
const generate=(now=new Date())=>core.generateReport({read,getContent,now,property:process.env.GSC_PROPERTY_URL||'https://free-llm-api-1-didl.onrender.com/'});
const headers={'Cache-Control':'private, no-store'};
export async function GET(req:NextRequest){
 if(!authorized(req))return NextResponse.json({error:'unauthorized'},{status:401,headers});
 try{
  if(req.nextUrl.searchParams.get('saved')==='1'){
   const week=req.nextUrl.searchParams.get('week');
   if(!week||!core.validWeek(week))return NextResponse.json({error:'invalid_week'},{status:400,headers});
   return NextResponse.json({saved:await core.readWeek(read,week)},{headers});
  }
  return NextResponse.json({report:await generate()},{headers});
 }catch{return NextResponse.json({error:'report_unavailable'},{status:503,headers});}
}
export async function POST(req:NextRequest){
 if(!authorized(req))return NextResponse.json({error:'unauthorized'},{status:401,headers});
 try{return NextResponse.json(await core.persistWeek({read,generate}),{headers});}
 catch{return NextResponse.json({error:'report_save_or_verification_failed'},{status:503,headers});}
}
